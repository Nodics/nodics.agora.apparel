import { describe, expect, it } from 'vitest';

import { normalizePaymentOptions, type ShippingOption, type PaymentOption } from './checkoutOptions';
import { formatQuotedAmount, paymentProviderToken, validateCheckoutSnapshot } from './checkoutValidation';

const shippingOptions: readonly ShippingOption[] = Object.freeze([
  { code: 'STANDARD', label: 'Standard', price: 0, currency: 'USD', promise: '3-5 business days', requiresAddress: true, returnEligible: true },
  { code: 'EXPRESS', label: 'Express', price: 12, currency: 'USD', promise: '1-2 business days', requiresAddress: true, returnEligible: true },
  { code: 'STORE_PICKUP', label: 'Store Pickup', price: 0, currency: 'USD', promise: 'Ready when fulfilled', requiresAddress: false, returnEligible: true },
]);

const card = { code: 'CARD', label: 'Card', collectionMode: 'OFFLINE_CARD_TEST' } as const;
const cash = { code: 'CASH_ON_DELIVERY', label: 'Cash on Delivery', collectionMode: 'NONE' } as const;
const methods: readonly PaymentOption[] = [card, cash];

const validSnapshot = {
  email: 'customer@example.com',
  firstName: 'Storefront',
  lastName: 'Customer',
  line1: '549 Oak St',
  city: 'Crystal Lake',
  postalCode: '60014',
  country: 'US',
  shippingMethod: 'STANDARD',
  paymentMethod: 'CARD',
  cardLast4: '4242',
} as const;

describe('validateCheckoutSnapshot', () => {
  it('routes missing customer, shipping and payment inputs to the correct step', () => {
    expect(validateCheckoutSnapshot({ ...validSnapshot, email: '' }, shippingOptions, methods)).toMatchObject({
      step: 'customer',
      retryable: true,
    });
    expect(validateCheckoutSnapshot({ ...validSnapshot, line1: '', city: '' }, shippingOptions, methods)).toMatchObject({
      step: 'shipping',
      message: 'Add shipping address line 1, city before checkout.',
    });
    expect(validateCheckoutSnapshot({ ...validSnapshot, cardLast4: '42' }, shippingOptions, methods)).toMatchObject({
      step: 'payment',
      message: 'Add a four digit payment token reference before checkout.',
    });
  });

  it('keeps payment token derivation provider-token only', () => {
    expect(validateCheckoutSnapshot(validSnapshot, shippingOptions, methods)).toBeUndefined();
    expect(validateCheckoutSnapshot({ ...validSnapshot, shippingMethod: 'EXPRESS' }, shippingOptions, methods)?.step).toBe('shipping');
    expect(validateCheckoutSnapshot(validSnapshot, [], methods)?.step).toBe('shipping');
    expect(paymentProviderToken(card, '4242')).toBe('tok_test_storefront_4242');
    expect(paymentProviderToken(card, 'not a test token')).toBeUndefined();
    expect(paymentProviderToken(cash, '')).toBeUndefined();
  });

  it('accepts a digital-only cart without a shipping method or address when the owner confirms it', () => {
    const digital = { ...validSnapshot, shippingMethod: '', line1: '', city: '', postalCode: '', country: '' };
    expect(validateCheckoutSnapshot(digital, [], [card], false)).toBeUndefined();
    expect(validateCheckoutSnapshot(digital, [], [card], true)?.step).toBe('shipping');
    expect(validateCheckoutSnapshot(digital, [], [], false)?.step).toBe('payment');
  });

  it('admits only backend-declared methods supported by this checkout', () => {
    expect(normalizePaymentOptions([card, cash, { code: 'WALLET', label: 'Wallet', collectionMode: 'UNKNOWN' }])).toEqual(methods);
    expect(normalizePaymentOptions([card, card])).toEqual([]);
    expect(normalizePaymentOptions([{ ...card, collectionMode: 'LIVE_CARD' }])).toEqual([]);
    expect(validateCheckoutSnapshot(validSnapshot, shippingOptions, [])).toMatchObject({ step: 'payment' });
    expect(validateCheckoutSnapshot({ ...validSnapshot, paymentMethod: 'WALLET' }, shippingOptions, methods))
      .toMatchObject({ step: 'payment' });
  });
});

describe('formatQuotedAmount', () => {
  it('shows the exact owner amount without cent rounding or floating-point conversion', () => {
    expect(formatQuotedAmount('125.9895')).toBe('125.9895');
    expect(formatQuotedAmount('5.99950')).toBe('5.9995');
    expect(formatQuotedAmount('9007199254740993.12345')).toBe('9007199254740993.12345');
    expect(formatQuotedAmount('5.2500')).toBe('5.25');
    expect(formatQuotedAmount('000')).toBe('0.00');
    expect(formatQuotedAmount('0.001')).toBe('0.001');
    expect(formatQuotedAmount('')).toBeUndefined();
    expect(formatQuotedAmount(undefined)).toBeUndefined();
  });
});
