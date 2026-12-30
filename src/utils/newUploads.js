// Count of customer uploads nobody has opened yet, for the admin menu badge.
import { useEffect, useState } from 'react';
import { uploadService } from '../services/uploadService';

const EVENT = 'dc:uploads';
let last = { at: 0, count: 0 };

/** The uploads page already knows the number after each change, so the badge doesn't ask again. */
export function publishNewUploads(count) {
  last = { at: Date.now(), count };
  window.dispatchEvent(new Event(EVENT));
}

export function useNewUploads(ready, path) {
  const [count, setCount] = useState(last.count);
  useEffect(() => {
    const read = () => setCount(last.count);
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  useEffect(() => {
    if (!ready || Date.now() - last.at < 60000) return;
    last.at = Date.now();
    uploadService.summary().then(r => publishNewUploads(r.data.counts.NEW)).catch(() => {});
  }, [ready, path]);
  return count;
}
