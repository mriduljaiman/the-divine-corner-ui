// Offer popup from Admin → Customise Display → Popup.
// Each settings document decides on which pages it shows, after how many seconds and how often.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FiX } from 'react-icons/fi';
import { loadDisplays, displayFor, safeHref, hashOf, tierLabel, tierNeed } from '../../utils/display';
import { cloudinaryWidth } from '../../utils/cloudinary';
import { categoryPath } from '../../utils/urls';
import { themeVars } from './PosterBlocks';

const seenKey = (d, popup) => `dc_popup_${d.categoryId}_${hashOf(popup)}`;

function alreadySeen(key, frequency) {
  try {
    if (frequency === 'always') return false;
    if (frequency === 'once') return !!localStorage.getItem(key);
    if (frequency === 'day') {
      const at = Number(localStorage.getItem(key) || 0);
      return Date.now() - at < 24 * 3600 * 1000;
    }
    return !!sessionStorage.getItem(key);
  } catch {
    return false;
  }
}

function markSeen(key, frequency) {
  try {
    if (frequency === 'once' || frequency === 'day') localStorage.setItem(key, String(Date.now()));
    else if (frequency !== 'always') sessionStorage.setItem(key, '1');
  } catch { /* private mode */ }
}

/**
 * page: 'home' | 'search' | 'cart' | 'category' | 'product'
 * categoryId: the category of the page or product (for 'category' and 'product')
 */
export default function PromoPopup({ page, categoryId }) {
  const [shown, setShown] = useState(null); // { display, popup, key }

  useEffect(() => {
    let timer;
    let cancelled = false;
    setShown(null);
    loadDisplays().then(displays => {
      if (cancelled || !displays) return;
      let pick = null;
      if (page === 'category' || page === 'product') {
        const d = displayFor(displays, categoryId);
        if (d && d.config?.popup?.enabled && (d.config.popup.pages || []).includes(page)) pick = d;
      } else {
        pick = displays.find(d => d.config?.popup?.enabled && (d.config.popup.pages || []).includes(page)) || null;
      }
      if (!pick) return;
      const popup = pick.config.popup;
      const key = seenKey(pick, popup);
      if (alreadySeen(key, popup.frequency || 'session')) return;
      const delay = Math.max(0, Math.min(600, Number(popup.delaySeconds) || 0)) * 1000;
      timer = setTimeout(() => {
        if (cancelled) return;
        markSeen(key, popup.frequency || 'session');
        setShown({ display: pick, popup, key });
      }, delay);
    });
    return () => { cancelled = true; clearTimeout(timer); };
  }, [page, categoryId]);

  useEffect(() => {
    if (!shown) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setShown(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shown]);

  if (!shown) return null;
  const { display, popup } = shown;
  const cfg = display.config;
  const tiers = (cfg.offers?.enabled ? cfg.offers.tiers || [] : []).filter(t => t.enabled !== false && t.buy > 0 && t.get > 0);
  const word = cfg.offers?.itemWord || 'items';
  const link = safeHref(popup.buttonLink) || categoryPath({ name: display.categoryName });
  const close = () => setShown(null);

  return (
    <div className="pp-back" onClick={close} role="presentation">
      <div className="pp" role="dialog" aria-modal="true" aria-label={popup.title || 'Offer'} onClick={e => e.stopPropagation()}
        style={themeVars(cfg.theme)}>
        <button type="button" className="pp-x" onClick={close} aria-label="Close"><FiX /></button>
        {popup.image && <img className="pp-img" src={cloudinaryWidth(popup.image, 700)} alt="" />}
        <div className="pp-body">
          {popup.title && <h2>{popup.title}</h2>}
          {popup.text && <p>{popup.text}</p>}
          {popup.showTiers !== false && tiers.length > 0 && (
            <div className="pp-tiers">
              {tiers.map((t, i) => (
                <div key={i} className="pp-tier">
                  <b>{tierLabel(t)}</b>
                  <small>Add {tierNeed(t)} {word}</small>
                </div>
              ))}
            </div>
          )}
          {popup.buttonText && (
            link.startsWith('/') ? <Link href={link} className="pp-btn" onClick={close}>{popup.buttonText}</Link>
              : <a href={link} className="pp-btn" onClick={close}>{popup.buttonText}</a>
          )}
        </div>
      </div>
      <style jsx>{`
        .pp-back { position: fixed; inset: 0; z-index: 1200; background: rgba(20, 14, 10, 0.55); display: grid; place-items: center; padding: 16px;
          animation: pp-fade 0.2s ease-out; }
        .pp { position: relative; width: min(420px, 100%); max-height: 90vh; overflow: auto; background: var(--pz-bg, #fbf7f2); border-radius: 20px;
          box-shadow: 0 30px 60px rgba(0, 0, 0, 0.3); animation: pp-up 0.25s ease-out; color: var(--pz-text, #1f1a17); }
        .pp-x { position: absolute; top: 10px; right: 10px; width: 34px; height: 34px; border-radius: 50%; border: none; background: rgba(255,255,255,0.92);
          display: grid; place-items: center; cursor: pointer; font-size: 1.1rem; z-index: 2; box-shadow: 0 2px 8px rgba(0,0,0,0.12); }
        .pp-img { display: block; width: 100%; max-height: 220px; object-fit: cover; }
        .pp-body { padding: 22px 20px 20px; text-align: center; }
        .pp-body h2 { font-family: var(--pz-head); font-size: 1.6rem; margin: 0 0 6px; color: var(--pz-accent, #7a2e3a); }
        .pp-body p { margin: 0 0 14px; color: #5f5650; font-size: 0.92rem; }
        .pp-tiers { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 16px; }
        .pp-tier { background: #fff; border-radius: 12px; padding: 10px 8px; border: 1px dashed color-mix(in srgb, var(--pz-accent, #7a2e3a) 40%, transparent); }
        .pp-tier b { display: block; font-size: 0.82rem; color: var(--pz-accent, #7a2e3a); text-transform: uppercase; }
        .pp-tier small { color: #7a6f68; font-size: 0.74rem; }
        .pp-body :global(.pp-btn) { display: inline-block; padding: 12px 28px; border-radius: 999px; background: var(--pz-accent, #7a2e3a); color: #fff;
          font-weight: 700; text-decoration: none; }
        @keyframes pp-fade { from { opacity: 0; } }
        @keyframes pp-up { from { transform: translateY(20px); opacity: 0; } }
      `}</style>
    </div>
  );
}
