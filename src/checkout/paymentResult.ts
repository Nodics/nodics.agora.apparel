export type PaymentResultState = 'SUCCESS' | 'FAILURE' | 'PENDING';

export interface PaymentResultViewModel {
  readonly state: PaymentResultState;
  readonly title: string;
  readonly message: string;
  readonly retryAvailable: boolean;
}

/** Adapt the payment outcome for the checkout result view. */
export function paymentResultViewModel(status?: string, errorMessage?: string, method?: string): PaymentResultViewModel {
  const normalized = String(status ?? '').toUpperCase();
  if (['FAILED', 'DECLINED', 'CANCELLED'].includes(normalized) || errorMessage) {
    return {
      state: 'FAILURE',
      title: 'Payment could not be completed',
      message: errorMessage ?? 'The payment provider declined or failed the authorization.',
      retryAvailable: true,
    };
  }
  if (normalized === 'COMPLETED' || normalized === 'PLACED') {
    if (method === 'CASH_ON_DELIVERY') {
      return {
        state: 'SUCCESS',
        title: 'Order placed',
        message: 'Payment is due on delivery.',
        retryAvailable: false,
      };
    }
    return {
      state: 'SUCCESS',
      title: 'Payment confirmed',
      message: 'Payment authorization completed and the order can continue.',
      retryAvailable: false,
    };
  }
  return {
    state: 'PENDING',
    title: 'Order status is being checked',
    message: 'Check your original order for the confirmed outcome before trying another payment.',
    retryAvailable: false,
  };
}

/** A lost placement reply can follow a successful charge. Keep the shopper on original-order readback. */
export function checkoutPlacementError(status?: number, code?: string, message?: string): PaymentResultViewModel {
  if (status === undefined || status >= 500 || status === 408 ||
      code === 'ERR_CHECKOUT_PAYMENT_UNCONFIRMED' || code === 'ERR_CHECKOUT_PAYMENT_CAPTURE_UNCONFIRMED' ||
      code === 'ERR_CHECKOUT_COMPENSATION_REQUIRED' || code === 'ERR_CHECKOUT_COMPENSATION_UNCONFIRMED') {
    return paymentResultViewModel();
  }
  return paymentResultViewModel('FAILED', message);
}
