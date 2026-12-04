import type { AgoraRuntimeConfig } from '../runtime/config';
import { profileUrl } from './profileClient';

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
  readonly authenticity?: { readonly verified?: boolean; readonly type?: string };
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
const pendingEngagementEndpoints = new WeakMap<AgoraRuntimeConfig, Promise<URL>>();

function moduleBaseUrl(value: string) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("Agora Engagement requires an HTTP(S) module endpoint");
  }
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url;
}

async function readEngagementEndpoint(config: AgoraRuntimeConfig, signal: AbortSignal) {
  const response = await fetch(profileUrl(config, "/nodics/backoffice/v0/bootstrap/public"), {
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
    signal,
    headers: {
      Accept: "application/json",
      "x-nodics-client-contract-version": String(publicBootstrapVersion),
    },
  });
  if (!response.ok) throw new Error("Agora public bootstrap returned HTTP " + response.status);

  const body = (await response.json()) as Envelope<PublicBootstrap> | null;
  const data = body?.data;
  if (data?.contractVersion !== publicBootstrapVersion || data.clientContractVersion !== publicBootstrapVersion) {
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
    pending = readEngagementEndpoint(config, signal).finally(() => pendingEngagementEndpoints.delete(config));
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
): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), config.requestTimeoutMs);
  try {
    const target = await engagementUrl(config, path, controller.signal, query);
    const response = await fetch(target, {
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        'x-correlation-id': crypto.randomUUID(),
        'x-enterprise-code': config.enterpriseCode,
        'x-tenant-code': config.tenantCode,
        tenant: config.tenantCode,
      },
    });
    const body = (await response.json()) as Envelope<T>;
    if (!response.ok) {
      throw new Error(body.message ?? body.errors?.[0]?.message ?? `Agora engagement request failed: ${response.status}`);
    }
    return envelopeData(body);
  } finally {
    window.clearTimeout(timeout);
  }
}

export function getReviewAggregate(config: AgoraRuntimeConfig, productCode: string) {
  return request<ReviewAggregate>(
    config,
    `v0/public/review-aggregates/PRODUCT/${encodeURIComponent(productCode)}`,
    { site: config.storeCode, locale: config.locale },
  );
}

export function listPublishedReviews(config: AgoraRuntimeConfig, productCode: string) {
  return request<PublicReviewPage>(
    config,
    'v0/public/reviews',
    {
      targetType: 'PRODUCT',
      targetCode: productCode,
      site: config.storeCode,
      locale: config.locale,
      limit: '3',
      sort: 'RECENT',
    },
  );
}
