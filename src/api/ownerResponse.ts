/** Wire shape shared by this storefront's clients. Each feature checks its own receipt. */
export interface Envelope<T> {
  readonly code?: string;
  readonly data?: T;
  readonly result?: T;
  readonly message?: string;
  readonly errors?: readonly { readonly message?: string }[];
}

/** A resolved HTTP exchange alone does not establish a usable owner result. */
export function isOwnerResponse(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const body = value as Record<string, unknown>;
  return Object.keys(body).length > 0 && body.success !== false && body.failed !== true &&
    body.acknowledged !== false && !body.error && !(typeof body.code === "string" && body.code.startsWith("ERR_")) &&
    (body.errors === undefined || (Array.isArray(body.errors) && !body.errors.length)) &&
    !("data" in body && "result" in body);
}

/** Keep an uncertain response out of automatic transport retry. */
export function envelopeData<T>(body: Envelope<T>): T {
  if (!isOwnerResponse(body)) throw new Error("The response could not be confirmed.");
  const value = "data" in body ? body.data : "result" in body ? body.result : body;
  if (value == null) throw new Error("The response could not be confirmed.");
  return value as T;
}
