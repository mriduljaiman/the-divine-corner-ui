// Shared formatting helpers (money is always Indian Rupees, dates are shop-local).

const inrFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
const inrFmt2 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

export function inr(value, { decimals = false } = {}) {
  const n = Number(value || 0);
  return `₹${(decimals ? inrFmt2 : inrFmt).format(n)}`;
}

/** 1.2L / 3.4K style for chart axes and KPI tiles. */
export function inrShort(value) {
  const n = Number(value || 0);
  if (Math.abs(n) >= 1e7) return `₹${(n / 1e7).toFixed(1)}Cr`;
  if (Math.abs(n) >= 1e5) return `₹${(n / 1e5).toFixed(1)}L`;
  if (Math.abs(n) >= 1e3) return `₹${(n / 1e3).toFixed(1)}K`;
  return `₹${Math.round(n)}`;
}

export function fmtDate(value, withTime = false) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', withTime
    ? { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { day: '2-digit', month: 'short', year: 'numeric' });
}

export function todayIso() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

export function initials(name) {
  return (name || '?').trim().split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase() || '?';
}

/** Shop rule: a mobile number is exactly 10 digits (no +91, no 0, no spaces). Returns '' when invalid. */
export function normalizePhone(raw) {
  const d = String(raw ?? '').trim();
  return /^[6-9]\d{9}$/.test(d) ? d : '';
}

/**
 * Use in a phone input's onChange: keeps only digits and at most 10 of them.
 * Pasted numbers like "+91 89765 87654", "091-8976587654" or "08976587654" become "8976587654".
 */
export function phoneInput(value) {
  let d = String(value ?? '').replace(/\D/g, '');
  if (d.length >= 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length >= 13 && d.startsWith('091')) d = d.slice(3);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
}

/** Phone's contact list picker (Android Chrome over HTTPS). Not available on iPhone or desktop. */
export const canPickContact = () =>
  typeof navigator !== 'undefined' && 'contacts' in navigator && typeof navigator.contacts?.select === 'function';

/** Opens the phone's contacts and returns { name, phone } (phone cleaned to 10 digits), or null if cancelled. */
export async function pickContact() {
  const [c] = await navigator.contacts.select(['name', 'tel'], { multiple: false });
  if (!c) return null;
  const tels = (c.tel || []).map(phoneInput);
  return { name: (c.name || [])[0]?.trim() || '', phone: tels.find(t => /^[6-9]\d{9}$/.test(t)) || tels[0] || '' };
}

/** Props for every mobile number input so they all behave the same. */
export const PHONE_INPUT_PROPS = {
  // no maxLength: it would cut a pasted "+91 89765 87654" before phoneInput() can clean it
  type: 'tel', inputMode: 'numeric', pattern: '[6-9][0-9]{9}', autoComplete: 'tel',
  placeholder: '10-digit mobile number', title: 'Exactly 10 digits',
};

export function apiError(err, fallback = 'Something went wrong') {
  return err?.response?.data?.message || fallback;
}
