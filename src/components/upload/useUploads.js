import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadFile, makeThumb, fileKey } from '../../utils/chunkUploader';
import { uploadService } from '../../services/uploadService';
import { apiError } from '../../utils/format';

export const MAX_FILES = 30;

/**
 * The list of picked files. They upload one after another, starting as soon as they are picked,
 * so most of the waiting is over by the time the customer has filled in the details.
 * item: { key, name, size, type, thumb, status: queued|uploading|done|error, loaded, speed, id, error }
 */
export default function useUploads() {
  const [items, setItems] = useState([]);
  const list = useRef([]);        // same items, readable outside React's render cycle
  const files = useRef(new Map());
  const aborts = useRef(new Map());
  const running = useRef(false);
  const mounted = useRef(true);

  const publish = () => { if (mounted.current) setItems([...list.current]); };
  const patch = (key, change) => {
    list.current = list.current.map(i => (i.key === key ? { ...i, ...change } : i));
    publish();
  };

  useEffect(() => {
    mounted.current = true;
    const controllers = aborts.current;
    return () => { mounted.current = false; controllers.forEach(c => c.abort()); };
  }, []);

  const busy = items.some(i => i.status === 'queued' || i.status === 'uploading');

  // keep the phone awake and warn before closing the tab while something is being sent
  useEffect(() => {
    if (!busy) return undefined;
    let lock;
    let over = false;
    const getLock = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        lock = await navigator.wakeLock?.request('screen');
        if (over) lock?.release();
      } catch { /* low battery or not supported */ }
    };
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    getLock();
    document.addEventListener('visibilitychange', getLock);
    window.addEventListener('beforeunload', warn);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', getLock);
      window.removeEventListener('beforeunload', warn);
      lock?.release().catch(() => {});
    };
  }, [busy]);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    let next;
    while (mounted.current && (next = list.current.find(i => i.status === 'queued'))) {
      const { key } = next;
      const file = files.current.get(key);
      const controller = new AbortController();
      aborts.current.set(key, controller);
      patch(key, { status: 'uploading', error: null });
      try {
        const thumb = await makeThumb(file);
        if (thumb) patch(key, { thumb });
        let last = 0;
        let mark = null;            // speed is measured from what this visit sends, not from resumed parts
        const id = await uploadFile(file, {
          thumb, signal: controller.signal,
          onStart: fileId => patch(key, { id: fileId }),
          onProgress: loaded => {
            const now = Date.now();
            if (!mark) mark = { t: now, loaded };
            if (now - last < 200 && loaded < file.size) return;
            last = now;
            const secs = (now - mark.t) / 1000;
            patch(key, { loaded, speed: secs > 1 ? Math.max(0, loaded - mark.loaded) / secs : 0 });
          },
        });
        patch(key, { status: 'done', id, loaded: file.size });
      } catch (err) {
        if (!controller.signal.aborted) {
          patch(key, { status: 'error', error: err.response ? apiError(err, 'Upload failed') : (err.isAxiosError ? 'Internet connection lost' : err.message) });
        }
      } finally {
        aborts.current.delete(key);
      }
    }
    running.current = false;
  }, []);

  /** Returns messages about files that were not added. */
  const add = useCallback((picked) => {
    const problems = [];
    for (const file of Array.from(picked)) {
      const key = fileKey(file);
      if (list.current.some(i => i.key === key)) continue;
      if (file.size === 0) { problems.push(`"${file.name}" is empty`); continue; }
      if (list.current.length >= MAX_FILES) { problems.push(`Up to ${MAX_FILES} files at a time`); break; }
      files.current.set(key, file);
      list.current = [...list.current, { key, name: file.name, size: file.size, status: 'queued', loaded: 0, speed: 0 }];
    }
    publish();
    run();
    return problems;
  }, [run]);

  const retry = useCallback((key) => { patch(key, { status: 'queued', error: null }); run(); }, [run]);

  const remove = useCallback((key) => {
    const item = list.current.find(i => i.key === key);
    aborts.current.get(key)?.abort();
    files.current.delete(key);
    list.current = list.current.filter(i => i.key !== key);
    publish();
    if (item?.id) uploadService.removeFile(item.id).catch(() => {}); // the server also cleans up unsent files
  }, []);

  const clear = useCallback(() => { list.current = []; files.current.clear(); publish(); }, []);

  return { items, busy, add, retry, remove, clear };
}
