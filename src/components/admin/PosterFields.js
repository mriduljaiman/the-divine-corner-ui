// Product form parts: sizes with their own prices, and the wall template (poster look).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { productService } from '../../services/productService';
import PosterScene from '../poster/PosterScene';
import { layoutInfo } from '../../utils/display';
import { cloudinaryService } from '../../services/cloudinaryService';
import { compressImage } from '../../utils/compressImage';
import { showToast } from '../../utils/toast';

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

/** Is stock counted for products under this Customise Display? (same rule as the server) */
export function stockRule(display) {
  if (!display?.config) return null;
  const st = display.config.stock || {};
  const poster = /poster/i.test(display.categoryName || '');
  const track = typeof st.track === 'boolean' ? st.track : !poster;
  return track ? null : { maxPerOrder: Math.max(1, Math.min(1000, Number(st.maxPerOrder) || 30)) };
}

/**
 * Wall template of the product, from the category's Customise Display.
 * Single mode (edit form): value = template key ('' = plain photo), frames = number | ''; onChange({ template, frames }).
 * Multi mode (new form): selection = [{ template, frames }], onSelection(list) — one product is made per template.
 * frameImages / onFrameImages: own photos for frame 2, 3 … of multi-frame templates.
 * onStock(rule | null): the category's stock rule (null = stock counted, else { maxPerOrder }).
 */
/** One picked look, with what the product form needs to make its product. */
const lookEntry = (t) => ({
  template: t.key, frames: '', name: t.name || t.key,
  tplFrames: Number(t.frames) || 1, multi: !!layoutInfo(t.layout).multi,
});

export function TemplatePicker({
  categoryId, images, value, frames, onChange, useDefault = false, onDefaults,
  multiple = false, selection = [], onSelection, frameImages = [], onFrameImages, onStock,
  existing = false, // edit form: the first look stays on this product, the others become new products
}) {
  const [display, setDisplay] = useState(undefined); // undefined = loading, null = none

  useEffect(() => {
    if (!categoryId) { setDisplay(null); onStock?.(null); return; }
    setDisplay(undefined);
    productService.getCategoryDisplay(categoryId)
      .then(r => {
        const d = r.data?.config ? r.data : null;
        setDisplay(d);
        onStock?.(stockRule(d));
        // looks loaded with the product carry only the key: add name / frame info from the template
        const all = (d?.config?.templates || []);
        if (multiple && selection.some(x => !x.name && all.some(t => t.key === x.template))) {
          onSelection?.(selection.map(x => {
            const t = all.find(tt => tt.key === x.template);
            return t && !x.name ? { ...lookEntry(t), frames: x.frames } : x;
          }));
        }
        // new product: start with the category's default template
        const def = d?.config?.defaultTemplate;
        const hasDef = def && (d.config.templates || []).some(t => t.key === def && t.enabled !== false);
        if (useDefault && hasDef) {
          if (multiple && !selection.length) onSelection?.([lookEntry(d.config.templates.find(t => t.key === def))]);
          if (!multiple && !value) onChange({ template: def, frames: '' });
        }
        // new product: the category's default sizes and prices (Customise Display → Wall templates)
        const np = d?.config?.newProduct;
        if (useDefault && onDefaults && Array.isArray(np?.sizePrices) && np.sizePrices.length > 0) onDefaults(np);
      })
      .catch(() => { setDisplay(null); onStock?.(null); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId]);

  const templates = (display?.config?.templates || []).filter(t => t.enabled !== false);
  const picked = multiple ? selection : (value ? [{ template: value, frames }] : []);
  const isOn = (key) => picked.some(x => x.template === key);
  const framesOf = (key) => picked.find(x => x.template === key)?.frames ?? '';
  const tplOf = (key) => templates.find(t => t.key === key);
  const effFrames = (x) => {
    const t = tplOf(x.template);
    if (!t || !layoutInfo(t.layout).multi) return 1;
    return Math.max(1, Math.min(12, Number(x.frames) || Number(t.frames) || 1));
  };
  const slots = Math.max(0, ...picked.map(effFrames)) - 1;   // frame 2..n photos
  const art = frameImages.filter(Boolean).length && images?.[0] ? [images[0], ...frameImages.filter(Boolean)] : (images || []);

  const pick = (key) => {
    if (!multiple) { onChange({ template: key, frames: '' }); return; }
    if (!key) { onSelection([]); return; }
    onSelection(isOn(key) ? selection.filter(x => x.template !== key) : [...selection, lookEntry(tplOf(key))]);
  };
  const setFrames = (key, n) => {
    if (!multiple) { onChange({ template: value, frames: n }); return; }
    onSelection(selection.map(x => (x.template === key ? { ...x, frames: n } : x)));
  };
  const missing = picked.filter(x => !tplOf(x.template));
  const multiPicked = picked.filter(x => tplOf(x.template) && layoutInfo(tplOf(x.template).layout).multi);

  // kept without gaps: frame 2 first, then 3 … (removing one moves the later ones up)
  const setFrameImage = (i, url) => {
    const next = frameImages.filter(Boolean);
    next[Math.min(i, next.length)] = url;
    onFrameImages?.(next);
  };
  const removeFrameImage = (i) => onFrameImages?.(frameImages.filter(Boolean).filter((_, k) => k !== i));

  return (
    <div className="form-section" style={box}>
      <h3 style={{ marginBottom: '0.25rem', color: 'var(--gray-800)' }}>Wall look (poster template)</h3>
      <p style={{ fontSize: '0.85rem', color: 'var(--gray-500)', marginBottom: '1rem' }}>
        Customer ko poster deewar pe kaisa dikhega. &quot;Plain photo&quot; chuna to photo seedhi dikhegi.
        {multiple && !existing && <><br /><b>Ek se zyada look chuno</b> to har look ka alag product banega (alag SKU), aur product page pe sab ek saath &quot;Look&quot; me dikhenge.</>}
        {multiple && existing && <><br /><b>Ek se zyada look chuno</b> to pehla look isi product pe rahega, baaki har look ka naya product banega (same photos, alag SKU) — photo dobara upload nahi karni.</>}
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
                <button type="button" onClick={() => pick('')} style={cardStyle(picked.length === 0)}>
                  <div style={{ aspectRatio: '0.75', background: '#f5f5f5', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
                    {images?.[0] ? <img src={images[0]} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : 'Photo'}
                  </div>
                  <span style={labelStyle}>Plain photo</span>
                </button>
                {templates.map(t => {
                  const on = isOn(t.key);
                  const n = on && framesOf(t.key) ? Number(framesOf(t.key)) : t.frames;
                  return (
                    <button type="button" key={t.key} onClick={() => pick(t.key)} style={{ ...cardStyle(on), position: 'relative' }}>
                      <PosterScene look={{ ...t, frames: n, ...(art !== images ? { artMode: 'cycle' } : {}) }} images={art} ratio={0.75} quality="thumb" />
                      {multiple && (
                        <span style={{
                          position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 6, display: 'grid', placeItems: 'center',
                          background: on ? 'var(--primary)' : 'rgba(255,255,255,0.9)', color: '#fff', border: '1.5px solid var(--primary)', fontSize: 14, fontWeight: 800,
                        }}>{on ? '✓' : ''}</span>
                      )}
                      <span style={labelStyle}>{t.name || t.key}</span>
                    </button>
                  );
                })}
              </div>
              {missing.map(x => (
                <p key={x.template} style={{ color: 'var(--danger)', marginTop: 8, fontSize: '0.85rem' }}>Template &quot;{x.template}&quot; ab nahi hai — doosra chuno.</p>
              ))}
              {multiple && picked.length > 1 && (
                <p style={{ marginTop: 10, fontSize: '0.85rem', color: 'var(--primary)', fontWeight: 600 }}>
                  {existing
                    ? <>Ye product: {tplOf(picked[0].template)?.name || picked[0].template} · {picked.length - 1} naye products banenge: {picked.slice(1).map(x => tplOf(x.template)?.name || x.template).join(' · ')}</>
                    : <>{picked.length} products banenge: {picked.map(x => tplOf(x.template)?.name || x.template).join(' · ')}</>}
                </p>
              )}
              {multiPicked.map(x => {
                const t = tplOf(x.template);
                return (
                  <div key={x.template} className="form-group" style={{ marginTop: 14, maxWidth: 320 }}>
                    <label>{multiple ? `${t.name || t.key}: ` : ''}Kitne frames / posters deewar pe? (1–12)</label>
                    <input type="number" min="1" max="12" value={x.frames ?? ''} placeholder={`Template default: ${t.frames || 1}`}
                      onChange={e => setFrames(x.template, e.target.value)} />
                  </div>
                );
              })}
              {slots > 0 && onFrameImages && (
                <FramePhotos count={slots} first={images?.[0]} list={frameImages} onSet={setFrameImage} onRemove={removeFrameImage} />
              )}
            </>
          )}
    </div>
  );
}

/** Upload slots: frame 1 = main photo, frame 2..n = own photo each (empty = repeats the product photos). */
function FramePhotos({ count, first, list, onSet, onRemove }) {
  const [busy, setBusy] = useState(-1);
  const upload = async (i, file) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) { showToast.error('JPEG, PNG or WebP photo chuno'); return; }
    setBusy(i);
    try {
      const small = await compressImage(file);
      const res = await cloudinaryService.uploadImage(small);
      onSet(i, res.url);
    } catch (err) {
      showToast.error(err?.response?.data?.message || err?.message || 'Upload nahi hua');
    } finally {
      setBusy(-1);
    }
  };
  return (
    <div style={{ marginTop: 18, borderTop: '1px dashed var(--gray-200)', paddingTop: 14 }}>
      <label style={{ fontWeight: 700, display: 'block', marginBottom: 4 }}>Har frame ki photo (optional)</label>
      <p style={{ fontSize: '0.8rem', color: 'var(--gray-500)', margin: '0 0 10px' }}>
        Frame 1 me product ki pehli photo aati hai. Frame 2, 3… ki photo yahan daalo — khali chhoda to product photos repeat hongi.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 10 }}>
        <div style={slotStyle}>
          {first ? <img src={first} alt="" style={slotImg} /> : <span style={{ color: 'var(--gray-400)', fontSize: 12 }}>Main photo</span>}
          <span style={slotLabel}>Frame 1</span>
        </div>
        {Array.from({ length: count }, (_, i) => {
          const url = list.filter(Boolean)[i];
          const next = i === list.filter(Boolean).length;   // only the next empty frame takes a photo
          return (
            <div key={i} style={slotStyle}>
              {url ? (
                <>
                  <img src={url} alt="" style={slotImg} />
                  <button type="button" onClick={() => onRemove(i)} aria-label={`Remove frame ${i + 2} photo`}
                    style={{ position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, border: 0, background: 'rgba(0,0,0,0.65)', color: '#fff', cursor: 'pointer' }}>✕</button>
                </>
              ) : !next ? (
                <span style={{ color: 'var(--gray-400)', fontSize: 12 }}>—</span>
              ) : (
                <label style={{ cursor: 'pointer', display: 'grid', placeItems: 'center', width: '100%', height: '100%', color: 'var(--primary)', fontSize: 12, fontWeight: 600, textAlign: 'center' }}>
                  {busy === i ? 'Uploading…' : '+ Photo'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} disabled={busy !== -1}
                    onChange={e => { upload(i, e.target.files?.[0]); e.target.value = ''; }} />
                </label>
              )}
              <span style={slotLabel}>Frame {i + 2}</span>
            </div>
          );
        })}
      </div>
      {list.filter(Boolean).length > count && (
        <p style={{ fontSize: '0.78rem', color: 'var(--gray-500)', marginTop: 6 }}>Frames kam kiye — extra photos save nahi hongi.</p>
      )}
    </div>
  );
}

const slotStyle = { position: 'relative', aspectRatio: '0.72', borderRadius: 10, border: '1.5px dashed var(--gray-300)', background: '#fafafa', overflow: 'hidden', display: 'grid', placeItems: 'center' };
const slotImg = { width: '100%', height: '100%', objectFit: 'cover' };
const slotLabel = { position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(255,255,255,0.92)', fontSize: 11, fontWeight: 700, textAlign: 'center', padding: '3px 0' };

const cardStyle = (on) => ({
  padding: 0, cursor: 'pointer', borderRadius: 12, overflow: 'hidden', background: '#fff', textAlign: 'center',
  border: `2px solid ${on ? 'var(--primary)' : 'var(--gray-200)'}`, boxShadow: on ? '0 0 0 3px rgba(99,102,241,0.2)' : 'none',
});
const labelStyle = { display: 'block', padding: '6px 4px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--gray-700)' };
