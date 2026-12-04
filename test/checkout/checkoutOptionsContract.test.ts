import { describe, expect, it } from 'vitest';

import { maskedPaymentLabel, normalizePaymentOptions, normalizeShippingOptions, paymentOption, shippingOption, shippingOptions, shippingPrice } from '../../src/checkout/checkoutOptions';

describe('checkout options contract', () => {
  it('defines customer-visible shipping and payment methods without raw card capture', () => {
    expect(shippingPrice('EXPRESS')).toBe(12);
    expect(normalizeShippingOptions([])).toEqual([]);
    expect(normalizeShippingOptions([{ code: 'UNKNOWN', label: 'Unknown' }])).toEqual([]);
    expect(shippingOptions.map((option) => option.code)).toEqual(['STANDARD', 'EXPRESS', 'STORE_PICKUP']);
    const methods = normalizePaymentOptions([
      { code: 'CARD', label: 'Card', collectionMode: 'OFFLINE_CARD_TEST' },
      { code: 'WALLET', label: 'Wallet', collectionMode: 'WALLET_TOKEN' },
      { code: 'CASH_ON_DELIVERY', label: 'Cash on Delivery', collectionMode: 'NONE' },
    ]);
    expect(methods.map((option) => option.code)).toEqual(['CARD', 'CASH_ON_DELIVERY']);
    expect(shippingOption('STORE_PICKUP').requiresAddress).toBe(false);
    expect(paymentOption('WALLET', methods)).toBeUndefined();
    expect(paymentOption('CARD', normalizePaymentOptions(undefined))).toBeUndefined();
    expect(maskedPaymentLabel(paymentOption('CARD', methods), '4242')).toBe('Card ending 4242');
    expect(maskedPaymentLabel(paymentOption('CASH_ON_DELIVERY', methods), '')).toBe('Cash on Delivery');
    expect(shippingOption('EXPRESS').currency).toBe('USD');
    expect(normalizeShippingOptions([{ code: 'SAME_DAY', label: 'Same Day', price: 20, currency: 'USD', promise: 'Today', requiresAddress: true, returnEligible: false }])[0]).toMatchObject({
      code: 'SAME_DAY',
      price: 20,
      returnEligible: false,
    });
  });
});
