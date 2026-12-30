export function fileSize(bytes) {
  const n = Number(bytes || 0);
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(n >= 100 * 1024 ** 2 ? 0 : 1)} MB`;
  return `${Math.max(n ? 1 : 0, Math.round(n / 1024))} KB`;
}

export const extOf = (name) => (/\.([a-z0-9]{1,5})$/i.exec(name || '')?.[1] || 'file').toUpperCase();

export function timeLeft(bytes, perSecond) {
  if (!perSecond || bytes <= 0) return '';
  const s = bytes / perSecond;
  if (s < 60) return ', less than a minute left';
  if (s > 3600 * 5) return '';
  return `, about ${Math.ceil(s / 60)} min left`;
}

/** Starts a download the browser handles itself (the server sends it as an attachment, so the page stays). */
export function openFileUrl(url) {
  const a = document.createElement('a');
  a.href = url;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
