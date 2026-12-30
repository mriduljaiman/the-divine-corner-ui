import { uploadService } from '../services/uploadService';

// Sends a file exactly as it is, in small parts. Every part carries its SHA-256, so the server only keeps
// parts that arrived unchanged. A lost connection repeats one part; picking the same file again later
// continues from the parts the server already has.
const PARALLEL = 4;
const MAX_TRIES = 8;
const STALL_MS = 20000;

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
  const onAbort = () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); };
  const t = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
  signal?.addEventListener('abort', onAbort, { once: true });
});

async function waitUntilOnline(signal) {
  while (navigator.onLine === false) await sleep(1000, signal);
}

async function sha256(buffer) {
  if (!globalThis.crypto?.subtle) return null; // only missing on plain http
  const hash = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

/** Same file on the same device gives the same key (the server also compares the size). */
export function fileKey(file) {
  const s = `${file.name}|${file.lastModified}|${file.size}`;
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 2654435761);
    b = Math.imul(b ^ s.charCodeAt(i), 1597334677);
  }
  return `${(a >>> 0).toString(16)}-${(b >>> 0).toString(16)}-${file.size.toString(36)}`;
}

/** Small preview for lists. The file itself is not changed. Returns null when the browser can't read it. */
export async function makeThumb(file) {
  if (!/^image\//.test(file.type) || file.type === 'image/svg+xml' || file.size > 60 * 1024 * 1024) return null;
  try {
    const bmp = await createImageBitmap(file, { resizeWidth: 260, resizeQuality: 'medium' });
    const h = Math.min(bmp.height, 390);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, bmp.width, h);
    ctx.drawImage(bmp, 0, 0);
    bmp.close?.();
    const url = canvas.toDataURL('image/jpeg', 0.72);
    return url.length < 80000 ? url : null;
  } catch {
    return null;
  }
}

const isFinal = (err) => {
  const s = err.response?.status;
  return s === 401 || s === 403 || s === 404 || s === 413;
};

/**
 * One try. When a phone switches networks the old request can hang without any error, so it is given up
 * as soon as the browser goes offline or nothing has moved for STALL_MS.
 */
async function putWithWatchdog(id, index, blob, hash, signal, onBytes) {
  const attempt = new AbortController();
  const giveUp = () => attempt.abort();
  let timer = setTimeout(giveUp, STALL_MS);
  signal.addEventListener('abort', giveUp, { once: true });
  window.addEventListener('offline', giveUp);
  try {
    await uploadService.putChunk(id, index, blob, hash, {
      signal: attempt.signal,
      onUploadProgress: e => {
        clearTimeout(timer);
        timer = setTimeout(giveUp, STALL_MS);
        onBytes(Math.min(e.loaded, blob.size));
      },
    });
  } catch (err) {
    if (attempt.signal.aborted && !signal.aborted) throw new Error('Internet connection lost');
    throw err;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', giveUp);
    window.removeEventListener('offline', giveUp);
  }
}

async function sendChunk(id, index, blob, signal, onBytes) {
  let buffer;
  try {
    buffer = await blob.arrayBuffer();
  } catch {
    throw new Error('This file could not be read. Please pick it again.');
  }
  const hash = await sha256(buffer);
  for (let attempt = 1; ; attempt++) {
    await waitUntilOnline(signal);
    try {
      await putWithWatchdog(id, index, blob, hash, signal, onBytes);
      onBytes(blob.size);
      return;
    } catch (err) {
      if (signal.aborted || isFinal(err) || attempt >= MAX_TRIES) throw err;
      onBytes(0);
      await sleep(Math.min(1000 * 2 ** (attempt - 1), 15000), signal);
    }
  }
}

/** Resolves with the server's file id. onProgress(bytesSent). */
export async function uploadFile(file, { thumb, signal: outer, onStart, onProgress }) {
  // a failed part stops the other parts too
  const inner = new AbortController();
  const stop = () => inner.abort();
  if (outer.aborted) stop();
  outer.addEventListener('abort', stop, { once: true });
  const { signal } = inner;

  try {
    let { data } = await uploadService.startFile({ name: file.name, size: file.size, clientKey: fileKey(file) }, signal);
    onStart?.(data.id);
    for (let round = 0; !data.complete; round++) {
      if (round === 3) throw new Error('The upload could not be finished. Please try again.');
      const { id, chunkSize, totalChunks } = data;
      const have = new Set(data.received);
      const todo = [];
      const sent = new Map(); // chunk -> bytes on the server or on the way
      for (let i = 0; i < totalChunks; i++) {
        if (have.has(i)) sent.set(i, Math.min(chunkSize, file.size - i * chunkSize));
        else todo.push(i);
      }
      const report = () => { let n = 0; sent.forEach(v => { n += v; }); onProgress(n); };
      report();
      const worker = async () => {
        while (todo.length) {
          const i = todo.shift();
          await sendChunk(id, i, file.slice(i * chunkSize, (i + 1) * chunkSize), signal, n => { sent.set(i, n); report(); });
        }
      };
      await Promise.all(Array.from({ length: PARALLEL }, worker));
      ({ data } = await uploadService.completeFile(id, thumb, signal));
    }
    onProgress(file.size);
    return data.id;
  } catch (err) {
    stop();
    throw err;
  } finally {
    outer.removeEventListener('abort', stop);
  }
}
