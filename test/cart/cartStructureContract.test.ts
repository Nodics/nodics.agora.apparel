import { describe, expect, it } from "vitest";

import {
  resolveAgoraCustomerSession,
  saveAgoraCustomerSession,
} from "../../src/customer/customerSession";
import type { AgoraRuntimeConfig } from "../../src/runtime/config";

const config: AgoraRuntimeConfig = {
  cmsBaseUrl: "http://localhost:4314",
  mediaBaseUrl: "http://localhost:4314",
  profileBaseUrl: "http://localhost:4300",
  commerceBaseUrl: "http://localhost:4350",
  currency: "USD",
  engagementBaseUrl: "http://localhost:4340",
  enterpriseCode: "default",
  tenantCode: "default",
  siteCode: "agora",
  channel: "web",
  salesChannelCode: "agoraApparelWeb",
  storeCode: "agoraApparelStore",
  domainCode: "apparel",
  locale: "en",
  requestTimeoutMs: 1000,
};

describe("cart and customer session contract", () => {
  it("uses local fallback when no customer token is configured", () => {
    const session = resolveAgoraCustomerSession(config, {
      getItem: () => null,
    });

    expect(session.mode).toBe("localFallback");
    expect(session.accessToken).toBeUndefined();
    expect(session.customerId).toBe("");
  });

  it("ignores a build identity and fails closed on unscoped, guest or invalid storage", () => {
    const legacy = { ...config, customerAccessToken: "shared", customerId: "shared", customerEmail: "old@test.invalid" };
    for (const raw of [null, "null", "{", JSON.stringify({ mode: "guest", accessToken: "guest" }),
      JSON.stringify({ mode: "authenticated", accessToken: "old", customerId: "old", email: "old@test.invalid" })]) {
      expect(resolveAgoraCustomerSession(legacy, { getItem: () => raw })).toEqual({
        mode: "localFallback", customerId: "", email: "",
      });
    }
  });

  it("restores a complete individual sign-in only in its original context", () => {
    let stored = "";
    const storage = {
      getItem: () => stored,
      setItem: (_key: string, value: string) => {
        stored = value;
      },
    };

    saveAgoraCustomerSession(
      {
        mode: "authenticated",
        accessToken: "stored-customer-token",
        customerId: "stored-customer",
        email: "stored@example.com",
      },
      storage,
      config,
    );
    const session = resolveAgoraCustomerSession(config, storage);

    expect(session.mode).toBe("authenticated");
    expect(session.accessToken).toBe("stored-customer-token");
    expect(session.email).toBe("stored@example.com");
    for (const key of ["enterpriseCode", "tenantCode", "storeCode", "siteCode", "salesChannelCode", "profileBaseUrl", "commerceBaseUrl"]) {
      expect(resolveAgoraCustomerSession({ ...config, [key]: "other" }, storage).accessToken).toBeUndefined();
    }
    for (const edit of [{ mode: "guest" }, { customerId: "" }, { accessToken: [] }, { email: null }]) {
      const raw = JSON.stringify({ ...JSON.parse(stored), ...edit });
      expect(resolveAgoraCustomerSession(config, { getItem: () => raw }).accessToken).toBeUndefined();
    }
  });
});
