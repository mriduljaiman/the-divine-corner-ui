// Building blocks of the poster store. Everything here is driven by Admin → Customise Display.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiChevronDown, FiChevronLeft, FiChevronRight, FiGift } from 'react-icons/fi';
import ProductCard from '../ProductCard';
import { safeHref, offerCardList } from '../../utils/display';
import { cloudinaryWidth } from '../../utils/cloudinary';
import { categoryPath } from '../../utils/urls';

const FONTS = {
  serif: "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif",
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  rounded: "ui-rounded, 'SF Pro Rounded', 'Nunito', 'Segoe UI', system-ui, sans-serif",
  mono: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
};

/** CSS variables of the store theme; wrap a page in it. */
export function themeVars(theme = {}) {
  return {
    '--pz-accent': theme.accent || '#7a2e3a',
    '--pz-accent2': theme.accent2 || '#2f6f6a',
    '--pz-bg': theme.pageBg || '#fbf7f2',
    '--pz-text': theme.text || '#1f1a17',
    '--pz-head': FONTS[theme.headingFont] || FONTS.serif,
  };
}

/** A link that works for site paths, #anchors and https links. */
function SmartLink({ href, className, children, onClick }) {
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

// ------------------------------------------------------------ nav bar

/** Builds the menu: "All", the admin's own links, then sub categories (with their own children). */
export function navItems(display, categories) {
  const nav = display?.config?.nav || {};
  const ownerId = String(display?.categoryId || '');
  const owner = categories.find(c => String(c.id) === ownerId);
  const items = [];
  if (owner) items.push({ id: 'all', label: `All ${owner.name}`, href: categoryPath(owner) });
  for (const it of nav.items || []) {
    if (!it?.label) continue;
    items.push({
      id: it.id || it.label, label: it.label, href: it.href,
      children: (it.children || []).filter(ch => ch?.label).map(ch => ({ id: ch.id || ch.label, label: ch.label, href: ch.href })),
    });
  }
  if (nav.autoSubcategories !== false) {
    const kids = (pid) => categories.filter(c => String(c.parentId || '') === String(pid));
    for (const c of kids(ownerId)) {
      items.push({
        id: c.id, label: c.name, href: categoryPath(c),
        children: kids(c.id).map(g => ({ id: g.id, label: g.name, href: categoryPath(g) })),
      });
    }
  }
  return items;
}

export function PosterNav({ display, categories }) {
  const router = useRouter();
  const [open, setOpen] = useState(null);
  useEffect(() => { setOpen(null); }, [router.asPath]);
  if (!display?.config?.nav?.enabled) return null;
  const items = navItems(display, categories || []);
  if (items.length === 0) return null;
  const here = router.asPath.split('?')[0];
  const openItem = items.find(i => i.id === open);

  return (
    <nav className="pn" aria-label="Poster menu" onMouseLeave={() => setOpen(null)}>
      <div className="pn-row">
        {items.map(it => {
          const active = safeHref(it.href) === here || (it.children || []).some(ch => safeHref(ch.href) === here);
          const hasKids = it.children?.length > 0;
          return (
            <div key={it.id} className="pn-cell" onMouseEnter={() => hasKids && setOpen(it.id)}>
              {hasKids ? (
                <button type="button" className={`pn-link ${active ? 'on' : ''}`} aria-expanded={open === it.id}
                  onClick={() => setOpen(o => (o === it.id ? null : it.id))}>
                  {it.label} <FiChevronDown size={13} />
                </button>
              ) : (
                <SmartLink href={it.href} className={`pn-link ${active ? 'on' : ''}`}>{it.label}</SmartLink>
              )}
            </div>
          );
        })}
      </div>
      {openItem && (
        <div className="pn-drop">
          {safeHref(openItem.href) && <SmartLink href={openItem.href} className="pn-sub strong">All {openItem.label}</SmartLink>}
          {openItem.children.map(ch => (
            <SmartLink key={ch.id} href={ch.href} className={`pn-sub ${safeHref(ch.href) === here ? 'on' : ''}`}>{ch.label}</SmartLink>
          ))}
        </div>
      )}
      <style jsx>{`
        .pn { position: relative; background: #fff; border-bottom: 1px solid rgba(0, 0, 0, 0.07); z-index: 20; }
        .pn-row { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; padding: 8px 12px; max-width: 1280px; margin: 0 auto; }
        .pn-row::-webkit-scrollbar { display: none; }
        .pn-cell { flex-shrink: 0; }
        .pn :global(.pn-link) {
          display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; height: 34px; padding: 0 14px;
          border-radius: 999px; border: 1px solid rgba(0, 0, 0, 0.1); background: #fff; color: var(--pz-text, #222);
          font-size: 0.85rem; font-weight: 600; cursor: pointer; text-decoration: none; font-family: inherit;
        }
        .pn :global(.pn-link:hover) { border-color: var(--pz-accent); color: var(--pz-accent); }
        .pn :global(.pn-link.on) { background: var(--pz-accent); border-color: var(--pz-accent); color: #fff; }
        .pn-drop {
          display: flex; flex-wrap: wrap; gap: 6px; padding: 10px 12px 12px; max-width: 1280px; margin: 0 auto;
          border-top: 1px dashed rgba(0, 0, 0, 0.08); background: #fff;
        }
        .pn-drop :global(.pn-sub) {
          padding: 7px 12px; border-radius: 10px; background: var(--pz-bg, #f7f3ee); color: var(--pz-text, #222);
          font-size: 0.83rem; font-weight: 600; text-decoration: none;
        }
        .pn-drop :global(.pn-sub.strong) { background: color-mix(in srgb, var(--pz-accent) 12%, #fff); color: var(--pz-accent); }
        .pn-drop :global(.pn-sub.on) { background: var(--pz-accent); color: #fff; }
        @media (min-width: 900px) {
          .pn-row { justify-content: center; flex-wrap: wrap; overflow: visible; }
          .pn-drop { position: absolute; left: 0; right: 0; top: 100%; box-shadow: 0 12px 24px rgba(0, 0, 0, 0.08); justify-content: center; }
        }
      `}</style>
    </nav>
  );
}

// ------------------------------------------------------------ banner slider

export function BannerSlider({ banners }) {
  const slides = (banners?.slides || []).filter(s => s && (s.image || s.title));
  const ref = useRef(null);
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const every = Math.max(2, Number(banners?.autoplaySeconds) || 5) * 1000;

  const go = (i) => {
    const el = ref.current;
    if (!el || count === 0) return;
    const n = (i + count) % count;
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!banners?.enabled || count < 2 || paused) return undefined;
    const t = setInterval(() => go(idx + 1), every);
    return () => clearInterval(t);
  });

  if (!banners?.enabled || count === 0) return null;

  return (
    <div className="bs" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}>
      <div className="bs-track" ref={ref}
        onScroll={e => { const el = e.currentTarget; setIdx(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }}>
        {slides.map((s, i) => {
          const body = (
            <div className="bs-slide" style={{ background: s.bg || 'var(--pz-accent)', color: s.textColor || '#fff' }}>
              {s.image && (
                <picture>
                  {s.mobileImage && <source media="(max-width: 640px)" srcSet={cloudinaryWidth(s.mobileImage, 800)} />}
                  <img src={cloudinaryWidth(s.image, 1600)} alt={s.title || `Banner ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} />
                </picture>
              )}
              {(s.title || s.subtitle || s.buttonText) && (
                <div className={`bs-copy ${s.image ? 'over' : ''}`}>
                  {s.title && <h2>{s.title}</h2>}
                  {s.subtitle && <p>{s.subtitle}</p>}
                  {s.buttonText && <span className="bs-btn">{s.buttonText}</span>}
                </div>
              )}
              {!s.image && <div className="bs-art" aria-hidden="true"><i /><i /><i /></div>}
            </div>
          );
          return (
            <div key={s.id || i} className="bs-cell">
              {safeHref(s.link) ? <SmartLink href={s.link} className="bs-a">{body}</SmartLink> : body}
            </div>
          );
        })}
      </div>
      {count > 1 && (
        <>
          <button type="button" className="bs-arrow l" onClick={() => go(idx - 1)} aria-label="Previous banner"><FiChevronLeft /></button>
          <button type="button" className="bs-arrow r" onClick={() => go(idx + 1)} aria-label="Next banner"><FiChevronRight /></button>
          <div className="bs-dots">
            {slides.map((s, i) => (
              <button type="button" key={s.id || i} className={i === idx ? 'on' : ''} onClick={() => go(i)} aria-label={`Banner ${i + 1}`} />
            ))}
          </div>
        </>
      )}
      <style jsx>{`
        .bs { position: relative; max-width: 1280px; margin: 0 auto; }
        .bs-track { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
        .bs-track::-webkit-scrollbar { display: none; }
        .bs-cell { flex: 0 0 100%; scroll-snap-align: start; }
        .bs-cell :global(.bs-a) { display: block; color: inherit; text-decoration: none; }
        .bs-slide { position: relative; min-height: 220px; display: flex; align-items: center; overflow: hidden; }
        .bs-slide picture, .bs-slide img { display: block; width: 100%; }
        .bs-slide img { height: auto; max-height: 520px; object-fit: cover; }
        .bs-copy { position: relative; z-index: 2; padding: 28px 22px; max-width: 560px; }
        .bs-copy.over { position: absolute; left: 0; bottom: 0; padding: 22px; background: linear-gradient(to top, rgba(0,0,0,0.55), transparent); max-width: none; right: 0; color: #fff; }
        .bs-copy h2 { font-family: var(--pz-head); font-size: 1.7rem; line-height: 1.15; margin: 0 0 8px; color: inherit; font-weight: 700; }
        .bs-copy p { margin: 0 0 14px; opacity: 0.9; font-size: 0.95rem; max-width: 460px; }
        .bs-btn { display: inline-block; padding: 10px 20px; border-radius: 999px; background: rgba(255,255,255,0.95); color: #1f1a17; font-weight: 700; font-size: 0.9rem; }
        .bs-art { position: absolute; right: -10px; top: 0; bottom: 0; width: 46%; display: flex; align-items: center; justify-content: center; gap: 4%; }
        .bs-art i { display: block; width: 26%; aspect-ratio: 0.72; background: rgba(255,255,255,0.14); border: 6px solid rgba(255,255,255,0.35); box-shadow: 0 10px 24px rgba(0,0,0,0.18); }
        .bs-art i:nth-child(2) { width: 32%; transform: translateY(-8%); background: rgba(255,255,255,0.22); }
        .bs-arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 38px; height: 38px; border-radius: 50%; border: none;
          background: rgba(255,255,255,0.9); display: none; place-items: center; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.15); font-size: 1.1rem; }
        .bs-arrow.l { left: 12px; } .bs-arrow.r { right: 12px; }
        .bs-dots { position: absolute; bottom: 10px; left: 0; right: 0; display: flex; justify-content: center; gap: 6px; }
        .bs-dots button { width: 8px; height: 8px; border-radius: 999px; border: none; background: rgba(255,255,255,0.55); padding: 0; cursor: pointer; transition: width 0.2s; }
        .bs-dots button.on { width: 22px; background: #fff; }
        @media (min-width: 768px) {
          .bs-slide { min-height: 340px; }
          .bs-copy { padding: 48px 56px; }
          .bs-copy h2 { font-size: 2.6rem; }
          .bs-copy p { font-size: 1.05rem; }
          .bs-arrow { display: grid; }
        }
        @media (max-width: 640px) {
          .bs-art { opacity: 0.45; width: 60%; right: -30px; }
        }
      `}</style>
    </div>
  );
}

// ------------------------------------------------------------ small blocks

export function NoticeBar({ notice }) {
  if (!notice?.enabled || !notice.text) return null;
  return (
    <div className="nb" style={{ background: notice.bg || '#f3e6d6', color: notice.color || '#5a3b26' }}>
      {notice.text}
      <style jsx>{`.nb { text-align: center; padding: 10px 14px; font-size: 0.86rem; font-weight: 600; }`}</style>
    </div>
  );
}

export function OfferCards({ config, compact = false }) {
  const oc = config?.offerCards;
  if (!oc?.enabled || !config?.offers?.enabled) return null;
  const cards = offerCardList(config);
  if (cards.length === 0) return null;
  return (
    <div className={`oc ${compact ? 'compact' : ''}`} id="offers">
      {oc.heading && <h3>{oc.heading}</h3>}
      <div className="oc-grid">
        {cards.map((c, i) => (
          <div key={i} className="oc-card">
            <span className="oc-icon">{c.icon || <FiGift />}</span>
            <div>
              <b>{c.title}</b>
              {c.subtitle && <small>{c.subtitle}</small>}
            </div>
          </div>
        ))}
      </div>
      {oc.footnote && <p className="oc-foot">* {oc.footnote}</p>}
      <style jsx>{`
        .oc { margin: 0 0 16px; }
        .oc h3 { font-family: var(--pz-head); font-size: 1.05rem; margin: 0 0 10px; color: var(--pz-text, #222); }
        .oc-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; }
        .compact .oc-grid { grid-template-columns: 1fr; }
        .oc-card { display: flex; gap: 10px; align-items: center; background: color-mix(in srgb, var(--pz-accent, #7a2e3a) 6%, #fff);
          border: 1px dashed color-mix(in srgb, var(--pz-accent, #7a2e3a) 35%, transparent); border-radius: 12px; padding: 10px 12px; }
        .oc-icon { width: 34px; height: 34px; flex-shrink: 0; border-radius: 10px; display: grid; place-items: center; font-size: 1.1rem;
          background: #fff; color: var(--pz-accent, #7a2e3a); box-shadow: 0 2px 6px rgba(0,0,0,0.06); }
        .oc-card b { display: block; font-size: 0.9rem; color: var(--pz-accent, #7a2e3a); text-transform: uppercase; letter-spacing: 0.02em; }
        .oc-card small { display: block; font-size: 0.78rem; color: #5f5650; margin-top: 2px; }
        .oc-foot { font-size: 0.75rem; color: #7a6f68; margin: 8px 0 0; }
      `}</style>
    </div>
  );
}

export function TrustCards({ trust }) {
  const items = (trust?.items || []).filter(i => i?.title);
  if (!trust?.enabled || items.length === 0) return null;
  return (
    <section className="tc">
      {items.map((t, i) => (
        <div key={i} className="tc-item">
          <span className="tc-icon">{t.icon || '✔'}</span>
          <b>{t.title}</b>
          {t.text && <small>{t.text}</small>}
        </div>
      ))}
      <style jsx>{`
        .tc { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; padding: 18px 12px; max-width: 1280px; margin: 0 auto; }
        .tc-item { background: #fff; border-radius: 14px; padding: 16px; text-align: center; border: 1px solid rgba(0,0,0,0.06); }
        .tc-icon { font-size: 1.6rem; display: block; margin-bottom: 6px; }
        .tc-item b { display: block; font-size: 0.92rem; color: var(--pz-text, #222); }
        .tc-item small { display: block; color: #6b625c; font-size: 0.8rem; margin-top: 4px; }
      `}</style>
    </section>
  );
}

export function ProductNote({ note }) {
  if (!note?.enabled || !note.text) return null;
  return (
    <div className="pnote">
      {note.title && <h3>{note.title}</h3>}
      <p>{note.text}</p>
      <style jsx>{`
        .pnote { background: var(--pz-bg, #faf6f0); border-radius: 12px; padding: 12px 14px; margin: 0 0 16px; border-left: 4px solid var(--pz-accent2, #2f6f6a); }
        .pnote h3 { font-size: 0.9rem; margin: 0 0 6px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--pz-accent2, #2f6f6a); }
        .pnote p { white-space: pre-line; margin: 0; font-size: 0.88rem; line-height: 1.7; color: #4b423c; }
      `}</style>
    </div>
  );
}

// ------------------------------------------------------------ product rail (home sections)

export function SectionHeading({ section }) {
  if (section.headingImage) {
    return (
      <div className="sh-img">
        <img src={cloudinaryWidth(section.headingImage, 900)} alt={section.heading || ''} loading="lazy" />
        <style jsx>{`.sh-img { text-align: center; } .sh-img img { max-width: min(100%, 640px); height: auto; }`}</style>
      </div>
    );
  }
  if (!section.heading) return null;
  return (
    <div className="sh">
      <h2>{section.heading}</h2>
      {section.subheading && <p>{section.subheading}</p>}
      <style jsx>{`
        .sh { text-align: center; padding: 4px 12px 0; }
        .sh h2 { font-family: var(--pz-head); font-size: 1.6rem; margin: 0; color: var(--pz-accent, #7a2e3a); letter-spacing: 0.01em; }
        .sh h2::after { content: ''; display: block; width: 54px; height: 3px; border-radius: 3px; margin: 8px auto 0; background: var(--pz-accent2, #2f6f6a); }
        .sh p { margin: 8px 0 0; color: #6b625c; font-size: 0.9rem; }
        @media (min-width: 768px) { .sh h2 { font-size: 2rem; } }
      `}</style>
    </div>
  );
}

export function ProductRail({ section, products, viewAllHref }) {
  const ref = useRef(null);
  const scroll = (dir) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };
  if (!products || products.length === 0) return null;
  const grid = section.style === 'grid';
  return (
    <section className="pr">
      <SectionHeading section={section} />
      <div className="pr-wrap">
        {!grid && <button type="button" className="pr-arrow l" onClick={() => scroll(-1)} aria-label="Scroll left"><FiChevronLeft /></button>}
        <div className={grid ? 'meesho-grid' : 'pr-track'} ref={ref}>
          {products.map(p => (
            <div key={p.id} className={grid ? '' : 'pr-cell'}><ProductCard product={p} /></div>
          ))}
        </div>
        {!grid && <button type="button" className="pr-arrow r" onClick={() => scroll(1)} aria-label="Scroll right"><FiChevronRight /></button>}
      </div>
      {viewAllHref && (
        <div className="pr-more">
          <SmartLink href={viewAllHref} className="pr-btn">{section.viewAllText || 'View all'}</SmartLink>
        </div>
      )}
      <style jsx>{`
        .pr { padding: 22px 0 8px; max-width: 1280px; margin: 0 auto; }
        .pr-wrap { position: relative; margin-top: 14px; }
        .pr-track { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; padding: 2px 12px 10px; scrollbar-width: none; }
        .pr-track::-webkit-scrollbar { display: none; }
        .pr-cell { flex: 0 0 46%; scroll-snap-align: start; min-width: 0; }
        .pr-arrow { display: none; position: absolute; top: 40%; z-index: 3; width: 40px; height: 40px; border-radius: 50%; border: none;
          background: #fff; box-shadow: 0 4px 14px rgba(0,0,0,0.14); cursor: pointer; place-items: center; font-size: 1.1rem; }
        .pr-arrow.l { left: 4px; } .pr-arrow.r { right: 4px; }
        .pr-more { text-align: center; margin-top: 6px; }
        .pr-more :global(.pr-btn) { display: inline-block; padding: 11px 30px; border-radius: 999px; background: var(--pz-text, #1f1a17);
          color: #fff; font-weight: 700; font-size: 0.9rem; text-decoration: none; letter-spacing: 0.04em; }
        @media (min-width: 640px) { .pr-cell { flex-basis: 31%; } }
        @media (min-width: 1000px) { .pr-cell { flex-basis: 23.5%; } .pr-arrow { display: grid; } }
      `}</style>
    </section>
  );
}
