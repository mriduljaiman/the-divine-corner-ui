// Product form parts: sizes with their own prices, and the wall template (poster look).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { productService } from '../../services/productService';
import PosterScene from '../poster/PosterScene';
import { layoutInfo } from '../../utils/display';

const PRESETS = [
  { title: 'Poster / paper', sizes: ['A2', 'A3', 'A4', 'A5', 'A6', '12x18', '8x12'] },
  { title: 'Clothing', sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] },
  { title: 'Numbers', sizes: ['0', '1', '2', '3', '4', '5', '6', '7'] },
];

const box = { background: 'var(--white)', padding: 'var(--spacing-xl)', borderRadius: 'var(--radius-lg)', marginBottom: 'var(--spacing-lg)', boxShadow: 'var(--shadow-sm)' };

function Chip({ on, children, onClick }) {
  return (
    <button type="button" onClick={onClick} style={{
      padding: '6px 14px', borderRadius: 'var(--radius)', cursor: 'pointer', fontWeight: 500, fontSize: '0.875rem',
      border: `1.5px solid ${on ? 'var(--primary)' : 'var(--gray-300)'}`,
      background: on ? 'var(--primary)' : '#fff', color: on ? '#fff' : 'var(--gray-700)',
    }}>{children}</button>
  );
}

/**
 * sizes: string[]; sizePrices: [{ size, price, mrp }]
 * onChange({ sizes, sizePrices })
 */
export function SizeEditor({ sizes, sizePrices, onChange, basePrice }) {
  const [custom, setCustom] = useState('');
  const [ownPrices, setOwnPrices] = useState((sizePrices || []).length > 0);
  useEffect(() => { if ((sizePrices || []).length > 0) setOwnPrices(true); }, [sizePrices]);

  const toggle = (size) => {
    const on = sizes.includes(size);
    const next = on ? sizes.filter(s => s !== size) : [...sizes, size];
    onChange({ sizes: next, sizePrices: (sizePrices || []).filter(sp => next.includes(sp.size)) });
  };
  const addCustom = () => {
    const s = custom.trim().replace(/[,:]/g, ' ').slice(0, 20);
    if (!s || sizes.includes(s)) return;
    onChange({ sizes: [...sizes, s], sizePrices });
    setCustom('');
  };
  const priceOf = (size) => (sizePrices || []).find(sp => sp.size === size) || { size, price: '', mrp: '' };
  const setPrice = (size, field, value) => {
    const list = sizes.map(s => (s === size ? { ...priceOf(s), [field]: value } : priceOf(s)));
    const filled = (v) => v !== '' && v != null;
    onChange({ sizes, sizePrices: list.filter(sp => filled(sp.price) || filled(sp.mrp)) });
  };
  const customSizes = sizes.filter(s => !PRESETS.some(p => p.sizes.includes(s)));

  return (
    <div className="form-section" style={box}>
      <h3 style={{ marginBottom: '0.5rem', color: 'var(--gray-800)' }}>Size Options</h3>
      <p style={{ fontSize: '0.85rem', color: 'var(--gray-500)', marginBottom: '1rem' }}>
        Select available sizes — only selected sizes will show to customers. Poster ke liye A4 / A5 / A6 chuno.
      </p>
      {PRESETS.map(group => (
        <div key={group.title} style={{ marginBottom: 10 }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--gray-500)', marginBottom: 6 }}>{group.title}</div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {group.sizes.map(s => <Chip key={s} on={sizes.includes(s)} onClick={() => toggle(s)}>{s}</Chip>)}
          </div>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 }}>
        {customSizes.map(s => <Chip key={s} on onClick={() => toggle(s)}>{s} ✕</Chip>)}
        <input value={custom} onChange={e => setCustom(e.target.value)} placeholder="Other size e.g. 16x24"
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustom(); } }}
          style={{ maxWidth: 200, height: 36 }} />
        <button type="button" className="btn btn-ghost btn-sm" onClick={addCustom}>+ Add size</button>
      </div>

      {sizes.length > 0 && (
        <div style={{ marginTop: 16, borderTop: '1px dashed var(--gray-200)', paddingTop: 14 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
            <input type="checkbox" checked={ownPrices} style={{ width: 18, height: 18 }}
              onChange={e => { setOwnPrices(e.target.checked); if (!e.target.checked) onChange({ sizes, sizePrices: [] }); }} />
            Har size ka alag price (e.g. A4 ₹69, A5 ₹45)
          </label>
          {ownPrices && (
            <table style={{ width: '100%', marginTop: 10, borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ textAlign: 'left', color: 'var(--gray-500)', fontSize: '0.78rem' }}>
                  <th style={{ padding: 6 }}>Size</th><th style={{ padding: 6 }}>Selling price (₹)</th><th style={{ padding: 6 }}>MRP (₹, optional)</th>
                </tr>
              </thead>
              <tbody>
                {sizes.map(s => {
                  const sp = priceOf(s);
                  return (
                    <tr key={s}>
                      <td style={{ padding: 6, fontWeight: 700 }}>{s}</td>
                      <td style={{ padding: 6 }}>
                        <input type="number" min="0" step="0.01" value={sp.price ?? ''} placeholder={basePrice ? `Default ₹${basePrice}` : '0'}
                          onChange={e => setPrice(s, 'price', e.target.value)} />
                      </td>
                      <td style={{ padding: 6 }}>
                        <input type="number" min="0" step="0.01" value={sp.mrp ?? ''} placeholder="e.g. 149"
                          onChange={e => setPrice(s, 'mrp', e.target.value)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {ownPrices && <p style={{ fontSize: '0.78rem', color: 'var(--gray-500)', marginTop: 6 }}>Khali chhoda size normal price (upar wala) pe bikega.</p>}
        </div>
      )}
    </div>
  );
}

/** sizePrices from the form → request body (numbers, empty rows dropped). */
export const sizePricesForApi = (list) => (list || [])
  .filter(sp => sp.size && sp.price !== '' && sp.price != null && Number(sp.price) > 0)
  .map(sp => ({ size: sp.size, price: Number(sp.price), mrp: sp.mrp !== '' && sp.mrp != null && Number(sp.mrp) > 0 ? Number(sp.mrp) : null }));

/**
 * Wall template of the product, from the category's Customise Display.
 * value: template key ('' = plain photo); frames: number | ''
 */
export function TemplatePicker({ categoryId, images, value, frames, onChange, useDefault = false, onDefaults }) {
  const [display, setDisplay] = useState(undefined); // undefined = loading, null = none

  useEffect(() => {
    if (!categoryId) { setDisplay(null); return; }
    setDisplay(undefined);
    productService.getCategoryDisplay(categoryId)
      .then(r => {
        const d = r.data?.config ? r.data : null;
        setDisplay(d);
        // new product: start with the category's default template
        const def = d?.config?.defaultTemplate;
        if (useDefault && def && !value && (d.config.templates || []).some(t => t.key === def)) onChange({ template: def, frames: '' });
        // new product: the category's default sizes and prices (Customise Display → Wall templates)
        const np = d?.config?.newProduct;
        if (useDefault && onDefaults && Array.isArray(np?.sizePrices) && np.sizePrices.length > 0) onDefaults(np);
      })
      .catch(() => setDisplay(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId]);

  const templates = (display?.config?.templates || []).filter(t => t.enabled !== false);
  const chosen = templates.find(t => t.key === value);
  const multi = chosen && layoutInfo(chosen.layout).multi;

  return (
    <div className="form-section" style={box}>
      <h3 style={{ marginBottom: '0.25rem', color: 'var(--gray-800)' }}>Wall look (poster template)</h3>
      <p style={{ fontSize: '0.85rem', color: 'var(--gray-500)', marginBottom: '1rem' }}>
        Customer ko poster deewar pe kaisa dikhega. &quot;Plain photo&quot; chuna to photo seedhi dikhegi.
      </p>
      {!categoryId ? <p style={{ color: 'var(--gray-500)' }}>Pehle category chuno.</p>
        : display === undefined ? <p style={{ color: 'var(--gray-500)' }}>Loading templates…</p>
          : display === null ? (
            <p style={{ color: 'var(--gray-500)', fontSize: '0.88rem' }}>
              Is category me Customise Display set nahi hai. <Link href="/admin/display">Customise Display</Link> me jaake templates banao.
            </p>
          ) : (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 10 }}>
                <button type="button" onClick={() => onChange({ template: '', frames: '' })} style={cardStyle(!value)}>
                  <div style={{ aspectRatio: '0.75', background: '#f5f5f5', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
                    {images?.[0] ? <img src={images[0]} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : 'Photo'}
                  </div>
                  <span style={labelStyle}>Plain photo</span>
                </button>
                {templates.map(t => (
                  <button type="button" key={t.key} onClick={() => onChange({ template: t.key, frames: '' })} style={cardStyle(value === t.key)}>
                    <PosterScene look={{ ...t, frames: value === t.key && frames ? Number(frames) : t.frames }} images={images || []} ratio={0.75} quality="thumb" />
                    <span style={labelStyle}>{t.name || t.key}</span>
                  </button>
                ))}
              </div>
              {value && !chosen && <p style={{ color: 'var(--danger)', marginTop: 8, fontSize: '0.85rem' }}>Template &quot;{value}&quot; ab nahi hai — doosra chuno.</p>}
              {multi && (
                <div className="form-group" style={{ marginTop: 14, maxWidth: 260 }}>
                  <label>Kitne frames / posters deewar pe? (1–12)</label>
                  <input type="number" min="1" max="12" value={frames} placeholder={`Template default: ${chosen.frames || 1}`}
                    onChange={e => onChange({ template: value, frames: e.target.value })} />
                  <small style={{ color: 'var(--gray-500)' }}>Har frame me product ki agli photo aayegi (photos kam hon to repeat).</small>
                </div>
              )}
            </>
          )}
    </div>
  );
}

const cardStyle = (on) => ({
  padding: 0, cursor: 'pointer', borderRadius: 12, overflow: 'hidden', background: '#fff', textAlign: 'center',
  border: `2px solid ${on ? 'var(--primary)' : 'var(--gray-200)'}`, boxShadow: on ? '0 0 0 3px rgba(99,102,241,0.2)' : 'none',
});
const labelStyle = { display: 'block', padding: '6px 4px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--gray-700)' };
