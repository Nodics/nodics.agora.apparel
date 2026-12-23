import { runtimeConfig, type AgoraRuntimeConfig } from '../runtime/config';

export interface CustomerSession {
  readonly guest?: boolean;
  readonly accessToken?: string;
  readonly mode: 'authenticated' | 'localFallback';
  readonly customerId: string;
  readonly email: string;
}

/** A visitor can maintain a local cart without impersonating a shopper. */
export const agoraCustomerSessionFallback: CustomerSession = Object.freeze({
  mode: 'localFallback',
  customerId: '',
  email: '',
});

const storageKey = 'nodics.storefront.customerSession';

/** Keep the browser hint within the original Profile, Enterprise and selling context. */
function sessionScope(config: AgoraRuntimeConfig): string {
  return JSON.stringify([
    config.profileBaseUrl, config.commerceBaseUrl, config.tenantCode, config.enterpriseCode,
    config.siteCode, config.storeCode, config.salesChannelCode, config.channel, config.domainCode,
  ]);
}

/** A Profile refresh cookie stays HttpOnly. Retain only a scope-bound digest of its rotating CSRF companion. */
export function usesProfileCookies(config: AgoraRuntimeConfig): boolean {
  return typeof window !== "undefined" && window.location.protocol === "https:" &&
    new URL(config.profileBaseUrl).protocol === "https:";
}

async function browserHint(config: AgoraRuntimeConfig, csrf: string): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify([sessionScope(config),csrf]));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
}

/** Never restore or end another same-host application's customer session. */
export async function browserProof(config: AgoraRuntimeConfig, remember = false) {
  if (!usesProfileCookies(config)) return;
  try {
    const cookies = document.cookie.split(";").map(value => value.trim())
      .filter(value => value.startsWith("nodics_customer_csrf="));
    const csrf = cookies[0]?.split("=")[1];
    if (cookies.length !== 1 || !csrf || !/^[a-zA-Z0-9_-]{43}$/.test(csrf)) return;
    const digest = await browserHint(config,csrf);
    if (remember) window.localStorage.setItem(storageKey, digest);
    return window.localStorage.getItem(storageKey) === digest ? csrf : undefined;
  } catch {
    return;
  }
}

/** Only restore a complete sign-in. The receiving owners still verify the token on each request. */
export function resolveAgoraCustomerSession(
  config: AgoraRuntimeConfig,
  storage?: Pick<Storage, 'getItem'>,
): CustomerSession {
  try {
    if (usesProfileCookies(config)) return agoraCustomerSessionFallback;
    const raw = (storage ?? window.localStorage).getItem(storageKey);
    if (!raw) return agoraCustomerSessionFallback;
    const saved = JSON.parse(raw);
    if (saved?.mode !== 'authenticated' || saved.scope !== sessionScope(config) ||
        ![saved.accessToken, saved.customerId, saved.email].every(
          (value) => typeof value === 'string' && value.trim().length > 0,
        )) return agoraCustomerSessionFallback;
    return { mode: 'authenticated', accessToken: saved.accessToken, customerId: saved.customerId, email: saved.email };
  } catch {
    return agoraCustomerSessionFallback;
  }
}

/** Remember only this shopper's Profile sign-in. Discard any prior stored guest state. */
export function saveAgoraCustomerSession(
  session: CustomerSession,
  storage: Pick<Storage, 'setItem'> = window.localStorage,
  config: AgoraRuntimeConfig = runtimeConfig,
) {
  if (usesProfileCookies(config)) return;
  storage.setItem(storageKey, JSON.stringify({ ...session, scope: sessionScope(config) }));
}

/** Clear saved storefront session state for the current browser. */
export function clearAgoraCustomerSession(storage?: Pick<Storage, 'removeItem'>) {
  try {
    (storage ?? window.localStorage).removeItem(storageKey);
  } catch {
    // A blocked storage API must never keep the shopper signed in in memory.
  }
}
