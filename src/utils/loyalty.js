// Loyalty points maths — mirrors LoyaltyService on the backend so the POS can preview exactly.
import { adminService } from '../services/adminService';
import { inr } from './format';

// Settings and the gift list rarely change: fetch once and reuse across admin pages for a minute,
// so POS / bill pages don't wait on them every time they open.
const TTL = 60 * 1000;
const memo = {};
function cached(key, load, force) {
  const hit = memo[key];
  if (!force && hit && Date.now() - hit.at < TTL) return hit.promise;
  const promise = load().then(r => r.data).catch(err => { delete memo[key]; throw err; });
  memo[key] = { at: Date.now(), promise };
  return promise;
}
export const getLoyaltyRules = (force) => cached('rules', () => adminService.loyaltySettings(), force);
export const getActiveGifts = (force) => cached('gifts', () => adminService.loyaltyGifts(true), force);
export const forgetLoyaltyCache = () => { delete memo.rules; delete memo.gifts; };

/** The line every customer message carries: when points can be used. */
export function redeemLine(rules) {
  const min = Number(rules?.redeemMinBill || 0);
  return min > 0
    ? `Aapki next shopping ${inr(min)} se upar hone par ye points bill me se minus (redeem) ho jayenge.`
    : 'Aapki next shopping pe ye points bill me se minus (redeem) ho jayenge.';
}

/** WhatsApp message with the customer's TDC points after a bill (sent once per bill). */
export function loyaltyMessageText(bill, account, rules, siteUrl) {
  const name = bill.customerName || account?.customerName;
  return [
    `Namaste${name ? ' ' + name : ''} 🙏`,
    `*The Divine Corner* — ${rules?.programName || 'TDC Loyalty Points'}`,
    '',
    bill.loyaltyPointsEarned > 0 ? `Bill ${bill.billNumber} pe aapko *+${fmtPoints(bill.loyaltyPointsEarned)} points* mile.` : `Bill: ${bill.billNumber}`,
    `Aapke paas ab *${fmtPoints(account?.balance)} TDC points* hain (${inr(account?.balanceValue || 0)} ke barabar).`,
    redeemLine(rules),
    'Chahein to points se free gift bhi le sakte hain.',
    '',
    'Thank you! 🙏',
    siteUrl || null,
  ].filter(l => l !== null).join('\n');
}

/** Points a purchase of `amount` earns: floor(amount × earn% × points-per-₹). */
export function pointsFor(amount, s) {
  if (!s?.enabled || !(amount > 0)) return 0;
  return Math.floor((amount * Number(s.earnPercent) * Number(s.pointsPerRupee)) / 100 + 1e-9);
}

/** Rupee value of `points`, rounded down to the paisa. */
export function pointsValue(points, s) {
  if (!s || !(points > 0)) return 0;
  return Math.floor((points / Number(s.pointsPerRupee)) * 100 + 1e-9) / 100;
}

/** Most points that fit in a bill of `amount`. */
export function pointsCovering(amount, s) {
  if (!s || !(amount > 0)) return 0;
  return Math.floor(amount * Number(s.pointsPerRupee) + 1e-9);
}

export const fmtPoints = (n) => Number(n || 0).toLocaleString('en-IN');

export const TX_LABEL = {
  EARN: 'Earned',
  REDEEM: 'Used on bill',
  EARN_REVERSED: 'Bill voided (earned taken back)',
  REDEEM_REFUNDED: 'Bill voided (used points returned)',
  ADJUST: 'Manual adjustment',
  GIFT: 'Free gift',
};
