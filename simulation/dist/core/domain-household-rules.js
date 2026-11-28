export const UNIT_PRICES_CENTS = Object.freeze({ bread: 225, apple: 120 });
export const DELIVERY_MINUTES = 90;
export function activeDeliveryDelay(h) {
    return h?.deliveryDelay && h.pending?.id === h.deliveryDelay.orderId ? h.deliveryDelay : null;
}
