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

/** Use in a phone input's onChange: keeps only digits and at most 10 of them. */
export function phoneInput(value) {
  return String(value ?? '').replace(/\D/g, '').slice(0, 10);
}

/** Props for every mobile number input so they all behave the same. */
export const PHONE_INPUT_PROPS = {
  type: 'tel', inputMode: 'numeric', maxLength: 10, pattern: '[6-9][0-9]{9}', autoComplete: 'tel',
  placeholder: '10-digit mobile number', title: 'Exactly 10 digits',
};

export function apiError(err, fallback = 'Something went wrong') {
  return err?.response?.data?.message || fallback;
}
