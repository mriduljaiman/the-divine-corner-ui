// One-click setup of a poster store: sub categories, default sizes and prices, default wall
// template, matching paper (GSM) text everywhere, camera view ON. Everything stays editable later.
import { useState } from 'react';
import { FiX, FiZap } from 'react-icons/fi';
import axios from '../../../services/api';
import { apiError } from '../../../utils/format';

const SUGGESTED = [
  { name: 'Devotional Posters', icon: '🕉️', skuPrefix: 'PDV' },
  { name: 'Motivational Posters', icon: '💪', skuPrefix: 'PMT' },
  { name: 'Anime Posters', icon: '🎌', skuPrefix: 'PAN' },
  { name: 'Sports Posters', icon: '🏏', skuPrefix: 'PSP' },
];

const GSM_RE = /\b(\d{2,3})\s*GSM\b/i;

/** The paper weight the admin already typed somewhere (banner first), else 300. */
function currentGsm(cfg) {
  const texts = [
    ...(cfg.banners?.slides || []).map(s => `${s.title} ${s.subtitle}`),
    cfg.productNote?.text,
    ...(cfg.trust?.items || []).map(t => `${t.title} ${t.text}`),
  ];
  for (const t of texts) {
    const m = GSM_RE.exec(t || '');
    if (m) return m[1];
  }
  return '300';
}

const withGsm = (text, gsm) => String(text || '').replace(/\b\d{2,3}\s*GSM\b/gi, `${gsm} GSM`);

export default function QuickSetup({ cfg, category, categories, onApply, onClose }) {
  const existing = new Set(categories.map(c => c.name.trim().toLowerCase()));
  const [gsm, setGsm] = useState(currentGsm(cfg));
  const [subs, setSubs] = useState(SUGGESTED.map(s => ({ ...s, on: !existing.has(s.name.toLowerCase()) })));
  const [sizes, setSizes] = useState([
    { size: 'A4', price: 69, mrp: 149 },
    { size: 'A6', price: 45, mrp: '' },
  ]);
  const [template, setTemplate] = useState(cfg.templates?.some(t => t.key === 'hang-wall') ? 'hang-wall' : (cfg.templates?.[0]?.key || ''));
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState([]);

  const run = async () => {
    setBusy(true);
    const done = [];
    try {
      // 1. sub categories (skip names that already exist anywhere)
      // after the sub categories that are already there
      let order = 1 + Math.max(0, ...categories.filter(c => String(c.parentId || '') === String(category.id)).map(c => Number(c.sortOrder) || 0));
      for (const s of subs) {
        if (!s.on || !s.name.trim()) continue;
        if (existing.has(s.name.trim().toLowerCase())) { done.push(`${s.name}: pehle se hai`); continue; }
        await axios.post('/categories', {
          name: s.name.trim(), icon: s.icon, skuPrefix: s.skuPrefix,
          parentId: category.id, sortOrder: order++,
          description: `${s.name.trim()} — premium ${gsm} GSM matte prints with cash on delivery.`,
        });
        done.push(`${s.name}: ban gayi`);
        setLog([...done]);
      }
      // 2. settings (saved by the editor's normal Save)
      const g = String(gsm).replace(/\D/g, '') || '300';
      const next = {
        ...cfg,
        banners: { ...cfg.banners, slides: (cfg.banners?.slides || []).map(sl => ({ ...sl, title: withGsm(sl.title, g), subtitle: withGsm(sl.subtitle, g) })) },
        productNote: { ...cfg.productNote, text: withGsm(cfg.productNote?.text, g) },
        trust: { ...cfg.trust, items: (cfg.trust?.items || []).map(t => ({ ...t, title: withGsm(t.title, g), text: withGsm(t.text, g) })) },
        newProduct: { ...(cfg.newProduct || {}), sizePrices: sizes.filter(s => s.size && Number(s.price) > 0) },
        defaultTemplate: template,
        liveView: { ...(cfg.liveView || {}), enabled: true },
      };
      done.push(`Paper ${g} GSM — banner, print details aur trust cards me same`);
      done.push(`Naye poster: ${next.newProduct.sizePrices.map(s => `${s.size} ₹${s.price}`).join(', ')}`);
      done.push(`Default wall look: ${template || 'plain photo'}`);
      done.push('"View on your wall" camera button ON');
      setLog([...done]);
      await onApply(next);
    } catch (err) {
      done.push(`Ruk gaya: ${apiError(err)}`);
      setLog([...done]);
    } finally {
      setBusy(false);
    }
  };

  const upSize = (i, p) => setSizes(list => list.map((s, k) => (k === i ? { ...s, ...p } : s)));

  return (
    <div className="qs-back" role="presentation" onClick={busy ? undefined : onClose}>
      <div className="qs" role="dialog" aria-modal="true" aria-label="One-click setup" onClick={e => e.stopPropagation()}>
        <div className="qs-head">
          <h2><FiZap /> One-click setup — {category.name}</h2>
          <button type="button" className="adm-btn ghost" onClick={onClose} disabled={busy} aria-label="Close"><FiX /></button>
        </div>
        <p className="adm-hint">Ek baar me poora store tayaar. Baad me har cheez apne hisaab se badal sakte ho.</p>

        <h3>1. Sub categories</h3>
        <div className="qs-subs">
          {subs.map((s, i) => {
            const has = existing.has(s.name.trim().toLowerCase());
            return (
              <label key={i} className="qs-sub">
                <input type="checkbox" checked={s.on && !has} disabled={has}
                  onChange={e => setSubs(list => list.map((x, k) => (k === i ? { ...x, on: e.target.checked } : x)))} />
                <span>{s.icon}</span>
                <input className="adm-input" value={s.name} disabled={has} maxLength={60}
                  onChange={e => setSubs(list => list.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} />
                {has && <small>pehle se hai</small>}
              </label>
            );
          })}
        </div>
        <p className="adm-hint">Jis sub category me koi product nahi, wo website pe nahi dikhegi — product daalte hi apne aap aa jayegi.</p>

        <h3>2. Naye poster ke sizes &amp; price</h3>
        <div className="qs-sizes">
          {sizes.map((s, i) => (
            <div key={i} className="qs-size">
              <b>{s.size}</b>
              <label>Price ₹<input className="adm-input" type="number" min="1" value={s.price} onChange={e => upSize(i, { price: e.target.value })} /></label>
              <label>MRP ₹<input className="adm-input" type="number" min="0" value={s.mrp} placeholder="—" onChange={e => upSize(i, { mrp: e.target.value })} /></label>
            </div>
          ))}
        </div>

        <h3>3. Default wall look</h3>
        <select className="adm-input" value={template} onChange={e => setTemplate(e.target.value)}>
          <option value="">— Plain photo —</option>
          {(cfg.templates || []).map(t => <option key={t.key} value={t.key}>{t.name || t.key}</option>)}
        </select>

        <h3>4. Paper (GSM)</h3>
        <input className="adm-input" style={{ maxWidth: 140 }} value={gsm} onChange={e => setGsm(e.target.value.replace(/\D/g, '').slice(0, 3))} />
        <p className="adm-hint">Banner, print details aur trust cards — sab jagah yahi likha jayega.</p>

        {log.length > 0 && <ul className="qs-log">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>}

        <div className="qs-foot">
          <button type="button" className="adm-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="adm-btn primary" onClick={run} disabled={busy}><FiZap /> {busy ? 'Setting up…' : 'Setup karo & Save'}</button>
        </div>
      </div>
      <style jsx>{`
        .qs-back { position: fixed; inset: 0; z-index: 1300; background: rgba(15, 18, 30, 0.5); display: grid; place-items: center; padding: 16px; }
        .qs { width: min(620px, 100%); max-height: 92vh; overflow: auto; background: #fff; border-radius: 18px; padding: 20px 22px; box-shadow: 0 30px 70px rgba(0,0,0,0.3); }
        .qs-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
        .qs-head h2 { display: flex; align-items: center; gap: 8px; font-size: 1.2rem; margin: 0; }
        h3 { font-size: 0.95rem; margin: 18px 0 8px; }
        .qs-subs { display: grid; gap: 8px; }
        .qs-sub { display: grid; grid-template-columns: auto auto 1fr auto; gap: 10px; align-items: center; }
        .qs-sub small { color: #8a8fa3; }
        .qs-sizes { display: grid; gap: 8px; }
        .qs-size { display: grid; grid-template-columns: 40px 1fr 1fr; gap: 10px; align-items: center; }
        .qs-size label { display: flex; align-items: center; gap: 6px; font-size: 0.85rem; color: #5b6075; }
        .qs-log { margin: 16px 0 0; padding: 12px 12px 12px 30px; background: #f2fbf5; border-radius: 12px; color: #1f6b40; font-size: 0.88rem; }
        .qs-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
      `}</style>
    </div>
  );
}
