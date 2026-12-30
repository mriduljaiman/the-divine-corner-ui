import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  FiUploadCloud, FiCheck, FiX, FiRefreshCw, FiLock, FiDownload, FiCheckCircle, FiPlus, FiMinus, FiArrowRight,
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import Seo from '../components/Seo';
import PrintMockup from '../components/upload/PrintMockup';
import useUploads from '../components/upload/useUploads';
import { useAuth } from '../context/AuthContext';
import { uploadService } from '../services/uploadService';
import { UPLOAD_TYPES, UPLOAD_STATUS, NOT_SURE, uploadType, uploadTypeBySlug } from '../config/uploadTypes';
import { SHOP } from '../config/shop';
import { PHONE_INPUT_PROPS, apiError, fmtDate, normalizePhone, phoneInput } from '../utils/format';
import { fileSize, extOf, timeLeft, openFileUrl } from '../utils/files';
import { showToast } from '../utils/toast';

function FileRow({ item, onRetry, onRemove }) {
  const { status } = item;
  const pct = item.size ? Math.min(100, Math.floor((item.loaded / item.size) * 100)) : 0;
  const text = {
    queued: `${fileSize(item.size)}, waiting`,
    uploading: `${fileSize(item.loaded)} of ${fileSize(item.size)}${timeLeft(item.size - item.loaded, item.speed)}`,
    done: `${fileSize(item.size)}, original quality`,
    error: item.error,
  }[status];
  return (
    <li className={`up-file ${status}`}>
      <span className="up-file-thumb">{item.thumb ? <img src={item.thumb} alt="" /> : <span>{extOf(item.name)}</span>}</span>
      <div className="up-file-main">
        <div className="up-file-name" title={item.name}>{item.name}</div>
        <div className="up-file-sub">{text}</div>
        {status === 'uploading' && (
          <div className="up-bar" role="progressbar" aria-label={`Uploading ${item.name}`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
        )}
      </div>
      {status === 'uploading' && <b className="up-file-pct">{pct}%</b>}
      {status === 'done' && <FiCheckCircle className="up-file-ok" size={20} aria-label="Uploaded" />}
      {status === 'error' && <button type="button" className="up-retry" onClick={() => onRetry(item.key)}><FiRefreshCw size={14} /> Retry</button>}
      <button type="button" className="up-icon" onClick={() => onRemove(item.key)} aria-label={`Remove ${item.name}`}><FiX size={18} /></button>
    </li>
  );
}

function MyUploads({ list, onMore, hasMore }) {
  const download = async (f) => {
    try { openFileUrl(await uploadService.myFileUrl(f.id, 'DOWNLOAD')); } catch (err) { showToast.error(apiError(err, 'Could not download the file')); }
  };
  if (!list.length) return null;
  return (
    <section className="up-mine" id="my-uploads">
      <h2>Your uploads</h2>
      {list.map(u => (
        <article key={u.id} className="up-mine-row">
          <div className="up-mine-mock"><PrintMockup type={u.type} /></div>
          <div className="up-mine-main">
            <div className="up-mine-top"><b>{uploadType(u.type).label}</b><span className={`up-status ${u.status.toLowerCase()}`}>{UPLOAD_STATUS[u.status].customer}</span></div>
            <p>{u.uploadNo} · {fmtDate(u.createdAt)} · Qty {u.quantity}{u.size ? ` · ${u.size}` : ''}</p>
            <div className="up-mine-files">
              {u.files.map(f => (
                <button key={f.id} type="button" onClick={() => download(f)} title={`Download ${f.name}`}><FiDownload size={13} /><span>{f.name}</span><small>{fileSize(f.size)}</small></button>
              ))}
            </div>
          </div>
        </article>
      ))}
      {hasMore && <button type="button" className="up-btn ghost" onClick={onMore}>Show older uploads</button>}
    </section>
  );
}

export default function UploadPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { items, busy, add, retry, remove, clear } = useUploads();
  const [typeValue, setTypeValue] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', size: '', quantity: 1, note: '' });
  const [dragging, setDragging] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(null);
  const [mine, setMine] = useState({ list: [], page: 0, last: true });
  const workRef = useRef(null);
  const inputRef = useRef(null);
  const type = typeValue ? uploadType(typeValue) : null;
  const set = (change) => setForm(f => ({ ...f, ...change }));

  const applyType = useCallback((t) => {
    setTypeValue(t.value);
    setSent(null);
    setForm(f => ({ ...f, size: '', quantity: t.qty }));
  }, []);

  // /upload?for=passport-photo opens with that product picked (links from other pages, back from login)
  useEffect(() => {
    const t = router.isReady && uploadTypeBySlug(router.query.for);
    if (t && t.value !== typeValue) applyType(t);
  }, [router.isReady, router.query.for]);

  useEffect(() => {
    if (user) setForm(f => ({ ...f, name: f.name || `${user.firstName || ''} ${user.lastName || ''}`.trim(), phone: f.phone || phoneInput(user.phone) }));
  }, [user]);

  const loadMine = async (page = 0) => {
    try {
      const { data } = await uploadService.mine(page);
      setMine(m => ({ list: page ? [...m.list, ...data.content] : data.content, page, last: data.last }));
    } catch { /* the page works without the history */ }
  };
  useEffect(() => { if (user?.id) loadMine(); }, [user?.id]);

  const showWork = () => setTimeout(() => workRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  const pick = (t) => {
    applyType(t);
    router.replace({ pathname: '/upload', query: { for: t.slug } }, undefined, { shallow: true, scroll: false });
    showWork();
  };

  const addFiles = (picked) => add(picked).forEach(p => showToast.error(p));
  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (user) addFiles(e.dataTransfer.files);
  };

  const done = items.filter(i => i.status === 'done');
  const failed = items.some(i => i.status === 'error');
  const submit = async (e) => {
    e.preventDefault();
    if (!normalizePhone(form.phone)) { showToast.error('Enter a 10-digit mobile number'); return; }
    setSending(true);
    try {
      const { data } = await uploadService.submit({
        type: type.value, customerName: form.name.trim(), customerPhone: form.phone, size: form.size || null,
        quantity: Number(form.quantity), note: form.note, fileIds: done.map(i => i.id),
      });
      setSent(data);
      clear();
      set({ note: '' });
      loadMine();
      showWork();
    } catch (err) {
      showToast.error(apiError(err, 'Could not send. Please try again.'));
    } finally {
      setSending(false);
    }
  };

  const submitText = sending ? 'Sending…'
    : !items.length ? 'Add a file to continue'
      : busy ? 'Uploading, please wait…'
        : failed ? 'Retry or remove the failed file'
          : `Send ${done.length} file${done.length === 1 ? '' : 's'} to the shop`;

  return (
    <div className="up-page">
      <Seo path="/upload" title="Upload Photo or File for Printing | The Divine Corner, Jaipur"
        description="Upload your photo, PDF or design for passport size photos, customized magazine, photo frame, postcards, chocolate wrapper, NFC standee, brand stickers and school name stickers in Jaipur." />

      <header className="up-hero">
        <h1>Upload your photo or file</h1>
        <p>Pick what you want made, see how it looks, then send us your file. We print from the original, so nothing is compressed.</p>
      </header>

      <section aria-labelledby="up-pick">
        <h2 id="up-pick" className="up-h2">What is it for?</h2>
        <div className="up-grid">
          {UPLOAD_TYPES.map(t => (
            <button key={t.value} type="button" className={`up-card ${typeValue === t.value ? 'active' : ''} ${t.value === 'OTHER' ? 'other' : ''}`}
              aria-pressed={typeValue === t.value} onClick={() => pick(t)}>
              <span className="up-card-art"><PrintMockup type={t.value} />{typeValue === t.value && <span className="up-card-check"><FiCheck size={16} /></span>}</span>
              <span className="up-card-text"><b>{t.short}</b><small>{t.tag}</small></span>
            </button>
          ))}
        </div>
      </section>

      <div ref={workRef} className="up-anchor" />
      {sent ? (
        <section className="up-sent" role="status">
          <FiCheckCircle size={44} />
          <h2>We have your files</h2>
          <p>Your upload number is <b>{sent.uploadNo}</b>. We will contact you on {sent.customerPhone} about the design and price.</p>
          <div className="up-sent-actions">
            <a className="up-btn whatsapp" target="_blank" rel="noopener noreferrer"
              href={`https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(`Hello, I have uploaded files for ${uploadType(sent.type).label}. Upload number: ${sent.uploadNo}`)}`}>
              <FaWhatsapp size={19} /> Message us on WhatsApp
            </a>
            <button type="button" className="up-btn ghost" onClick={() => setSent(null)}>Upload more</button>
          </div>
        </section>
      ) : type && (
        <section className="up-work" aria-label={type.label}>
          <div className="up-look">
            <div className="up-look-art"><PrintMockup type={type.value} title={`Sample of ${type.label}`} /><span className="up-sample">Sample design</span></div>
            <h2>{type.label}</h2>
            <p>{type.about}</p>
            <ul>{type.tips.map(t => <li key={t}><FiCheck size={16} />{t}</li>)}</ul>
          </div>

          <form className="up-form" onSubmit={submit}>
            <h3>Your files</h3>
            {!user && !authLoading ? (
              <div className="up-login">
                <FiLock size={26} />
                <b>Login to upload</b>
                <p>Your files stay private, and you can see the status here later.</p>
                <Link className="up-btn primary" href={`/auth/login?redirect=${encodeURIComponent(`/upload?for=${type.slug}`)}`}>Login or register <FiArrowRight /></Link>
              </div>
            ) : (
              <>
                <button type="button" className={`up-drop ${dragging ? 'over' : ''} ${items.length ? 'small' : ''}`} onClick={() => inputRef.current?.click()}
                  onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
                  <FiUploadCloud size={items.length ? 22 : 38} />
                  <span><b>{items.length ? 'Add more files' : 'Choose photos or files'}</b>
                    <small>{items.length ? 'Photo, PDF, ZIP or design file' : 'Photo, PDF, video, ZIP, CDR, PSD or any other file, up to 1 GB each'}</small></span>
                </button>
                {/* no "accept": phones may convert or shrink photos when a type is asked for */}
                <input ref={inputRef} type="file" multiple hidden onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
                {items.length > 0 && <ul className="up-files">{items.map(i => <FileRow key={i.key} item={i} onRetry={retry} onRemove={remove} />)}</ul>}
                {busy && <p className="up-hint">Keep this page open. If the internet drops, the upload continues by itself when it is back.</p>}
              </>
            )}

            <h3>Details</h3>
            {type.sizes.length > 0 && (
              <fieldset className="up-field"><legend>Size</legend>
                <div className="up-chips">
                  {[...type.sizes, NOT_SURE].map(s => (
                    <label key={s} className={form.size === s ? 'on' : ''}><input type="radio" name="size" checked={form.size === s} onChange={() => set({ size: s })} />{s}</label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="up-field">
              <label htmlFor="up-qty">{type.qtyLabel}</label>
              <div className="up-qty">
                <button type="button" aria-label="Less" onClick={() => set({ quantity: Math.max(1, Number(form.quantity) - 1) })}><FiMinus /></button>
                <input id="up-qty" type="number" inputMode="numeric" min="1" max="10000" required value={form.quantity} onChange={e => set({ quantity: e.target.value })} />
                <button type="button" aria-label="More" onClick={() => set({ quantity: Math.min(10000, Number(form.quantity) + 1) })}><FiPlus /></button>
              </div>
            </div>
            <div className="up-field">
              <label htmlFor="up-note">Instructions <span>(optional)</span></label>
              <textarea id="up-note" rows={3} maxLength={1000} value={form.note} placeholder={type.notePlaceholder} onChange={e => set({ note: e.target.value })} />
            </div>
            <div className="up-two">
              <div className="up-field"><label htmlFor="up-name">Your name</label><input id="up-name" required maxLength={120} autoComplete="name" value={form.name} onChange={e => set({ name: e.target.value })} /></div>
              <div className="up-field"><label htmlFor="up-phone">Mobile number</label><input id="up-phone" required {...PHONE_INPUT_PROPS} value={form.phone} onChange={e => set({ phone: phoneInput(e.target.value) })} /></div>
            </div>
            <button type="submit" className="up-btn primary big" disabled={sending || busy || failed || !done.length}>{submitText}</button>
            <p className="up-hint center">No payment now. We confirm the design and price with you first.</p>
          </form>
        </section>
      )}

      {user && <MyUploads list={mine.list} hasMore={!mine.last} onMore={() => loadMine(mine.page + 1)} />}
    </div>
  );
}
