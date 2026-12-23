import { envelopeData, type Envelope } from "./ownerResponse";
import type { AgoraRuntimeConfig } from "../runtime/config";

export interface MediaDescriptor {
  readonly code?: string;
  readonly mediaCode?: string;
  readonly role?: string;
  readonly name?: string;
  readonly description?: string;
  readonly formatCode?: string;
  readonly mimeType?: string;
  readonly sizeBytes?: number;
  readonly extension?: string;
  readonly access?: string;
  readonly businessPurpose?: string;
  readonly ownerType?: string;
  readonly ownerReference?: string;
  readonly deliveryUrl?: string;
  readonly publicUrl?: string;
  readonly url?: string;
  readonly altText?: string;
}

export interface ProductCard {
  readonly productCode: string;
  readonly name?: string;
  readonly slug?: string;
  readonly summary?: string;
  readonly brand?: string;
  readonly localizedAttributes?: Readonly<Record<string, unknown>>;
  readonly media?: {
    readonly primary?: MediaDescriptor;
    readonly secondary?: MediaDescriptor;
    readonly gallery?: readonly MediaDescriptor[];
  };
  readonly categoryCodes?: readonly string[];
  readonly collectionCodes?: readonly string[];
  readonly variantCodes?: readonly string[];
  readonly defaultVariantCode?: string;
  readonly price?: { readonly currency?: string; readonly unitAmount?: string };
  readonly availability?: {
    readonly available: boolean;
    readonly status?: string;
  };
  readonly apparel?: {
    readonly sizeSystemCode?: string;
    readonly options?: readonly {
      readonly variantCode?: string;
      readonly sizeCode?: string;
      readonly colourCode?: string;
      readonly colorCode?: string;
      readonly colourFamily?: string;
      readonly colorFamily?: string;
      readonly swatchMediaCode?: string;
      readonly fitCode?: string;
    }[];
  };
}

export interface ProductDetail extends ProductCard {
  readonly description?: string;
  readonly variants?: readonly unknown[];
  readonly relatedProductCodes?: readonly string[];
}

export interface DiscoveryResponse {
  readonly products: readonly ProductCard[];
  readonly facets?: Readonly<Record<string, readonly unknown[]>>;
  readonly total?: number;
  readonly totalCount?: number;
  readonly productCount?: number;
  readonly pagination?: {
    readonly total?: number;
    readonly totalCount?: number;
    readonly productCount?: number;
  };
}

export interface CartEntry {
  readonly variantCode?: string;
  readonly code: string;
  readonly productCode: string;
  readonly sku: string;
  readonly quantity: string;
  readonly unitAmount?: string;
  readonly status: string;
}

export interface CartResponse {
  readonly cart: {
    readonly code: string;
    readonly currency: string;
    readonly status: string;
    readonly revision?: string | number;
  };
  readonly entries: readonly CartEntry[];
  readonly totals?: { readonly subtotal?: string; readonly total?: string };
}

export interface CartCalculationResponse extends CartResponse {
  readonly cartCode?: string;
  readonly cartRevision?: string | number;
  readonly revision?: string | number;
  readonly subtotal?: string;
  readonly discountAmount?: string;
  readonly taxAmount?: string;
  readonly totalAmount?: string;
  readonly currency?: string;
  readonly decisions?: {
    readonly discount?: {
      readonly promotionCode?: string;
      readonly discountAmount?: string;
      readonly reasonCode?: string;
    };
  };
}

export type ShoppingListType = "WISHLIST" | "COMPARE" | "SAVE_FOR_LATER";

export interface ShoppingListEntry {
  readonly code: string;
  readonly productCode: string;
  readonly variantCode?: string;
  readonly status: string;
}

export interface ShoppingListResponse {
  readonly list: {
    readonly code: string;
    readonly listType: ShoppingListType;
    readonly ownerId: string;
    readonly status: string;
  };
  readonly entries: readonly ShoppingListEntry[];
}

export interface PromotionDecision {
  readonly promotionCode: string;
  readonly discountAmount: string;
  readonly currency?: string;
  readonly reasonCode?: string;
}

export interface PromotionPreviewResponse {
  readonly mode: "SIMULATION";
  readonly mutationPerformed: boolean;
  readonly selected: readonly {
    readonly code: string;
    readonly name?: string;
    readonly actions?: {
      readonly discountAmount?: string;
      readonly message?: string;
    };
  }[];
  readonly explanation: readonly {
    readonly promotionCode: string;
    readonly eligible: boolean;
    readonly reason: string;
    readonly priority?: number;
  }[];
  readonly redemptionStateMutation: "NONE" | "COMMITTED";
  readonly decisions?: readonly PromotionDecision[];
  readonly redemption?: { readonly code: string; readonly status: string };
  readonly applied?: boolean;
}

export interface ShippingMethodResponse {
  readonly methods: readonly {
    readonly code: string;
    readonly label: string;
    readonly price?: string;
    readonly currency?: string;
    readonly promise: string;
    readonly requiresAddress?: boolean;
    readonly returnEligible?: boolean;
  }[];
}

export interface ReturnMethodResponse {
  readonly methods: readonly {
    readonly code: string;
    readonly label: string;
    readonly promise?: string;
    readonly requiresAddress?: boolean;
  }[];
}

export type OrderLifecycleRequestType =
  | "CANCELLATION"
  | "RETURN"
  | "REFUND"
  | "EXCHANGE"
  | "REPLACEMENT"
  | "APPEAL";

export interface OrderLifecyclePayload {
  readonly code: string;
  readonly requestType: OrderLifecycleRequestType;
  readonly reasonCode: string;
  readonly policyVersion?: string;
  readonly evidence?: Readonly<Record<string, unknown>>;
}

export interface OrderLifecycleResponse {
  readonly code?: string;
  readonly orderCode: string;
  readonly requestType: OrderLifecycleRequestType;
  readonly status: string;
  readonly requiresApproval?: boolean;
  readonly eligible?: boolean;
  readonly policyVersion?: string;
  readonly reasonCodes?: readonly string[];
  readonly returnMethods?: readonly string[];
  readonly refundMethods?: readonly string[];
  readonly replacementSelectionRequired?: boolean;
  readonly appealEvidenceRequired?: boolean;
  readonly inspectionRequired?: boolean;
  readonly rmaCode?: string;
  readonly refundPreview?: {
    readonly currency?: string;
    readonly amount?: string;
    readonly method?: string;
    readonly status?: string;
    readonly reconciliationRequired?: boolean;
  };
  readonly downstreamOwners?: readonly string[];
  readonly automationPlan?: readonly {
    readonly step: string;
    readonly owner: string;
    readonly trigger?: string;
    readonly customerVisibleState?: string;
  }[];
  readonly rejectionAppealSupported?: boolean;
  readonly evidence?: Readonly<Record<string, unknown>>;
}

export interface CheckoutPaymentMethodsResponse {
  readonly cartCode: string;
  readonly cartRevision: number;
  readonly methods: unknown;
  readonly requiresPhysicalDelivery?: boolean;
}

export interface CheckoutPlacementRequest {
  readonly cartCode: string;
  readonly orderCode: string;
  readonly expectedCartRevision?: string;
  readonly calculationCode?: string;
  readonly couponCode?: string;
  readonly providerToken?: string;
  readonly customer: {
    readonly email: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly phone?: string;
  };
  readonly shippingAddress?: {
    readonly line1: string;
    readonly line2?: string;
    readonly city: string;
    readonly region?: string;
    readonly postalCode: string;
    readonly country: string;
  };
  readonly shippingMethod?: string;
  readonly paymentMethod: string;
  readonly acceptTerms?: true;
}

export interface CheckoutPlacementResponse {
  readonly code?: string;
  readonly orderCode?: string;
  readonly cartCode?: string;
  readonly status?: string;
  readonly evidence?: {
    readonly orderCode?: string;
    readonly completed?: readonly string[];
  };
}

export interface CustomerOrderSummary {
  readonly shippingMethod?: string;
  readonly code: string;
  readonly cartCode?: string;
  readonly status: string;
  readonly currency?: string;
  readonly totalAmount?: string;
  readonly created?: string;
  readonly occurredAt?: string;
  readonly evidence?: Readonly<Record<string, unknown>>;
}

export interface CustomerOrderDetailResponse {
  readonly order: CustomerOrderSummary;
  readonly entries?: readonly CartEntry[];
  readonly lifecycle?: readonly OrderLifecycleResponse[];
}

export interface DigitalEntitlementSummary {
  readonly code: string;
  readonly enterpriseCode?: string;
  readonly ownerId?: string;
  readonly orderCode?: string;
  readonly orderEntryCode?: string;
  readonly cartCode?: string;
  readonly productCode: string;
  readonly sku?: string;
  readonly status: string;
  readonly digitalDeliveryType?: string;
  readonly providerOwner?: string;
  readonly providerCode?: string;
  readonly claimStatus?: string;
  readonly purchasedAt?: string;
  readonly deliveredAt?: string;
  readonly revokedAt?: string;
  readonly evidence?: Readonly<Record<string, unknown>>;
}

export interface DigitalEntitlementResponse {
  readonly entitlements: readonly DigitalEntitlementSummary[];
}

export interface DigitalRevealResponse {
  readonly entitlementCode?: string;
  readonly couponCode?: string;
  readonly providerCode?: string;
  readonly status: string;
  readonly token?: string;
  readonly tokenAvailable?: boolean;
  readonly reasonCode?: string;
}

export class CommerceRequestError extends Error {
  constructor(readonly status: number, readonly code: string | undefined, message: string) {
    super(message);
  }
}

/** Build a Commerce request URL from the configured endpoint and query values. */
export function commerceUrl(
  config: AgoraRuntimeConfig,
  path: string,
  query?: Readonly<Record<string, string | undefined>>,
) {
  const target = new URL(path, config.commerceBaseUrl);
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value) target.searchParams.set(key, value);
  });
  return target;
}

async function parseBody<T>(response: Response): Promise<Envelope<T>> {
  const text = await response.text();
  if (!text) return {} as Envelope<T>;
  try {
    return JSON.parse(text) as Envelope<T>;
  } catch {
    throw new Error(
      `Agora commerce request returned non-JSON response: ${response.status}`,
    );
  }
}

async function request<T>(
  config: AgoraRuntimeConfig,
  path: string,
  options: RequestInit = {},
  query?: Readonly<Record<string, string | undefined>>,
): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(
    () => controller.abort(),
    config.requestTimeoutMs,
  );
  try {
    const response = await fetch(commerceUrl(config, path, query), {
      ...options,
      signal: options.signal ?? controller.signal,
      headers: {
        "content-type": "application/json",
        "x-enterprise-code": config.enterpriseCode,
        "x-tenant-code": config.tenantCode,
        tenant: config.tenantCode,
        ...options.headers,
      },
    });
    const body = await parseBody<T>(response);
    if (!response.ok) {
      const message =
        body?.message ??
        body?.errors?.[0]?.message ??
        `Agora commerce request failed: ${response.status}`;
      throw new CommerceRequestError(response.status, body?.code, message);
    }
    return envelopeData(body);
  } finally {
    window.clearTimeout(timeout);
  }
}

/** Request a page of products for the current storefront. */
export function listProducts(
  config: AgoraRuntimeConfig,
  input: {
    readonly brandCode?: string;
    readonly categoryCode?: string;
    readonly collectionCode?: string;
    readonly domainCode?: string;
    readonly q?: string;
    readonly filters?: string;
    readonly sortCode?: string;
    readonly page?: string;
    readonly pageSize?: string;
  },
) {
  return request<DiscoveryResponse>(
    config,
    "/nodics/product/v0/products/discovery",
    {},
    {
      storeCode: config.storeCode,
      locale: config.locale,
      brandCode: input.brandCode,
      categoryCode: input.categoryCode,
      collectionCode: input.collectionCode,
      domainCode: input.domainCode,
      q: input.q,
      filters: input.filters,
      sortCode: input.sortCode,
      page: input.page,
      pageSize: input.pageSize ?? "10",
    },
  );
}

/** Retrieve one product for the shopper’s selected catalogue. */
export function getProduct(config: AgoraRuntimeConfig, productCode: string) {
  return request<{
    readonly product: ProductDetail;
    readonly relatedProducts?: readonly ProductCard[];
  }>(
    config,
    `/nodics/product/v0/products/${encodeURIComponent(productCode)}`,
    {},
    { storeCode: config.storeCode, locale: config.locale },
  );
}

/** Request a new basket in the current storefront context. */
export async function createCart(config: AgoraRuntimeConfig, accessToken: string) {
  const opened = await request<CartResponse>(config, "/nodics/cart/v0/carts", {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({
      channelCode: config.salesChannelCode,
      storeCode: config.storeCode,
      locale: config.locale,
      currency: config.currency,
    }),
  });
  if (opened?.cart?.status !== "ACTIVE" || !opened.cart.code) {
    throw new Error("Your basket could not be opened. Try again before adding items.");
  }
  return opened;
}

/** Read the basket identified by the current shopping session. */
export function readCart(
  config: AgoraRuntimeConfig,
  accessToken: string,
  cartCode: string,
) {
  return request<CartResponse>(
    config,
    `/nodics/cart/v0/carts/${encodeURIComponent(cartCode)}`,
    { headers: { authorization: `Bearer ${accessToken}` } },
  );
}

/** Reuses the same signed command and payload when a network interruption hides its acknowledgement. */
async function basketCommand<T>(config: AgoraRuntimeConfig, path: string, options: RequestInit) {
  try {
    return await request<T>(config, path, options);
  } catch (error) {
    if (!(error instanceof TypeError || error instanceof DOMException && ["AbortError", "NetworkError"].includes(error.name))) throw error;
    return request<T>(config, path, options);
  }
}

/** Add a selected item to the shopper’s basket. */
export function addCartEntry(
  config: AgoraRuntimeConfig,
  accessToken: string,
  cartCode: string,
  entry: {
    readonly productCode: string;
    readonly variantCode?: string;
    readonly sku?: string;
    readonly quantity: string;
  },
  expectedRevision?: string,
) {
  return basketCommand<CartResponse>(
    config,
    `/nodics/cart/v0/carts/${encodeURIComponent(cartCode)}/entries`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}`, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({ ...entry, expectedRevision }),
    },
  );
}

/** Submit changes to an existing basket line. */
export function updateCartEntry(
  config: AgoraRuntimeConfig,
  accessToken: string,
  cartCode: string,
  entryCode: string,
  quantity: string,
  expectedRevision?: string,
) {
  return basketCommand<CartResponse>(
    config,
    `/nodics/cart/v0/carts/${encodeURIComponent(cartCode)}/entries/${encodeURIComponent(entryCode)}`,
    {
      method: "PATCH",
      headers: { authorization: `Bearer ${accessToken}`, "idempotency-key": crypto.randomUUID() },
      body: JSON.stringify({ quantity, expectedRevision }),
    },
  );
}

/** Request removal of a selected basket line. */
export function removeCartEntry(
  config: AgoraRuntimeConfig,
  accessToken: string,
  cartCode: string,
  entryCode: string,
  expectedRevision?: string,
) {
  return basketCommand<CartResponse>(
    config,
    `/nodics/cart/v0/carts/${encodeURIComponent(cartCode)}/entries/${encodeURIComponent(entryCode)}`,
    {
      method: "DELETE",
      ...(expectedRevision === undefined ? {} : { body: JSON.stringify({ expectedRevision }) }),
      headers: { authorization: `Bearer ${accessToken}`, "idempotency-key": crypto.randomUUID() },
    },
  );
}

/** Ask Cart to calculate the basket using current pricing. */
export function calculateCart(
  config: AgoraRuntimeConfig,
  accessToken: string,
  cartCode: string,
  expectedRevision?: string,
  couponCode?: string,
) {
  return request<CartCalculationResponse>(
    config,
    `/nodics/cart/v0/carts/${encodeURIComponent(cartCode)}/calculations`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        expectedRevision,
        ...(couponCode ? { couponCode } : {}),
      }),
    },
  );
}

/** Read saved products for the current customer. */
export function readShoppingList(
  config: AgoraRuntimeConfig,
  accessToken: string,
  listType: ShoppingListType,
) {
  return request<ShoppingListResponse>(
    config,
    `/nodics/shoppingList/v0/lists/${encodeURIComponent(listType)}`,
    { headers: { authorization: `Bearer ${accessToken}` } },
    { storeCode: config.storeCode, locale: config.locale },
  );
}

/** Save the selected product to the customer’s list. */
export function addShoppingListEntry(
  config: AgoraRuntimeConfig,
  accessToken: string,
  listType: ShoppingListType,
  entry: { readonly productCode: string; readonly variantCode?: string },
) {
  return request<ShoppingListResponse>(
    config,
    `/nodics/shoppingList/v0/lists/${encodeURIComponent(listType)}/entries`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        ...entry,
        storeCode: config.storeCode,
        locale: config.locale,
      }),
    },
  );
}

/** Remove the selected product from the customer’s saved list. */
export function removeShoppingListEntry(
  config: AgoraRuntimeConfig,
  accessToken: string,
  listType: ShoppingListType,
  entryCode: string,
) {
  return request<ShoppingListResponse>(
    config,
    `/nodics/shoppingList/v0/lists/${encodeURIComponent(listType)}/entries/${encodeURIComponent(entryCode)}`,
    {
      method: "DELETE",
      headers: { authorization: `Bearer ${accessToken}` },
    },
    { storeCode: config.storeCode, locale: config.locale },
  );
}

/** Request a discount preview without applying the code. */
export function previewPromotion(
  config: AgoraRuntimeConfig,
  accessToken: string,
  payload: {
    readonly cartCode?: string;
    readonly subtotal: string;
    readonly productCodes: readonly string[];
    readonly currency: string;
    readonly couponCode?: string;
  },
) {
  return request<PromotionPreviewResponse>(
    config,
    "/nodics/promotion/v0/promotions/preview",
    {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ ...payload, storeCode: config.storeCode }),
    },
  );
}

/** Apply a promotion to the selected basket. */
export function applyPromotion(
  config: AgoraRuntimeConfig,
  accessToken: string,
  payload: {
    readonly cartCode?: string;
    readonly subtotal: string;
    readonly productCodes: readonly string[];
    readonly currency: string;
    readonly couponCode?: string;
    readonly idempotencyKey: string;
  },
) {
  return request<PromotionPreviewResponse>(
    config,
    "/nodics/promotion/v0/promotions/apply",
    {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ ...payload, storeCode: config.storeCode }),
    },
  );
}

/** Request shipping choices available for the current checkout. */
export function listShippingMethods(config: AgoraRuntimeConfig) {
  return request<ShippingMethodResponse>(
    config,
    "/nodics/fulfillmentCore/v0/shipping/methods",
    {},
    { storeCode: config.storeCode },
  );
}

/** Read return options for the selected purchase. */
export function listReturnMethods(config: AgoraRuntimeConfig) {
  return request<ReturnMethodResponse>(
    config,
    "/nodics/fulfillmentCore/v0/returns/methods",
    {},
    { storeCode: config.storeCode },
  );
}

/** Retrieve payment methods eligible for the current basket. */
export function listCheckoutPaymentMethods(
  config: AgoraRuntimeConfig,
  accessToken: string,
  cartCode: string,
) {
  return request<CheckoutPaymentMethodsResponse>(
    config,
    `/nodics/checkoutCore/v0/checkouts/carts/${encodeURIComponent(cartCode)}/payment-methods`,
    { headers: { authorization: `Bearer ${accessToken}` } },
  );
}

/** Submit the reviewed basket and checkout selections for placement. */
export function placeCheckout(
  config: AgoraRuntimeConfig,
  accessToken: string,
  payload: CheckoutPlacementRequest,
  idempotencyKey: string,
) {
  return basketCommand<CheckoutPlacementResponse>(
    config,
    "/nodics/checkoutCore/v0/checkouts/place",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "idempotency-key": idempotencyKey,
      },
      body: JSON.stringify(payload),
    },
  ).then(receipt => {
    // A completed payment journal can use the original command key as its record code.
    const orderCode = receipt.orderCode ?? receipt.evidence?.orderCode ?? receipt.code;
    if ((orderCode !== undefined && orderCode !== payload.orderCode) ||
        (receipt.evidence?.orderCode !== undefined && receipt.evidence.orderCode !== payload.orderCode) ||
        (receipt.cartCode !== undefined && receipt.cartCode !== payload.cartCode) ||
        (["COMPLETED", "PLACED"].includes(String(receipt.status).toUpperCase()) && !orderCode))
      throw new Error("Check the original order before trying another payment.");
    return { ...receipt, orderCode };
  });
}

/** Read one order under the signed-in customer’s access. */
export function readCustomerOrder(
  config: AgoraRuntimeConfig,
  accessToken: string,
  orderCode: string,
) {
  return request<CustomerOrderDetailResponse>(
    config,
    `/nodics/order/v0/orders/${encodeURIComponent(orderCode)}`,
    { headers: { authorization: `Bearer ${accessToken}` } },
  );
}

/** Request the current customer’s order history. */
export function listCustomerOrders(
  config: AgoraRuntimeConfig,
  accessToken: string,
) {
  return request<readonly CustomerOrderSummary[]>(
    config,
    "/nodics/order/v0/orders",
    { headers: { authorization: `Bearer ${accessToken}` } },
  );
}

/** List digital rights granted to the customer. */
export function listDigitalEntitlements(
  config: AgoraRuntimeConfig,
  accessToken: string,
) {
  return request<DigitalEntitlementResponse>(
    config,
    "/nodics/digitalCore/v0/entitlements",
    { headers: { authorization: `Bearer ${accessToken}` } },
  );
}

/** Request disclosure of a selected digital entitlement. */
export function revealDigitalEntitlement(
  config: AgoraRuntimeConfig,
  accessToken: string,
  entitlementCode: string,
) {
  return request<DigitalRevealResponse>(
    config,
    `/nodics/digitalCore/v0/entitlements/${encodeURIComponent(entitlementCode)}/reveal`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({}),
    },
  );
}

/** Preview the effect of an order service request. */
export function previewOrderLifecycleRequest(
  config: AgoraRuntimeConfig,
  accessToken: string,
  orderCode: string,
  payload: Omit<OrderLifecyclePayload, "code" | "reasonCode"> &
    Partial<Pick<OrderLifecyclePayload, "code" | "reasonCode">>,
) {
  return request<OrderLifecycleResponse>(
    config,
    `/nodics/order/v0/orders/${encodeURIComponent(orderCode)}/lifecycle/preview`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    },
  );
}

/** Submit a service request against the selected customer order. */
export function createOrderLifecycleRequest(
  config: AgoraRuntimeConfig,
  accessToken: string,
  orderCode: string,
  payload: OrderLifecyclePayload,
  idempotencyKey: string,
) {
  return request<OrderLifecycleResponse>(
    config,
    `/nodics/order/v0/orders/${encodeURIComponent(orderCode)}/lifecycle`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "idempotency-key": idempotencyKey,
      },
      body: JSON.stringify(payload),
    },
  );
}

/** Retrieve existing service requests for the customer order. */
export function listOrderLifecycleRequests(
  config: AgoraRuntimeConfig,
  accessToken: string,
  orderCode: string,
) {
  return request<readonly OrderLifecycleResponse[]>(
    config,
    `/nodics/order/v0/orders/${encodeURIComponent(orderCode)}/lifecycle`,
    { headers: { authorization: `Bearer ${accessToken}` } },
  );
}
