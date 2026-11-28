// Loyalty points maths — mirrors LoyaltyService on the backend so the POS can preview exactly.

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
