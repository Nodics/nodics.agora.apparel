// @vitest-environment-options {"url":"https://store.example.test/"}
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  browserSessionRequest,
  customerRecovery,
  requestGuestProof,
  authenticateCustomer,
  customerSignupAvailability,
  registerCustomer,
  customerAccessToken,
  profileUrl,
} from "./profileClient";
import { webcrypto } from "node:crypto";
import { browserProof, resolveAgoraCustomerSession, saveAgoraCustomerSession } from "../customer/customerSession";
import type { AgoraRuntimeConfig } from "../runtime/config";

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

function jsonResponse(body: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });
}

function lastRequest() {
  const fetchMock = vi.mocked(fetch);
  const [target, options] = fetchMock.mock.calls.at(-1) ?? [];
  return { target: String(target), options: options as RequestInit };
}

describe("profileClient", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("requires Profile to confirm revocation before reporting secure sign-out", async () => {
    const secure = { ...config, profileBaseUrl: "https://store.example.test:4300" };
    const logout = () => browserSessionRequest(secure, "logout", {}, "csrf");
    const receipt = { code: "SUC_AUTH_00000", result: true };
    for (const body of [{}, { result: true }, { ...receipt, result: false }, { ...receipt, acknowledged: false }]) {
      vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(body));
      await expect(logout()).rejects.toThrow();
    }
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(receipt));
    await expect(logout()).resolves.toBe(true);
  });

  it("binds session recovery to this Store and the current rotating cookie", async () => {
    const secure = { ...config, profileBaseUrl: "https://store.example.test:4300" };
    vi.stubGlobal("crypto", webcrypto);
    const csrf = "a".repeat(43);
    try {
      document.cookie = "nodics_customer_csrf=" + csrf + "; Secure; Path=/";
      expect(await browserProof(secure)).toBeUndefined();
      expect(await browserProof(secure, true)).toBe(csrf);
      saveAgoraCustomerSession({ mode:"authenticated", customerId:"customer", email:"shopper", accessToken:"private" }, localStorage, secure);
      expect(localStorage.getItem("nodics.storefront.customerSession")).toMatch(/^[a-f0-9]{64}$/);
      expect(resolveAgoraCustomerSession(secure).mode).toBe("localFallback");
      expect(await browserProof({...secure, storeCode:"other"})).toBeUndefined();
      expect(await browserProof({...secure, enterpriseCode:"other"})).toBeUndefined();
      expect(() => browserSessionRequest(config,"restore",{},csrf)).toThrow();
      expect(() => browserSessionRequest(secure,"restore",{})).toThrow();
      vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({ result:{authToken:"refreshed"} }));
      await browserSessionRequest(secure,"restore",{},await browserProof(secure));
      expect(lastRequest().target).toMatch(/browser\/restore$/);
      expect(lastRequest().options.credentials).toBe("include");
      expect(new Headers(lastRequest().options.headers).get("x-csrf-token")).toBe(csrf);
      document.cookie = "nodics_customer_csrf=" + "b".repeat(43) + "; Secure; Path=/";
      expect(await browserProof(secure)).toBeUndefined();
      expect(fetch).toHaveBeenCalledTimes(1);
    } finally {
      document.cookie = "nodics_customer_csrf=; Secure; Path=/; Max-Age=0";
      localStorage.removeItem("nodics.storefront.customerSession");
    }
  });

  it("keeps recovery enrollment signed and redeems only through the private HTTPS body", async () => {
    const secure = { ...config, profileBaseUrl: "https://profile.example" };
    const proof = {loginId:"shopper", password:"new-password", recoveryCode:"private-factor"};
    await expect(customerRecovery(config, proof)).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({result:{available:true}}))
      .mockResolvedValueOnce(jsonResponse({result:{passwordChanged:true}}));
    expect(await customerRecovery(secure,{action:"INSPECT"},"signed")).toEqual({available:true});
    expect(lastRequest().target).toMatch(/account\/recovery$/);
    expect(new Headers(lastRequest().options.headers).get("Authorization")).toBe("Bearer signed");
    expect(await customerRecovery(secure,proof)).toEqual({passwordChanged:true});
    expect(lastRequest().target).toMatch(/browser\/recover$/);
    expect(new Headers(lastRequest().options.headers).has("Authorization")).toBe(false);
    expect(lastRequest().options).toMatchObject({credentials:"omit",cache:"no-store",redirect:"error",body:JSON.stringify(proof)});
  });

  it("requests a guest identity only for the selected Store and refuses an incomplete proof",async()=>{
    const secure = { ...config, profileBaseUrl:"https://profile.example" };
    await expect(requestGuestProof(config)).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({result:{guestProof:"opaque:secret"}}))
      .mockResolvedValueOnce(jsonResponse({result:{guestProof:"incomplete"}}));
    expect(await requestGuestProof(secure)).toBe("opaque:secret");
    expect(lastRequest().target).toMatch(/browser\/guest$/);
    expect(lastRequest().options).toMatchObject({credentials:"omit",cache:"no-store",redirect:"error"});
    expect(JSON.parse(String(lastRequest().options.body))).toEqual({storeCode:config.storeCode,consent:true});
    await expect(requestGuestProof(secure)).rejects.toThrow();
  });

  it("checks only this site and submits just the three form fields once", async () => {
    const secure = { ...config, profileBaseUrl: "https://profile.example" };
    const offer = { available: true, minimumPasswordCharacters: 10, maximumPasswordCharacters: 80 };
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({ result: offer }))
      .mockResolvedValueOnce(jsonResponse({ result: { registered: true } }));
    expect(await customerSignupAvailability(secure)).toEqual(offer);
    expect(lastRequest().options.body).toEqual("{}");
    expect(lastRequest().target).toMatch(/registration-availability$/);
    const form = { name: "Shopper", email: "a@example.test", password: " example password " };
    const input = { ...form, applicationCode: "spoof", userGroups: ["admin"] };
    expect(await registerCustomer(secure, input)).toBe(true);
    expect(lastRequest().target).toMatch(/browser\/register$/);
    expect(lastRequest().options).toMatchObject({ credentials: "omit", cache: "no-store", redirect: "error" });
    expect(JSON.parse(String(lastRequest().options.body))).toEqual(form);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("hides an unconfirmed offer and refuses cleartext", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({ available: true }));
    expect(await customerSignupAvailability({ ...config, profileBaseUrl: "https://profile.example" })).toBeUndefined();
    expect(await customerSignupAvailability(config)).toBeUndefined();
    expect(await customerSignupAvailability({ ...config, profileBaseUrl: "http://profile.example" })).toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds Platform Profile URLs separately from Commerce Online URLs", () => {
    const target = profileUrl(
      config,
      "/nodics/profile/v0/customer/authenticate",
    );

    expect(target.origin).toBe("http://localhost:4300");
    expect(target.pathname).toBe("/nodics/profile/v0/customer/authenticate");
  });

  it("authenticates customers against Profile and extracts authToken", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({
        data: {
          authToken: "customer-access-token",
          loginId: "alex@example.com",
          email: "alex@example.com",
        },
      }),
    );

    const response = await authenticateCustomer(config, {
      loginId: "alex@example.com",
      password: "customerPassword",
    });
    const request = lastRequest();

    expect(customerAccessToken(response)).toBe("customer-access-token");
    expect(request.target).toBe(
      "http://localhost:4300/nodics/profile/v0/customer/authenticate",
    );
    expect(request.options.method).toBe("POST");
    expect(request.options.headers).toMatchObject({
      "x-enterprise-code": "default",
      "x-tenant-code": "default",
      tenant: "default",
    });
    expect(JSON.parse(String(request.options.body))).toEqual({
      loginId: "alex@example.com",
      password: "customerPassword",
    });
  });

  it("supports root-level token response envelopes from Profile", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({
        authToken: "root-token",
        loginId: "customer@example.com",
      }),
    );

    const response = await authenticateCustomer(config, {
      loginId: "customer@example.com",
      password: "customerPassword",
    });

    expect(customerAccessToken(response)).toBe("root-token");
  });

  it("surfaces Profile authentication errors", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse(
        { message: "Invalid customer credentials" },
        { status: 401 },
      ),
    );

    await expect(
      authenticateCustomer(config, {
        loginId: "bad@example.com",
        password: "wrong",
      }),
    ).rejects.toThrow("Invalid customer credentials");
  });
});
