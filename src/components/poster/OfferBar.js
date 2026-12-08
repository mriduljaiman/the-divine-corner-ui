// Running offer bar (marquee) of a poster store. Kept in its own small file because _app
// renders it on every page: it must not pull the rest of the poster store into the shared bundle.
import Link from 'next/link';
import { safeHref } from '../../utils/display';

/** A link that works for site paths, #anchors and https links. */
export function SmartLink({ href, className, children, onClick }) {
  const h = safeHref(href);
  if (!h) return <span className={className}>{children}</span>;
  if (h.startsWith('#') || /^https:/i.test(h)) {
    return <a href={h} className={className} onClick={onClick} {...(/^https:/i.test(h) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{children}</a>;
  }
  return <Link href={h} className={className} onClick={onClick}>{children}</Link>;
}

// ------------------------------------------------------------ running offer bar

export function OfferBar({ marquee }) {
  if (!marquee?.enabled) return null;
  const items = (marquee.items || []).map(s => String(s).trim()).filter(Boolean);
  if (items.length === 0) return null;
  const sep = marquee.separator ?? '✦';
  // enough copies so one half is always wider than the screen
  const half = [];
  const copies = Math.max(2, Math.ceil(12 / items.length));
  for (let c = 0; c < copies; c++) items.forEach((t, i) => half.push(`${c}-${i}-${t}`));
  const speed = Math.max(5, Math.min(120, Number(marquee.speed) || 25));
  const inner = (
    <div className="ob-track" style={{ animationDuration: `${speed * (copies / 2)}s` }}>
      {[0, 1].map(k => (
        <div className="ob-half" key={k} aria-hidden={k === 1}>
          {half.map(key => (
            <span key={key} className="ob-item">{key.split('-').slice(2).join('-')}<i>{sep}</i></span>
          ))}
        </div>
      ))}
    </div>
  );
  return (
    <div className="ob" style={{ background: marquee.bg || '#1f1a17', color: marquee.color || '#fff' }} role="marquee" aria-label={items.join(', ')}>
      {safeHref(marquee.link) ? <SmartLink href={marquee.link} className="ob-link">{inner}</SmartLink> : inner}
      <style jsx>{`
        .ob { overflow: hidden; height: 38px; display: flex; align-items: center; font-size: 0.86rem; font-weight: 600; letter-spacing: 0.06em; }
        .ob :global(.ob-link) { color: inherit; text-decoration: none; display: block; width: 100%; }
        .ob :global(.ob-track) { display: flex; flex-wrap: nowrap; width: max-content; animation: ob-move linear infinite; will-change: transform; }
        .ob:hover :global(.ob-track) { animation-play-state: paused; }
        .ob :global(.ob-half) { display: flex; flex-wrap: nowrap; flex-shrink: 0; }
        .ob :global(.ob-item) { white-space: nowrap; padding: 0 0 0 22px; display: inline-flex; align-items: center; gap: 22px; }
        .ob :global(.ob-item i) { font-style: normal; opacity: 0.6; }
        @keyframes ob-move { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @media (prefers-reduced-motion: reduce) { .ob :global(.ob-track) { animation: none; } }
      `}</style>
    </div>
  );
}
