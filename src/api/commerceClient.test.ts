import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  addCartEntry,
  addShoppingListEntry,
  applyPromotion,
  calculateCart,
  commerceUrl,
  createCart,
  getProduct,
  listCheckoutPaymentMethods,
  listCustomerOrders,
  listDigitalEntitlements,
  listProducts,
  listReturnMethods,
  listShippingMethods,
  placeCheckout,
  previewPromotion,
  readCustomerOrder,
  readShoppingList,
  revealDigitalEntitlement,
  removeShoppingListEntry,
  type CheckoutPlacementRequest,
} from "./commerceClient";
import { runtimeConfig, type AgoraRuntimeConfig } from "../runtime/config";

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

describe("commerceClient", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("reads payment methods with the scoped buyer token and an encoded cart path", async () => {
    const result = { cartCode: "cart:1", cartRevision: 12, methods: [] };
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({ data: result }));

    await expect(listCheckoutPaymentMethods(config, "buyer-token", "cart:1")).resolves.toEqual(result);
    const { target, options } = lastRequest();
    expect(target).toBe("http://localhost:4350/nodics/checkoutCore/v0/checkouts/carts/cart%3A1/payment-methods");
    expect(new Headers(options.headers).get("authorization")).toBe("Bearer buyer-token");
    expect(options.body).toBeUndefined();
    expect(options.method ?? "GET").toBe("GET");
  });

  it("defaults Agora runtime to the local storefront proxy rather than direct cross-origin Commerce", () => {
    expect(runtimeConfig.commerceBaseUrl).toBe(window.location.origin);
    expect(runtimeConfig.channel).toBe("web");
    expect(runtimeConfig.salesChannelCode).toBe("agoraApparelWeb");
    expect(runtimeConfig.storeCode).toBe("agoraApparelStore");
  });

  it("builds customer discovery URLs with Store, locale, category, and query context", () => {
    const target = commerceUrl(
      config,
      "/nodics/product/v0/products/discovery",
      {
        storeCode: config.storeCode,
        locale: config.locale,
        categoryCode: "agoraWomen",
        domainCode: "apparel",
        q: "linen",
        page: "2",
        pageSize: "10",
      },
    );

    expect(target.origin).toBe("http://localhost:4350");
    expect(target.pathname).toBe("/nodics/product/v0/products/discovery");
    expect(target.searchParams.get("storeCode")).toBe("agoraApparelStore");
    expect(target.searchParams.get("locale")).toBe("en");
    expect(target.searchParams.get("categoryCode")).toBe("agoraWomen");
    expect(target.searchParams.get("domainCode")).toBe("apparel");
    expect(target.searchParams.get("q")).toBe("linen");
    expect(target.searchParams.get("page")).toBe("2");
  });

  it("lists products through the Commerce Online customer discovery route", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({
        data: { products: [{ productCode: "agoraLinenWrapDress" }] },
      }),
    );

    const response = await listProducts(config, {
      categoryCode: "agoraWomen",
      page: "3",
      pageSize: "4",
    });
    const request = lastRequest();

    expect(response.products[0]?.productCode).toBe("agoraLinenWrapDress");
    expect(request.target).toContain(
      "http://localhost:4350/nodics/product/v0/products/discovery",
    );
    expect(request.target).toContain("storeCode=agoraApparelStore");
    expect(request.target).toContain("page=3");
    expect(request.target).toContain("pageSize=4");
    expect(request.options.headers).toMatchObject({
      "x-enterprise-code": "default",
      "x-tenant-code": "default",
      tenant: "default",
    });
  });

  it("resolves PDP from a result envelope for compatibility with Nodics response shapes", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({
        result: { product: { productCode: "agoraOxfordShirt" } },
      }),
    );

    const response = await getProduct(config, "agoraOxfordShirt");

    expect(response.product.productCode).toBe("agoraOxfordShirt");
    expect(lastRequest().target).toContain(
      "/nodics/product/v0/products/agoraOxfordShirt?",
    );
  });

  it("refuses a retired basket returned as a new shopping cart", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({
      data: { cart: { code: "previous-order-cart", status: "PLACED", revision: 1 }, entries: [] },
    }));
    await expect(createCart(config, "customer-token")).rejects.toThrow("Your basket could not be opened");
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });

  it("creates and updates customer carts with bearer customer context", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            cart: { code: "cart-1", currency: "USD", status: "ACTIVE" },
            entries: [],
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            cart: { code: "cart-1", currency: "USD", status: "ACTIVE" },
            entries: [
              {
                code: "entry-1",
                productCode: "agoraLinenWrapDress",
                quantity: "3",
                sku: "sku-1",
                status: "ACTIVE",
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            cart: { code: "cart-1", currency: "USD", status: "CALCULATED" },
            entries: [],
          },
        }),
      );

    await createCart(config, "customer-token");
    expect(JSON.parse(String(lastRequest().options.body)).channelCode).toBe(config.salesChannelCode);
    expect(JSON.parse(String(lastRequest().options.body))).toMatchObject({
      storeCode: "agoraApparelStore",
      locale: "en",
      currency: "USD",
    });

    await addCartEntry(config, "customer-token", "cart-1", {
      productCode: "agoraLinenWrapDress",
      variantCode: "agoraLinenWrapDressNaturalS",
      quantity: "3",
    });
    expect(lastRequest().target).toContain(
      "/nodics/cart/v0/carts/cart-1/entries",
    );
    expect(lastRequest().options.headers).toMatchObject({
      authorization: "Bearer customer-token",
    });
    expect(JSON.parse(String(lastRequest().options.body))).toMatchObject({
      quantity: "3",
    });

    await calculateCart(config, "customer-token", "cart-1", "2");
    expect(lastRequest().target).toContain(
      "/nodics/cart/v0/carts/cart-1/calculations",
    );
    expect(JSON.parse(String(lastRequest().options.body))).toMatchObject({
      expectedRevision: "2",
    });
  });

  it("retries an interrupted basket edit with its original key, payload and reviewed revision", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("connection interrupted")).mockResolvedValueOnce(jsonResponse({
      data: { cart: { code: "cart-1", revision: 2, status: "ACTIVE" }, entries: [] },
    }));
    const first = vi.mocked(fetch).mock.calls.length;
    await addCartEntry(config, "customer-token", "cart-1", { productCode: "p", sku: "sku", quantity: "1" }, "1");
    const [a, b] = vi.mocked(fetch).mock.calls.slice(first);
    expect(String(a[0])).toBe(String(b[0]));
    expect(a[1]?.body).toBe(b[1]?.body);
    expect(new Headers(a[1]?.headers).get("idempotency-key")).toBeTruthy();
    expect(new Headers(a[1]?.headers).get("idempotency-key")).toBe(new Headers(b[1]?.headers).get("idempotency-key"));
    expect(JSON.parse(String(a[1]?.body)).expectedRevision).toBe("1");
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({ code: "ERR_CART_WRITE_CONFLICT" }, { status: 409 }));
    await expect(addCartEntry(config, "customer-token", "cart-1", { productCode: "p", sku: "sku", quantity: "2" }, "1")).rejects.toThrow();
    expect(vi.mocked(fetch).mock.calls.length).toBe(first + 3);
  });

  it("does not retry a rejected edit when the Commerce reply has no error details", async () => {
    const first = vi.mocked(fetch).mock.calls.length;
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(null, { status: 409 }));
    await expect(addCartEntry(config, "customer-token", "cart-1", { productCode: "p", sku: "sku", quantity: "1" }, "1"))
      .rejects.toMatchObject({ status: 409 });
    expect(vi.mocked(fetch).mock.calls.length).toBe(first + 1);
  });

  it("reads and mutates customer wishlist and compare lists with bearer customer context", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            list: {
              code: "wishlist-1",
              listType: "WISHLIST",
              ownerId: "customer-1",
              status: "ACTIVE",
            },
            entries: [],
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            list: {
              code: "wishlist-1",
              listType: "WISHLIST",
              ownerId: "customer-1",
              status: "ACTIVE",
            },
            entries: [
              {
                code: "entry-1",
                productCode: "agoraLinenWrapDress",
                status: "ACTIVE",
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            list: {
              code: "wishlist-1",
              listType: "WISHLIST",
              ownerId: "customer-1",
              status: "ACTIVE",
            },
            entries: [],
          },
        }),
      );

    await readShoppingList(config, "customer-token", "WISHLIST");
    expect(lastRequest().target).toBe(
      "http://localhost:4350/nodics/shoppingList/v0/lists/WISHLIST?storeCode=agoraApparelStore&locale=en",
    );
    expect(lastRequest().options.headers).toMatchObject({
      authorization: "Bearer customer-token",
    });

    await addShoppingListEntry(config, "customer-token", "WISHLIST", {
      productCode: "agoraLinenWrapDress",
      variantCode: "agoraLinenWrapDressNaturalS",
    });
    expect(lastRequest().target).toContain(
      "/nodics/shoppingList/v0/lists/WISHLIST/entries",
    );
    expect(JSON.parse(String(lastRequest().options.body))).toMatchObject({
      productCode: "agoraLinenWrapDress",
      storeCode: "agoraApparelStore",
      locale: "en",
    });

    await removeShoppingListEntry(
      config,
      "customer-token",
      "WISHLIST",
      "entry-1",
    );
    expect(lastRequest().target).toBe(
      "http://localhost:4350/nodics/shoppingList/v0/lists/WISHLIST/entries/entry-1?storeCode=agoraApparelStore&locale=en",
    );
  });

  it("previews and applies promotions through bearer customer context", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            mode: "SIMULATION",
            mutationPerformed: false,
            selected: [{ code: "agoraWelcome10" }],
            explanation: [],
            redemptionStateMutation: "NONE",
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            mode: "SIMULATION",
            mutationPerformed: false,
            selected: [{ code: "agoraWelcome10" }],
            explanation: [],
            redemptionStateMutation: "COMMITTED",
            applied: true,
            decisions: [
              { promotionCode: "agoraWelcome10", discountAmount: "10" },
            ],
            redemption: { code: "redemption-1", status: "APPLIED" },
          },
        }),
      );

    await previewPromotion(config, "customer-token", {
      cartCode: "cart-1",
      subtotal: "129.00",
      productCodes: ["agoraLinenWrapDress"],
      currency: "USD",
    });
    expect(lastRequest().target).toBe(
      "http://localhost:4350/nodics/promotion/v0/promotions/preview",
    );
    expect(lastRequest().options.headers).toMatchObject({
      authorization: "Bearer customer-token",
    });

    expect(JSON.parse(String(lastRequest().options.body)).storeCode).toBe(config.storeCode);

    await applyPromotion(config, "customer-token", {
      cartCode: "cart-1",
      subtotal: "129.00",
      productCodes: ["agoraLinenWrapDress"],
      currency: "USD",
      idempotencyKey: "promo-idem-1",
    });
    expect(lastRequest().target).toBe(
      "http://localhost:4350/nodics/promotion/v0/promotions/apply",
    );
    expect(JSON.parse(String(lastRequest().options.body))).toMatchObject({
      storeCode: config.storeCode,
      idempotencyKey: "promo-idem-1",
      subtotal: "129.00",
    });
  });

  it("accepts only the original Order and basket, even when the record code is a payment key", async () => {
    const payload = {
      cartCode: "cart", orderCode: "order", paymentMethod: "CARD",
      customer: { email: "buyer@example.test", firstName: "A", lastName: "B" },
    };
    const place = () => placeCheckout(config, "token", payload, "original-key");
    const receipt = { status: "COMPLETED", code: "original-key", cartCode: "cart", evidence: { orderCode: "order" } };
    const refused = [
      { data: receipt, failed: true },
      { data: receipt, result: receipt },
      { data: { ...receipt, cartCode: "different" } },
      { data: { ...receipt, orderCode: "different" } },
      { data: { status: "COMPLETED" } },
    ];
    for (const body of refused) {
      vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(body));
      await expect(place()).rejects.toThrow();
    }
    expect(fetch).toHaveBeenCalledTimes(refused.length);
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({ data: receipt }));
    await expect(place()).resolves.toMatchObject({ orderCode: "order" });
  });

  it("places checkout with idempotency and customer-safe payment token payload", async () => {
    const start = vi.mocked(fetch).mock.calls.length;
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("response interrupted")).mockResolvedValueOnce(
      jsonResponse({ data: { orderCode: "order-1", status: "PLACED" } }),
    );
    const payload: CheckoutPlacementRequest = {
      cartCode: "cart-1",
      orderCode: "order-1",
      expectedCartRevision: "2",
      calculationCode: "calc-cart-1",
      providerToken: "tok_storefront_4242",
      customer: {
        email: "customer@example.com",
        firstName: "Storefront",
        lastName: "Customer",
      },
      shippingAddress: {
        line1: "1 Main",
        city: "Crystal Lake",
        postalCode: "60014",
        country: "US",
      },
      shippingMethod: "STANDARD",
      paymentMethod: "CARD",
    };

    const response = await placeCheckout(
      config,
      "customer-token",
      payload,
      "checkout-idem-1",
    );

    expect(response.orderCode).toBe("order-1");
    const attempts = vi.mocked(fetch).mock.calls.slice(start);
    expect(attempts).toHaveLength(2);
    expect(attempts[0][1]?.body).toEqual(attempts[1][1]?.body);
    expect(new Headers(attempts[0][1]?.headers).get("idempotency-key")).toEqual("checkout-idem-1");
    expect(lastRequest().target).toBe(
      "http://localhost:4350/nodics/checkoutCore/v0/checkouts/place",
    );
    expect(lastRequest().options.headers).toMatchObject({
      authorization: "Bearer customer-token",
      "idempotency-key": "checkout-idem-1",
    });
    expect(JSON.parse(String(lastRequest().options.body))).toMatchObject({
      providerToken: "tok_storefront_4242",
      paymentMethod: "CARD",
    });
  });

  it("reads Fulfillment-owned customer shipping methods from Commerce Online", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({
        data: {
          methods: [
            {
              code: "EXPRESS",
              label: "Express",
              price: "12.00",
              currency: "USD",
              promise: "1-2 business days",
            },
          ],
        },
      }),
    );

    const response = await listShippingMethods(config);

    expect(response.methods[0]?.code).toBe("EXPRESS");
    expect(lastRequest().target).toBe(
      "http://localhost:4350/nodics/fulfillmentCore/v0/shipping/methods?storeCode=agoraApparelStore",
    );
  });

  it("reads Fulfillment-owned customer return methods from Commerce Online", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({
        data: {
          methods: [
            {
              code: "DROP_OFF",
              label: "Drop-off",
              promise: "Use an approved carrier location",
            },
          ],
        },
      }),
    );

    const response = await listReturnMethods(config);

    expect(response.methods[0]?.code).toBe("DROP_OFF");
    expect(lastRequest().target).toBe(
      "http://localhost:4350/nodics/fulfillmentCore/v0/returns/methods?storeCode=agoraApparelStore",
    );
  });

  it("reads customer-owned order detail with bearer context", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({
        data: {
          order: { code: "order-1", status: "PLACED", totalAmount: "141.00" },
          entries: [],
          lifecycle: [],
        },
      }),
    );

    const response = await readCustomerOrder(
      config,
      "customer-token",
      "order-1",
    );

    expect(response.order.code).toBe("order-1");
    expect(lastRequest().target).toBe(
      "http://localhost:4350/nodics/order/v0/orders/order-1",
    );
    expect(lastRequest().options.headers).toMatchObject({
      authorization: "Bearer customer-token",
    });
  });

  it("lists customer-owned order history with bearer context", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({
        data: [{ code: "order-1", status: "PLACED", totalAmount: "141.00" }],
      }),
    );

    const response = await listCustomerOrders(config, "customer-token");

    expect(response[0]?.code).toBe("order-1");
    expect(lastRequest().target).toBe(
      "http://localhost:4350/nodics/order/v0/orders",
    );
    expect(lastRequest().options.headers).toMatchObject({
      authorization: "Bearer customer-token",
    });
  });

  it("lists and reveals customer-owned digital coupon entitlements with bearer context", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            entitlements: [
              {
                code: "entitlement-1",
                productCode: "agoraStylePass5Coupon",
                status: "ACTIVE",
                claimStatus: "UNCLAIMED",
                providerCode: "coupon-row-1",
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            entitlementCode: "entitlement-1",
            couponCode: "coupon-row-1",
            status: "REVEALED",
            token: "AGORA5-0001",
          },
        }),
      );

    const wallet = await listDigitalEntitlements(config, "customer-token");
    expect(wallet.entitlements[0]?.productCode).toBe("agoraStylePass5Coupon");
    expect(lastRequest().target).toBe(
      "http://localhost:4350/nodics/digitalCore/v0/entitlements",
    );
    expect(lastRequest().options.headers).toMatchObject({
      authorization: "Bearer customer-token",
    });

    const reveal = await revealDigitalEntitlement(
      config,
      "customer-token",
      "entitlement-1",
    );
    expect(reveal.token).toBe("AGORA5-0001");
    expect(lastRequest().target).toBe(
      "http://localhost:4350/nodics/digitalCore/v0/entitlements/entitlement-1/reveal",
    );
    expect(lastRequest().options.method).toBe("POST");
  });

  it("surfaces Nodics error messages from failed API responses", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({ message: "Store is required" }, { status: 400 }),
    );

    await expect(listProducts(config, { pageSize: "4" })).rejects.toThrow(
      "Store is required",
    );
  });
});
