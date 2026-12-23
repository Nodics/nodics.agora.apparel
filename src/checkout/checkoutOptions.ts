export interface ShippingOption {
  readonly code: string;
  readonly label: string;
  readonly price: number;
  readonly currency: string;
  readonly promise: string;
  readonly requiresAddress: boolean;
  readonly returnEligible: boolean;
}

export type PaymentOption = Readonly<
  | { code: 'CARD'; label: string; collectionMode: 'OFFLINE_CARD_TEST' }
  | { code: 'CASH_ON_DELIVERY'; label: string; collectionMode: 'NONE' }
>;

/** Accepts only backend-declared methods this renderer can prepare. */
export function normalizePaymentOptions(input: unknown): readonly PaymentOption[] {
  if (!Array.isArray(input) || input.length > 16) return [];
  const supported = input.filter((method): method is PaymentOption =>
    typeof method?.label === 'string' && method.label.trim().length > 0 && method.label.length <= 80 &&
    (method.code === 'CARD' && method.collectionMode === 'OFFLINE_CARD_TEST' ||
      method.code === 'CASH_ON_DELIVERY' && method.collectionMode === 'NONE'),
  );
  return new Set(supported.map(({ code }) => code)).size === supported.length ? supported : [];
}

/** Adapt the returned shipping choices for checkout selection. */
export function normalizeShippingOptions(methods?: readonly Partial<ShippingOption>[]) {
  const normalized = (methods ?? []).filter((method) =>
    typeof method.price === 'number' ? Number.isFinite(method.price) && method.price >= 0 :
      typeof method.price === 'string' && /^\d{1,16}(?:\.\d{1,4})?$/.test(method.price),
  ).map((method) => ({
    code: method.code ?? '',
    label: method.label ?? method.code ?? '',
    price: Number(method.price),
    currency: method.currency ?? '',
    promise: method.promise ?? 'Delivery promise pending',
    requiresAddress: method.requiresAddress ?? true,
    returnEligible: method.returnEligible ?? true,
  })).filter((method) => method.code && method.label);
  return normalized.filter((method) => /^[A-Z]{3}$/.test(method.currency));
}

/** Find the selected payment method among the returned options. */
export function paymentOption(code: string, options: readonly PaymentOption[]) {
  return options.find((option) => option.code === code);
}

/** Build a shopper-facing payment label without displaying full card details. */
export function maskedPaymentLabel(option: PaymentOption | undefined, cardLast4: string) {
  if (!option) return 'Choose a payment method';
  if (option.collectionMode === 'NONE') return option.label;
  return `${option.label} ending ${cardLast4 || 'pending'}`;
}
