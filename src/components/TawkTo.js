// Tawk.to chat, loaded only when someone taps the chat button. The widget script is heavy
// (several hundred KB plus iframes); loading it on every page slowed every first visit.
const SRC = 'https://embed.tawk.to/6a11484a3deb151c33b6cc9a/1jp9o4p7a';

let loading = null;

function load() {
  if (loading) return loading;
  loading = new Promise((resolve) => {
    const api = (globalThis.Tawk_API = globalThis.Tawk_API || {});
    globalThis.Tawk_LoadStart = new Date();
    api.onLoad = () => resolve(api);
    // keep the floating bubble hidden: the header button is the way in
    api.onChatMinimized = () => api.hideWidget?.();
    const s = document.createElement('script');
    s.async = true;
    s.src = SRC;
    s.setAttribute('crossorigin', '*');
    s.onerror = () => { loading = null; resolve(null); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Warm up the connection when a finger/mouse gets near the button. */
export function warmChat() {
  if (loading || document.querySelector('link[data-tawk-warm]')) return;
  const l = document.createElement('link');
  l.rel = 'preconnect';
  l.href = 'https://embed.tawk.to';
  l.dataset.tawkWarm = '1';
  document.head.appendChild(l);
}

export async function openChat() {
  const api = await load();
  if (!api) return;
  api.showWidget?.();
  api.maximize?.();
}
