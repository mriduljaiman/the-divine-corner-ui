// Made-to-order products (poster prints): stock is not counted, a customer can order up to
// maxOrderQty pieces. Everything else sells from stock.

export const MADE_TO_ORDER_MAX = 30;

/** Can this product be bought right now? */
export const canBuy = (p) => !!p && (p.madeToOrder || Number(p.stockQuantity) > 0);

/** Most pieces one customer can put in the cart. */
export const maxQty = (p) => {
  if (!p) return 0;
  if (p.madeToOrder) return Number(p.maxOrderQty) || MADE_TO_ORDER_MAX;
  return Math.max(0, Number(p.stockQuantity) || 0);
};

/** Counter billing: shelf stock that limits a bill (made to order = no limit). */
export const counterStock = (p) => (p?.madeToOrder ? 99999 : Number(p?.stockQuantity || 0));
