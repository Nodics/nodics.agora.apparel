import { describe, expect, it } from 'vitest';

import { checkoutPlacementError, paymentResultViewModel } from './paymentResult';

describe('paymentResultViewModel', () => {
  it('confirms the Order without claiming payment for cash on delivery', () => {
    expect(paymentResultViewModel('COMPLETED', undefined, 'CASH_ON_DELIVERY')).toMatchObject({
      state: 'SUCCESS', title: 'Order placed', message: 'Payment is due on delivery.', retryAvailable: false,
    });
    expect(paymentResultViewModel('PENDING', undefined, 'CASH_ON_DELIVERY').state).toBe('PENDING');
  });

  it('separates success pending and failure outcomes for customer retry/resume UX', () => {
    expect(paymentResultViewModel('PLACED')).toMatchObject({ state: 'SUCCESS', retryAvailable: false });
    expect(paymentResultViewModel('PAYMENT_PENDING')).toMatchObject({ state: 'PENDING', retryAvailable: false });
    expect(paymentResultViewModel('FAILED', 'Card declined')).toMatchObject({
      state: 'FAILURE',
      message: 'Card declined',
      retryAvailable: true,
    });
  });
});

it('offers original-order readback for a lost reply or uncertain capture', () => {
  expect(checkoutPlacementError().retryAvailable).toBe(false);
  expect(checkoutPlacementError(504).state).toBe('PENDING');
  expect(checkoutPlacementError(409, 'ERR_CHECKOUT_PAYMENT_CAPTURE_UNCONFIRMED').state).toBe('PENDING');
  for (const code of ['ERR_CHECKOUT_COMPENSATION_REQUIRED', 'ERR_CHECKOUT_COMPENSATION_UNCONFIRMED']) {
    expect(checkoutPlacementError(409, code)).toMatchObject({ state: 'PENDING', retryAvailable: false });
  }
  for (const status of [undefined, 'NOT_COMPLETED', 'COMPENSATION_REQUIRED', 'UNRECOGNIZED']) {
    expect(paymentResultViewModel(status)).toMatchObject({ state: 'PENDING', retryAvailable: false });
  }
  expect(paymentResultViewModel('COMPLETED').state).toBe('SUCCESS');
  expect(checkoutPlacementError(402, 'ERR_CHECKOUT_PAYMENT_DECLINED', 'Card declined')).toMatchObject({
    state: 'FAILURE', message: 'Card declined', retryAvailable: true,
  });
});
