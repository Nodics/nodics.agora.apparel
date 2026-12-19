/** @file Public product reviews and signed customer commands through the configured Engagement owner. */
import type { AgoraRuntimeConfig } from "../runtime/config";
import { profileUrl } from "./profileClient";

export interface ReviewAggregate {
  readonly targetType?: string;
  readonly targetCode?: string;
  readonly count?: number;
  readonly average?: number;
  readonly distribution?: Readonly<Record<string, number>>;
  readonly verifiedCount?: number;
}

export interface PublicReview {
  readonly reviewCode?: string;
  readonly targetCode?: string;
  readonly overallRating?: number;
  readonly title?: string;
  readonly body?: string;
  readonly authenticity?: {
    readonly verified?: boolean;
    readonly type?: string;
  };
  readonly helpfulCount?: number;
  readonly publishedAt?: string;
}

export interface PublicReviewPage {
  readonly items: readonly PublicReview[];
  readonly total?: number;
}

interface Envelope<T> {
  readonly data?: T;
  readonly result?: T;
  readonly message?: string;
  readonly errors?: readonly { readonly message?: string }[];
}

interface PublicBootstrap {
  readonly contractVersion?: number;
  readonly clientContractVersion?: number;
  readonly endpoints?: { readonly engagement?: string };
}

const publicBootstrapVersion = 1;
const pendingEngagementEndpoints = new WeakMap<
  AgoraRuntimeConfig,
  Promise<URL>
>();

function moduleBaseUrl(value: string) {
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error("Agora Engagement requires an HTTP(S) module endpoint");
  }
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url;
}

async function readEngagementEndpoint(
  config: AgoraRuntimeConfig,
  signal: AbortSignal,
) {
  const response = await fetch(
    profileUrl(config, "/nodics/backoffice/v0/bootstrap/public"),
    {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal,
      headers: {
        Accept: "application/json",
        "x-nodics-client-contract-version": String(publicBootstrapVersion),
      },
    },
  );
  if (!response.ok)
    throw new Error("Agora public bootstrap returned HTTP " + response.status);

  const body = (await response.json()) as Envelope<PublicBootstrap> | null;
  const data = body?.data;
  if (
    data?.contractVersion !== publicBootstrapVersion ||
    data.clientContractVersion !== publicBootstrapVersion
  ) {
    throw new Error("Agora public bootstrap contract is incompatible");
  }
  const endpoint = data.endpoints?.engagement;
  if (typeof endpoint !== "string" || !endpoint) {
    throw new Error("Agora public bootstrap did not advertise Engagement");
  }
  return moduleBaseUrl(endpoint);
}

function engagementEndpoint(config: AgoraRuntimeConfig, signal: AbortSignal) {
  if (config.engagementBaseUrl) {
    const url = moduleBaseUrl(config.engagementBaseUrl);
    if (url.pathname === "/") url.pathname = "/nodics/engagement/";
    return url;
  }

  // Product details request the review list and aggregate concurrently.
  // Share that lookup and discard it when settled so later requests can discover a moved runtime.
  let pending = pendingEngagementEndpoints.get(config);
  if (!pending) {
    pending = readEngagementEndpoint(config, signal).finally(() =>
      pendingEngagementEndpoints.delete(config),
    );
    pendingEngagementEndpoints.set(config, pending);
  }
  return pending;
}

async function engagementUrl(
  config: AgoraRuntimeConfig,
  path: string,
  signal: AbortSignal,
  query?: Readonly<Record<string, string | undefined>>,
) {
  const target = new URL(path, await engagementEndpoint(config, signal));
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value) target.searchParams.set(key, value);
  });
  return target;
}

function envelopeData<T>(body: Envelope<T>): T {
  return (body.data ?? body.result ?? body) as T;
}

async function request<T>(
  config: AgoraRuntimeConfig,
  path: string,
  query?: Readonly<Record<string, string | undefined>>,
  customer?: { token: string; body?: object },
): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(
    () => controller.abort(),
    config.requestTimeoutMs,
  );
  try {
    const target = await engagementUrl(config, path, controller.signal, query);
    if (customer) {
      const profile = new URL(config.profileBaseUrl);
      const local =
        ["localhost", "127.0.0.1", "[::1]"].includes(profile.hostname) &&
        profile.hostname === target.hostname;
      if (
        !customer.token.trim() ||
        (target.protocol !== "https:" && !local) ||
        (!config.engagementBaseUrl &&
          (profile.hostname !== target.hostname ||
            (profile.protocol !== "https:" && !local)))
      )
        throw new Error("Untrusted review destination");
    }
    const response = await fetch(target, {
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      ...(customer?.body
        ? { method: "POST", body: JSON.stringify(customer.body) }
        : {}),
      signal: controller.signal,
      headers: {
        ...(customer ? { authorization: "Bearer " + customer.token } : {}),
        "content-type": "application/json",
        "x-correlation-id": crypto.randomUUID(),
        "x-enterprise-code": config.enterpriseCode,
        "x-tenant-code": config.tenantCode,
        tenant: config.tenantCode,
      },
    });
    const body = (await response.json()) as Envelope<T>;
    if (!response.ok) {
      throw new Error(
        body.message ??
          body.errors?.[0]?.message ??
          `Agora engagement request failed: ${response.status}`,
      );
    }
    if (
      customer &&
      (!body ||
        body.errors?.length ||
        !body.data ||
        ("success" in body && body.success === false) ||
        ("acknowledged" in body && body.acknowledged === false) ||
        ("error" in body && body.error))
    )
      throw new Error("Unconfirmed review");
    return envelopeData(body);
  } finally {
    window.clearTimeout(timeout);
  }
}

export function getReviewAggregate(
  config: AgoraRuntimeConfig,
  productCode: string,
) {
  return request<ReviewAggregate>(
    config,
    `v0/public/review-aggregates/PRODUCT/${encodeURIComponent(productCode)}`,
    { site: config.storeCode, locale: config.locale },
  );
}

export function listPublishedReviews(
  config: AgoraRuntimeConfig,
  productCode: string,
) {
  return request<PublicReviewPage>(config, "v0/public/reviews", {
    targetType: "PRODUCT",
    targetCode: productCode,
    site: config.storeCode,
    locale: config.locale,
    limit: "3",
    sort: "RECENT",
  });
}

export interface ShopperReview {
  code: string;
  status: string;
  revision: number;
  body?: string;
  overallRating?: number;
}
type ReviewRecord = ShopperReview & {
  site: string;
  locale: string;
  targetType: string;
  targetCode: string;
};

/** Keep private feedback on the selected product, Store and language. */
function ownReview(
  config: AgoraRuntimeConfig,
  product: string,
  row: ReviewRecord,
): ShopperReview {
  if (
    !row ||
    row.targetType !== "PRODUCT" ||
    row.targetCode !== product ||
    row.site !== config.storeCode ||
    row.locale !== config.locale ||
    typeof row.code !== "string" ||
    !/^[-A-Za-z0-9_.]+$/.test(row.code) ||
    !Number.isSafeInteger(row.revision) ||
    row.revision < 0 ||
    typeof row.status !== "string" ||
    !row.status ||
    (row.body !== undefined && typeof row.body !== "string")
  )
    throw new Error("Unconfirmed review scope");
  return {
    code: row.code,
    status: row.status,
    revision: row.revision,
    ...(row.body ? { body: row.body } : {}),
    ...(typeof row.overallRating === "number"
      ? { overallRating: row.overallRating }
      : {}),
  };
}

/** Signed owner history never uses the public projection as a receipt. */
export async function shopperReviews(
  config: AgoraRuntimeConfig,
  token: string,
  product: string,
) {
  const rows = await request<ReviewRecord[]>(
    config,
    "v0/customer/reviews",
    {
      targetType: "PRODUCT",
      targetCode: product,
      site: config.storeCode,
      locale: config.locale,
    },
    { token },
  );
  if (!Array.isArray(rows)) throw new Error("Unconfirmed review history");
  return rows.map((row) => ownReview(config, product, row));
}

/** One submission or revision-bound withdrawal. Do not retry a write on an uncertain response. */
export async function changeReview(
  config: AgoraRuntimeConfig,
  token: string,
  product: string,
  change: { rating: number; text: string } | { withdraw: ShopperReview },
) {
  const previous = "withdraw" in change ? change.withdraw : undefined;
  const path =
    "v0/customer/reviews" +
    (previous ? "/" + encodeURIComponent(previous.code) + "/withdraw" : "");
  const body =
    "withdraw" in change
      ? { expectedRevision: change.withdraw.revision }
      : {
          targetType: "PRODUCT",
          targetCode: product,
          site: config.storeCode,
          locale: config.locale,
          channel: config.channel,
          overallRating: change.rating,
          body: change.text.trim(),
        };
  const result = await request<ReviewRecord | ReviewRecord[]>(
    config,
    path,
    undefined,
    { token, body },
  );
  const rows = Array.isArray(result) ? result : [result];
  if (rows.length !== 1) throw new Error("Unconfirmed review result");
  const row = ownReview(config, product, rows[0]!);
  if (
    previous
      ? row.status !== "WITHDRAWN" ||
        row.code !== previous.code ||
        row.revision !== previous.revision + 1
      : !["PENDING_MODERATION", "SUBMITTED", "APPROVED"].includes(row.status) ||
        row.revision !== 1 ||
        ("rating" in change &&
          (row.overallRating !== change.rating ||
            (row.body ?? "") !== change.text.trim()))
  )
    throw new Error("Unconfirmed review decision");
  return row;
}
