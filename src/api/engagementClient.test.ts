import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getReviewAggregate, listPublishedReviews } from "./engagementClient";
import type { AgoraRuntimeConfig } from "../runtime/config";

const config: AgoraRuntimeConfig = {
  cmsBaseUrl: "http://localhost:4314",
  mediaBaseUrl: "http://localhost:4314",
  profileBaseUrl: "http://localhost:4300",
  commerceBaseUrl: "http://localhost:4350",
  currency: "USD",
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

function bootstrap(engagement?: string) {
  return jsonResponse({
    data: { contractVersion: 1, clientContractVersion: 1, endpoints: { engagement } },
  });
}

describe("engagementClient", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads both product review projections through one discovery of the advertised Engagement endpoint", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(bootstrap("http://localhost:4330/nodics/engagement"))
      .mockResolvedValueOnce(jsonResponse({ data: { count: 4, average: 4.5 } }))
      .mockResolvedValueOnce(jsonResponse({ data: { items: [{ reviewCode: "review-1" }], total: 1 } }));

    const [aggregate, page] = await Promise.all([
      getReviewAggregate(config, "product-1"),
      listPublishedReviews(config, "product-1"),
    ]);

    expect(aggregate.average).toBe(4.5);
    expect(page.items[0]?.reviewCode).toBe("review-1");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [discovery, aggregateRequest, reviewsRequest] = fetchMock.mock.calls;
    const correlations = [aggregateRequest, reviewsRequest].map(([, options]) =>
      new Headers(options?.headers).get("x-correlation-id"),
    );
    expect(correlations).toEqual([expect.stringMatching(/^[a-f0-9-]{36}$/i), expect.stringMatching(/^[a-f0-9-]{36}$/i)]);
    expect(correlations[0]).not.toBe(correlations[1]);
    expect(String(discovery[0])).toBe("http://localhost:4300/nodics/backoffice/v0/bootstrap/public");
    expect(discovery[1]).toMatchObject({
      cache: "no-store",
      credentials: "omit",
      headers: { "x-nodics-client-contract-version": "1" },
    });
    expect(String(aggregateRequest[0])).toContain(
      "http://localhost:4330/nodics/engagement/v0/public/review-aggregates/PRODUCT/product-1",
    );
    expect(new URL(String(aggregateRequest[0])).searchParams.get("site")).toBe(config.storeCode);
    expect(aggregateRequest[1]?.headers).toMatchObject({
      "x-enterprise-code": config.enterpriseCode,
      "x-tenant-code": config.tenantCode,
      tenant: config.tenantCode,
    });
    expect(String(reviewsRequest[0])).toContain("http://localhost:4330/nodics/engagement/v0/public/reviews");
    expect(new URL(String(reviewsRequest[0])).searchParams.get("targetCode")).toBe("product-1");
  });

  it.each([
    ["https://reviews.example.test:8443", "https://reviews.example.test:8443/nodics/engagement"],
    ["https://reviews.example.test/api/engagementApi", "https://reviews.example.test/api/engagementApi"],
  ])("uses the explicit override %s without discovery", async (engagementBaseUrl, expectedBase) => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { items: [] } }));

    await listPublishedReviews({ ...config, engagementBaseUrl }, "product-1");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain(expectedBase + "/v0/public/reviews");
  });

  it("can retry after no Engagement lease was advertised and follow a changed endpoint", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(bootstrap());
    await expect(getReviewAggregate(config, "product-1")).rejects.toThrow("did not advertise Engagement");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock
      .mockResolvedValueOnce(bootstrap("https://preview.example.test:8443/proxy/engagement/"))
      .mockResolvedValueOnce(jsonResponse({ data: { count: 1 } }));
    expect((await getReviewAggregate(config, "product-1")).count).toBe(1);
    expect(String(fetchMock.mock.calls[2][0])).toContain(
      "https://preview.example.test:8443/proxy/engagement/v0/public/review-aggregates/",
    );
  });

  it("rejects an incompatible public bootstrap version before requesting reviews", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: { contractVersion: 2, clientContractVersion: 1 } }));
    await expect(listPublishedReviews(config, "product-1")).rejects.toThrow("bootstrap contract is incompatible");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
