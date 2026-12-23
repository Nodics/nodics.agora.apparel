import { paymentOption, type PaymentOption, type ShippingOption } from './checkoutOptions';

export type CheckoutValidationStep = 'customer' | 'shipping' | 'payment' | 'review';

export interface AgoraCheckoutFormSnapshot {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly line1: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
  readonly shippingMethod: string;
  readonly paymentMethod: string;
  readonly cardLast4: string;
}

export interface CheckoutValidationResult {
  readonly step: CheckoutValidationStep;
  readonly message: string;
  readonly retryable: boolean;
}

/**
 * Customer-visible checkout validation that mirrors the backend-owned
 * placement checkpoints without collecting raw payment data in Agora.
 */
export function validateCheckoutSnapshot(
  form: AgoraCheckoutFormSnapshot,
  shippingMethodOptions: readonly ShippingOption[],
  paymentMethodOptions: readonly PaymentOption[],
  requiresPhysicalDelivery = true,
): CheckoutValidationResult | undefined {
  const missingCustomer = [
    form.email ? undefined : 'email',
    form.firstName ? undefined : 'first name',
    form.lastName ? undefined : 'last name',
  ].filter(Boolean);
  if (missingCustomer.length) {
    return { step: 'customer', message: `Add customer ${missingCustomer.join(', ')} before checkout.`, retryable: true };
  }

  if (requiresPhysicalDelivery) {
    const selectedShipping = shippingMethodOptions.find(method => method.code === form.shippingMethod);
    if (!selectedShipping || selectedShipping.price !== 0) {
      return { step: 'shipping', message: 'Choose an available delivery method with no delivery charge.', retryable: true };
    }
    const missingShipping = selectedShipping.requiresAddress ? [
      form.line1 ? undefined : 'address line 1',
      form.city ? undefined : 'city',
      form.postalCode ? undefined : 'postal code',
      form.country ? undefined : 'country',
    ].filter(Boolean) : [];
    if (missingShipping.length) {
      return { step: 'shipping', message: `Add shipping ${missingShipping.join(', ')} before checkout.`, retryable: true };
    }
  }

  const selectedPayment = paymentOption(form.paymentMethod, paymentMethodOptions);
  if (!selectedPayment) {
    return { step: 'payment', message: 'Choose an available payment method.', retryable: true };
  }
  if (selectedPayment.collectionMode === 'OFFLINE_CARD_TEST' && !/^\d{4}$/.test(form.cardLast4)) {
    return { step: 'payment', message: 'Add a four digit payment token reference before checkout.', retryable: true };
  }

  return undefined;
}

/** Keeps the owner's decimal amount exact at review, confirmation and replay. */
export function formatQuotedAmount(value: string | undefined): string | undefined {
  if (value === undefined || !/^\d+(?:\.\d+)?$/.test(value)) return undefined;
  const [whole = '', fraction = ''] = value.split('.');
  const digits = fraction.replace(/0+$/, '').padEnd(2, '0');
  return `${whole.replace(/^0+(?=\d)/, '')}.${digits}`;
}

/** Return a test token only for offline card collection with four valid digits. */
export function paymentProviderToken(option: PaymentOption | undefined, cardLast4: string) {
  if (option?.collectionMode === 'OFFLINE_CARD_TEST' && /^\d{4}$/.test(cardLast4)) {
    return `tok_test_storefront_${cardLast4}`;
  }
  return undefined;
}
