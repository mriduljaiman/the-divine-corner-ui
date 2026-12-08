// Small form parts of the Customise Display editor.
import { useRef, useState } from 'react';
import { FiArrowUp, FiArrowDown, FiTrash2, FiPlus, FiUploadCloud, FiX, FiCopy } from 'react-icons/fi';
import { compressImage } from '../../../utils/compressImage';
import { cloudinaryService } from '../../../services/cloudinaryService';
import { showToast } from '../../../utils/toast';

export function Field({ label, hint, children }) {
  return (
    <div className="adm-field">
      {label && <span className="adm-label">{label}</span>}
      {children}
      {hint && <span className="adm-hint">{hint}</span>}
    </div>
  );
}

export function Text({ label, hint, value, onChange, placeholder, maxLength = 300, area = false, rows = 3 }) {
  return (
    <Field label={label} hint={hint}>
      {area ? (
        <textarea className="adm-textarea" rows={rows} value={value ?? ''} maxLength={maxLength} placeholder={placeholder}
          onChange={e => onChange(e.target.value)} />
      ) : (
        <input className="adm-input" value={value ?? ''} maxLength={maxLength} placeholder={placeholder}
          onChange={e => onChange(e.target.value)} />
      )}
    </Field>
  );
}

export function Num({ label, hint, value, onChange, min = 0, max = 1000, step = 1 }) {
  return (
    <Field label={label} hint={hint}>
      <input className="adm-input" type="number" inputMode="numeric" min={min} max={max} step={step} value={value ?? ''}
        onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
    </Field>
  );
}

export function Select({ label, hint, value, onChange, options }) {
  return (
    <Field label={label} hint={hint}>
      <select className="adm-select" value={value ?? ''} onChange={e => onChange(e.target.value)}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function Toggle({ label, hint, checked, onChange }) {
  return (
    <label className="dx-toggle">
      <input type="checkbox" checked={!!checked} onChange={e => onChange(e.target.checked)} />
      <span className="dx-switch" aria-hidden="true" />
      <span>
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
      <style jsx>{`
        .dx-toggle { display: flex; gap: 12px; align-items: flex-start; cursor: pointer; padding: 6px 0; }
        .dx-toggle input { position: absolute; opacity: 0; pointer-events: none; }
        .dx-switch { flex-shrink: 0; width: 42px; height: 24px; border-radius: 999px; background: #cbd0dc; position: relative; transition: background 0.15s; margin-top: 1px; }
        .dx-switch::after { content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: left 0.15s; box-shadow: 0 1px 3px rgba(0,0,0,0.2); }
        .dx-toggle input:checked + .dx-switch { background: var(--adm-primary); }
        .dx-toggle input:checked + .dx-switch::after { left: 21px; }
        .dx-toggle input:focus-visible + .dx-switch { box-shadow: 0 0 0 3px rgba(91, 78, 230, 0.3); }
        b { display: block; font-size: 0.9rem; }
        small { display: block; color: var(--adm-muted); font-size: 0.76rem; margin-top: 2px; }
      `}</style>
    </label>
  );
}

export function Color({ label, value, onChange }) {
  return (
    <Field label={label}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#000000'} onChange={e => onChange(e.target.value)}
          style={{ width: 44, height: 44, padding: 2, border: '1.5px solid var(--adm-border)', borderRadius: 10, background: '#fff', cursor: 'pointer' }} />
        <input className="adm-input" value={value || ''} maxLength={9} onChange={e => onChange(e.target.value)} style={{ maxWidth: 130 }} />
      </div>
    </Field>
  );
}

/** Upload a picture (compressed like every shop upload) or paste a link. */
export function ImageField({ label, hint, value, onChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const small = await compressImage(file);
      const res = await cloudinaryService.uploadImage(small);
      onChange(res.url);
      showToast.success('Picture uploaded');
    } catch (err) {
      showToast.error(err.response?.data?.message || err.message || 'Upload failed');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <Field label={label} hint={hint}>
      <div className="dx-img">
        {value ? (
          <div className="dx-img-prev">
            <img src={value} alt="" />
            <button type="button" onClick={() => onChange('')} aria-label="Remove picture"><FiX /></button>
          </div>
        ) : null}
        <div style={{ display: 'flex', gap: 8, flex: 1, minWidth: 200, flexWrap: 'wrap' }}>
          <button type="button" className="adm-btn sm" onClick={() => input.current?.click()} disabled={busy}>
            <FiUploadCloud /> {busy ? 'Uploading…' : value ? 'Change' : 'Upload'}
          </button>
          <input className="adm-input" style={{ flex: 1, height: 34, minWidth: 140 }} placeholder="or paste https:// link"
            value={value || ''} onChange={e => onChange(e.target.value.trim())} />
        </div>
        <input ref={input} type="file" accept="image/*" hidden onChange={e => pick(e.target.files?.[0])} />
      </div>
      <style jsx>{`
        .dx-img { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
        .dx-img-prev { position: relative; width: 64px; height: 64px; border-radius: 10px; overflow: hidden; border: 1px solid var(--adm-border); background: #f4f4f6; }
        .dx-img-prev img { width: 100%; height: 100%; object-fit: cover; }
        .dx-img-prev button { position: absolute; top: 2px; right: 2px; width: 22px; height: 22px; border-radius: 50%; border: none; background: rgba(0,0,0,0.6); color: #fff; display: grid; place-items: center; cursor: pointer; }
      `}</style>
    </Field>
  );
}

/**
 * List with add / move up / move down / duplicate / delete.
 * render(item, update(patch), index) draws one item.
 */
export function ListEditor({ items, onChange, render, makeNew, addLabel = 'Add', title, max = 50, canCopy = false }) {
  const list = Array.isArray(items) ? items : [];
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="dx-list">
      {list.map((item, i) => (
        <div key={item?.id || item?.key || i} className="dx-item">
          <div className="dx-item-head">
            <b>{title ? title(item, i) : `#${i + 1}`}</b>
            <div className="dx-item-tools">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"><FiArrowUp /></button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Move down"><FiArrowDown /></button>
              {canCopy && list.length < max && (
                <button type="button" onClick={() => onChange([...list.slice(0, i + 1), makeNew(item), ...list.slice(i + 1)])} aria-label="Duplicate"><FiCopy /></button>
              )}
              <button type="button" className="del" onClick={() => { if (confirm('Remove this?')) onChange(list.filter((_, k) => k !== i)); }} aria-label="Remove"><FiTrash2 /></button>
            </div>
          </div>
          <div className="dx-item-body">
            {render(item, (patch) => onChange(list.map((x, k) => (k === i ? { ...x, ...patch } : x))), i)}
          </div>
        </div>
      ))}
      {list.length < max && (
        <button type="button" className="adm-btn sm" onClick={() => onChange([...list, makeNew()])}><FiPlus /> {addLabel}</button>
      )}
      <style jsx>{`
        .dx-list { display: flex; flex-direction: column; gap: 10px; }
        .dx-item { border: 1.5px solid var(--adm-border); border-radius: 12px; background: #fcfcfe; }
        .dx-item-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px; border-bottom: 1px solid var(--adm-border); }
        .dx-item-head b { font-size: 0.85rem; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dx-item-tools { display: flex; gap: 4px; flex-shrink: 0; }
        .dx-item-tools button { width: 30px; height: 30px; border-radius: 8px; border: 1px solid var(--adm-border); background: #fff; display: grid; place-items: center; cursor: pointer; color: var(--adm-text-2); }
        .dx-item-tools button:disabled { opacity: 0.35; cursor: default; }
        .dx-item-tools button.del { color: var(--adm-danger); }
        .dx-item-body { padding: 12px; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
        .dx-item-body :global(.adm-field + .adm-field) { margin-top: 0; }
      `}</style>
    </div>
  );
}

/** Two-column grid of fields that drops to one column on phones. */
export function Grid({ children, min = 220 }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 14, alignItems: 'start' }} className="dx-grid">
      {children}
      <style jsx global>{`.dx-grid .adm-field + .adm-field { margin-top: 0; }`}</style>
    </div>
  );
}

export function Section({ title, sub, children, right }) {
  return (
    <section className="adm-card" style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', marginBottom: 14, flexWrap: 'wrap' }}>
        <div>
          <h2 className="adm-card-title">{title}</h2>
          {sub && <p className="adm-card-sub" style={{ margin: '4px 0 0' }}>{sub}</p>}
        </div>
        {right}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{children}</div>
    </section>
  );
}
