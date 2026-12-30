// Counter-billing helpers shared by the POS page, the /p/[code] page and bill pages.
import { inr, fmtDate } from './format';
import { redeemLine } from './loyalty';
import { counterStock } from './stock';

const DRAFT_KEY = 'dc_pos_draft_v1';

/**
 * A scan can be our QR link (https://site/p/DC12345678), a bare barcode, or a SKU.
 * Returns the code to look up.
 */
export function extractCode(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  const m = text.match(/\/p\/([^/?#\s]+)/i);
  if (m) return decodeURIComponent(m[1]);
  return text;
}

export function productToLine(p) {
  const listed = Number(p.discountPrice || p.price);
  return {
    productId: p.id,
    name: p.name,
    sku: p.sku,
    barcode: p.barcode,
    image: p.images?.[0] || null,
    mrp: listed,
    cost: p.purchasingPrice != null ? Number(p.purchasingPrice) : null,
    stock: counterStock(p),
    unitPrice: listed,
    qty: 1,
  };
}

/** Add one unit of a product (merging with an existing line). Pure function. */
export function addToLines(lines, product) {
  const idx = lines.findIndex(l => l.productId === product.id);
  if (idx === -1) return [productToLine(product), ...lines];
  const next = lines.slice();
  const line = next[idx];
  next[idx] = { ...line, qty: line.qty + 1, stock: product.stockQuantity != null ? counterStock(product) : line.stock };
  // move the touched line to the top so the cashier sees it
  next.unshift(next.splice(idx, 1)[0]);
  return next;
}

export function billTotals(lines) {
  let total = 0, mrpTotal = 0, qty = 0, cost = 0, costKnown = true;
  for (const l of lines) {
    total += Number(l.unitPrice || 0) * l.qty;
    mrpTotal += Number(l.mrp || 0) * l.qty;
    qty += l.qty;
    if (l.cost == null) costKnown = false; else cost += l.cost * l.qty;
  }
  total = Math.round(total * 100) / 100;
  return { total, mrpTotal, qty, savings: Math.max(0, mrpTotal - total), profit: costKnown ? total - cost : null };
}

/**
 * How a saved bill is shown to the customer: each item at its full price (MRP, or the price typed
 * if that was higher), then the whole bargain as one "Discount" line — not spread into item rates.
 * The bill stores the bargain spread over the items (for profit), so it is added back here.
 */
export function billView(bill) {
  const r2 = (n) => Math.round(n * 100) / 100;
  const items = (bill.items || []).map(i => {
    const charged = Number(i.subtotal || 0) + Number(i.pointsDiscount || 0);   // before points
    const full = Number(i.mrp || 0) * i.quantity;
    const amount = r2(Math.max(full, charged));
    return { ...i, rate: r2(amount / i.quantity), amount };
  });
  const gross = r2(items.reduce((t, i) => t + i.amount, 0));
  const pointsOff = Number(bill.loyaltyRedeemedValue || 0);
  const discount = Math.max(0, r2(gross - Number(bill.total || 0) - pointsOff));
  return { items, gross, discount, pointsOff };
}

// ------------------------------------------------------------------ draft persistence

export function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (d && Array.isArray(d.lines)) return d;
  } catch { /* ignore */ }
  return { lines: [], customer: {} };
}

export function saveDraft(draft) {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* storage full / private mode */ }
}

export function clearDraft() {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
}

/** Used by /p/[code] when the admin scans with the phone camera. */
export function addProductToDraft(product) {
  const d = loadDraft();
  d.lines = addToLines(d.lines, product);
  saveDraft(d);
  return d;
}

// ------------------------------------------------------------------ feedback

let audioCtx;
export function beep(ok = true) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.value = ok ? 1250 : 220;
    g.gain.value = 0.08;
    o.connect(g); g.connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + (ok ? 0.09 : 0.25));
    if (navigator.vibrate) navigator.vibrate(ok ? 40 : [60, 40, 60]);
  } catch { /* audio not available */ }
}

// ------------------------------------------------------------------ sharing

export function whatsappText(bill, siteUrl, rules) {
  // Short message: totals and points only; the items are on the bill link.
  const view = billView(bill);
  const pointsLines = [
    bill.loyaltyGiftPoints > 0 ? `🎁 Free gift: ${bill.loyaltyGifts} (${bill.loyaltyGiftPoints} The Divine Corner Points)` : null,
    bill.loyaltyPointsEarned > 0 ? `⭐ +${bill.loyaltyPointsEarned} The Divine Corner Points earned` : null,
  ].filter(Boolean);
  const lines = [
    '*The Divine Corner* 🙏',
    `Bill: ${bill.billNumber}`,
    `Date: ${fmtDate(bill.billDate, true)}`,
    bill.customerName ? `Customer: ${bill.customerName}` : null,
    '',
    view.discount > 0 ? `Total: ${inr(view.gross)}` : null,
    view.discount > 0 ? `Discount: − ${inr(view.discount)}` : null,
    bill.loyaltyPointsRedeemed > 0 ? `The Divine Corner Points:- ${inr(bill.loyaltyRedeemedValue, { decimals: true })}` : null,
    `*Total: ${inr(bill.total)}*`,
    `Paid: ${inr(bill.amountPaid)}`,
    Number(bill.advanceUsed) > 0 ? `(${inr(bill.advanceUsed)} from your advance)` : null,
    Number(bill.oldDuePaid) > 0 ? `Old due paid: ${inr(bill.oldDuePaid)}` : null,
    Number(bill.advanceAdded) > 0 ? `Kept as advance: ${inr(bill.advanceAdded)}` : null,
    Number(bill.amountDue) > 0 ? `*Due: ${inr(bill.amountDue)}*` : null,
    ...(pointsLines.length ? ['', ...pointsLines] : []),
    ...(rules?.enabled ? ['', redeemLine(rules)] : []),
    ...(siteUrl && bill.id ? ['', `🧾 View / download your bill: ${siteUrl}/bill/${bill.id}`] : []),
    '',
    'Thank you for shopping with us! 🙏',
  ];
  return lines.filter(l => l !== null).join('\n');
}

export function dueReminderText(name, amount, siteUrl) {
  return [
    `Namaste${name ? ' ' + name : ''} 🙏`,
    `This is a gentle reminder from *The Divine Corner* that ${inr(amount)} is pending on your account.`,
    'Please clear it at your convenience. Thank you!',
    siteUrl ? siteUrl : null,
  ].filter(Boolean).join('\n');
}

export function whatsappUrl(phone, text) {
  return `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;
}
