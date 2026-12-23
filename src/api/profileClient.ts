import { envelopeData, type Envelope } from "./ownerResponse";
import type { AgoraRuntimeConfig } from '../runtime/config';

export interface CustomerAuthenticationResponse {
  readonly authToken?: string;
  readonly accessToken?: string;
  readonly refreshToken?: string;
  readonly customerId?: string;
  readonly code?: string;
  readonly loginId?: string;
  readonly email?: string;
}

/** Build the customer Profile URL from the configured receiver. */
export function profileUrl(config: AgoraRuntimeConfig, path: string) {
  return new URL(path, config.profileBaseUrl);
}

async function parseBody<T>(response: Response): Promise<Envelope<T>> {
  const text = await response.text();
  if (!text) return {} as Envelope<T>;
  try {
    return JSON.parse(text) as Envelope<T>;
  } catch {
    throw new Error(`Agora profile request returned non-JSON response: ${response.status}`);
  }
}

async function profileResponse<T>(config: AgoraRuntimeConfig, path: string, options: RequestInit): Promise<Envelope<T>> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), config.requestTimeoutMs);
  try {
    const response = await fetch(profileUrl(config, path), {
      ...options,
      signal: options.signal ?? controller.signal,
      headers: {
        'content-type': 'application/json',
        'x-enterprise-code': config.enterpriseCode,
        'x-tenant-code': config.tenantCode,
        tenant: config.tenantCode,
        ...options.headers,
      },
    });
    const body = await parseBody<T>(response);
    if (!response.ok) {
      const message = body.message ?? body.errors?.[0]?.message ?? `Agora profile request failed: ${response.status}`;
      throw new Error(message);
    }
    return body;
  } finally {
    window.clearTimeout(timeout);
  }
}

async function request<T>(config: AgoraRuntimeConfig, path: string, options: RequestInit = {}): Promise<T> {
  return envelopeData(await profileResponse<T>(config, path, options));
}

/** Use Profile's customer-only cookie path. The browser sends the refresh cookie only to Profile. */
export function browserSessionRequest(config: AgoraRuntimeConfig, action: 'logout', body: object, csrf: string): Promise<true>;
/** Return the authenticated customer session after login or restoration. */
export function browserSessionRequest(config: AgoraRuntimeConfig, action: 'authenticate'|'restore', body: object, csrf?: string): Promise<CustomerAuthenticationResponse>;
/** Send the selected cookie-based session operation and check the Profile response. */
export function browserSessionRequest(config: AgoraRuntimeConfig, action: 'authenticate'|'restore'|'logout',
  body: object, csrf?: string) {
  if (window.location.protocol !== 'https:' || new URL(config.profileBaseUrl).protocol !== 'https:' ||
      (action !== 'authenticate' && !csrf)) throw new Error('Please sign in on the secure storefront.');
  return profileResponse<CustomerAuthenticationResponse | true>(config, '/nodics/profile/v0/customer/browser/' + action, {
    method:'POST', credentials:'include', cache:'no-store', redirect:'error',
    headers:csrf ? {'x-csrf-token':csrf} : {}, body:JSON.stringify(body),
  }).then(reply => {
    const result = envelopeData(reply);
    if (action === 'logout') {
      if (reply.code !== 'SUC_AUTH_00000' || reply.result !== true)
        throw new Error('Profile could not confirm sign-out.');
      return true as const;
    }
    if (result === true || typeof result !== 'object') throw new Error('Please sign in again.');
    return result;
  });
}

/** Submit customer credentials for storefront access. */
export function authenticateCustomer(
  config: AgoraRuntimeConfig,
  credentials: { readonly loginId: string; readonly password: string },
) {
  return request<CustomerAuthenticationResponse>(
    config,
    '/nodics/profile/v0/customer/authenticate',
    {
      method: 'POST',
      body: JSON.stringify(credentials),
    },
  );
}

/** Resolve the access token used for signed customer requests. */
export function customerAccessToken(response: CustomerAuthenticationResponse) {
  return response.authToken || response.accessToken;
}

/** Profile discloses form bounds only for the current admitted site. */
export interface SignupAvailability {
  readonly available: true;
  readonly minimumPasswordCharacters: number;
  readonly maximumPasswordCharacters: number;
}

function signupRequest<T>(config: AgoraRuntimeConfig, operation: 'register' | 'registration-availability' | 'guest', body: object) {
  const base = new URL(config.profileBaseUrl);
  if (base.protocol !== 'https:' || window.location.protocol !== 'https:') {
    throw new Error('Registration requires a secure connection.');
  }
  return request<T>(config, '/nodics/profile/v0/customer/browser/' + operation, {
    method: 'POST', body: JSON.stringify(body), cache: 'no-store', redirect: 'error', credentials: 'omit',
  });
}

/** Read registration availability before displaying the sign-up form. */
export async function customerSignupAvailability(config: AgoraRuntimeConfig) {
  try {
    const form = await signupRequest<SignupAvailability>(config, 'registration-availability', {});
    if (form?.available === true && Number.isSafeInteger(form.minimumPasswordCharacters) &&
        Number.isSafeInteger(form.maximumPasswordCharacters) && form.minimumPasswordCharacters > 0 &&
        form.maximumPasswordCharacters >= form.minimumPasswordCharacters) return form;
  } catch {
    // Existing sign-in remains usable when Profile cannot confirm this site.
  }
  return undefined;
}

/** Send the completed customer enrollment to Profile. */
export async function registerCustomer(config: AgoraRuntimeConfig, form: { name: string; email: string; password: string }) {
  const { name, email, password } = form;
  try {
    const result = await signupRequest<{ registered: boolean }>(config, 'register', { name, email, password });
    return result?.registered === true;
  } catch {
    // Do not echo server errors, infer ownership or retry an uncertain creation.
    return false;
  }
}

/** Profile binds the shopper to the signed session. The edit carries only the two names and their owner version. */
export interface AccountName {
  firstName: string;
  lastName: string;
  version: string;
}

/** Choose the shopper name displayed in the account menu. */
export async function accountName(config: AgoraRuntimeConfig, token: string, edit?: AccountName): Promise<AccountName> {
  if (!token || new URL(config.profileBaseUrl).protocol !== 'https:' || window.location.protocol !== 'https:') {
    throw new Error('Account changes need a secure sign-in.');
  }
  const value = await request<AccountName>(config, '/nodics/profile/v0/customer/account' + (edit ? '/name' : ''), {
    method: edit ? 'POST' : 'GET', cache: 'no-store', redirect: 'error', credentials: 'omit',
    headers: { authorization: `Bearer ${token}` },
    ...(edit ? {body: JSON.stringify({ firstName: edit.firstName, lastName: edit.lastName, expectedVersion: edit.version })} : {}),
  });
  if (!value || typeof value.firstName !== 'string' || typeof value.lastName !== 'string' ||
      typeof value.version !== 'string' || !/^[a-f0-9]{64}$/.test(value.version) ||
      (edit && (value.firstName !== edit.firstName || value.lastName !== edit.lastName))) {
    throw new Error('Profile did not confirm this name.');
  }
  return { firstName: value.firstName, lastName: value.lastName, version: value.version };
}

/** Customer-owned fields shared with the shipping form. No caller identity or storage address is accepted. */
export interface Destination { addressLine1:string; city:string; state:string; postalCode:string; countryCode:string }
export type SavedDestination = Destination & { code:string };
export interface AddressBook { version:string; addresses:SavedDestination[] }
export type AddressChange = { action:"ADD"; address:Destination } |
  { action:"REPLACE"; code:string; address:Destination } | { action:"REMOVE"; code:string };

/** Use the current session and require a complete confirmed book. Never retry a write on an uncertain response. */
export async function accountAddresses(config: AgoraRuntimeConfig, token:string,
  change?: AddressChange & { expectedVersion:string }): Promise<AddressBook> {
  if (!token || profileUrl(config, "/").protocol !== "https:" || window.location.protocol !== "https:") {
    throw new Error("A secure customer session is required.");
  }
  const value = await request<AddressBook>(config, "/nodics/profile/v0/customer/account/addresses", {
    method: change ? "POST" : "GET", cache:"no-store", redirect:"error", credentials:"omit",
    headers:{ authorization:`Bearer ` + token },
    ...(change ? { body:JSON.stringify(change) } : {}),
  });
  if (!value || !/^[a-f0-9]{64}$/.test(value.version) || !Array.isArray(value.addresses) ||
      value.addresses.some(row => !row || ![row.code, row.addressLine1, row.city, row.state, row.postalCode,
        row.countryCode].every(field => typeof field === "string" && field.trim())) ||
      new Set(value.addresses.map(row => row.code)).size !== value.addresses.length ||
      change && (value.version === change.expectedVersion ||
        change.action !== "ADD" && value.addresses.some(row => row.code === change.code) ||
        change.action !== "REMOVE" && !value.addresses.some(row =>
          Object.entries(change.address).every(([key,v]) => row[key as keyof Destination] === v)))) {
    throw new Error("Profile could not confirm the address book.");
  }
  return value;
}

/** The recovery factor never enters a URL, a log or browser storage. */
export async function customerRecovery(config:AgoraRuntimeConfig, body:object, token?:string) {
  if (!usesSecureRecovery(config)) throw new Error("Open the secure storefront to recover your account.");
  try {
    return await request<{version?:string;purpose?:string;status?:string;available?:boolean;recoveryCode?:string;passwordChanged?:boolean}>(
      config, "/nodics/profile/v0/customer/" + (token ? "account/recovery" : "browser/recover"), {
        method:"POST",cache:"no-store",credentials:"omit",redirect:"error",body:JSON.stringify(body),
        headers:token ? {authorization:"Bearer "+token} : {},
      });
  } catch { throw new Error("Recovery could not be confirmed. Check your details or contact support."); }
}

/** Keep credential recovery on HTTPS for both ends. */
export function usesSecureRecovery(config:AgoraRuntimeConfig) {
  return typeof window!=="undefined" && window.location.protocol==="https:" && new URL(config.profileBaseUrl).protocol==="https:";
}

/** Obtain the owner's unique proof. A proof cannot be substituted for a signed access token. */
export async function requestGuestProof(config: AgoraRuntimeConfig) {
  const result = await signupRequest<{guestProof: string}>(config, "guest", {storeCode: config.storeCode, consent: true});
  if (typeof result.guestProof !== "string" || !result.guestProof.includes(":")) throw Error("Guest proof unavailable");
  return result.guestProof;
}
