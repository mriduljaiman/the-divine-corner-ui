// "View on your wall": the poster over the phone's camera picture (or a photo of the wall).
// Wall templates: drag / pinch to place it. "Stand on table" template: a detector looks for a
// table and stands the frame on it; with no table in view the customer is told to point at one.
//
// Speed: this file is loaded only when the button is tapped. Moving and resizing never re-render
// React: one requestAnimationFrame loop writes a single GPU transform. Table detection runs a few
// times a second on the GPU, never on every video frame. Nothing from the camera leaves the phone.
import { useEffect, useRef, useState } from 'react';
import { FiX, FiImage, FiDownload, FiShoppingCart, FiRotateCcw, FiCamera } from 'react-icons/fi';
import { layoutPieces, POSTER_RATIO } from './PosterScene';
import { PAPER_SIZES } from '../../utils/display';
import { cloudinaryFill } from '../../utils/cloudinary';
import { loadTableDetector, findTableInVideo, findTableInImage } from './tableDetector';

const PLAIN_LOOK = { layout: 'hang', frameStyle: 'none', frames: 1 };
const FRAME_FILL = { black: '#1d1c1b', white: '#f7f6f3', wood: '#94643c', gold: '#cfae58' };
const DETECT_EVERY_MS = 320;
const MISSING_AFTER_MS = 2600;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/** The template's pieces, cropped to their own bounding box (percent of that box). */
function groupOf(look) {
  const { pieces } = layoutPieces(look, 1);
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
  for (const p of pieces) {
    const h = p.width / POSTER_RATIO;
    x0 = Math.min(x0, p.left); y0 = Math.min(y0, p.top);
    x1 = Math.max(x1, p.left + p.width); y1 = Math.max(y1, p.top + h);
  }
  const bw = x1 - x0; const bh = y1 - y0;
  return {
    aspect: bw / bh,
    unit: pieces[0].width / bw, // share of the group width one piece takes
    pieces: pieces.map(p => ({
      left: ((p.left - x0) / bw) * 100,
      top: ((p.top - y0) / bh) * 100,
      width: (p.width / bw) * 100,
      rot: p.rot || 0,
      z: p.z || 1,
    })),
  };
}

/** Source picture → screen mapping for object-fit: cover. */
function coverMap(srcW, srcH, W, H) {
  const k = Math.max(W / srcW, H / srcH);
  return { k, ox: (W - srcW * k) / 2, oy: (H - srcH * k) / 2 };
}

export default function LiveWallView({
  look: productLook, images = [], name = 'Poster', sizes = [], size, onSize, priceOf,
  onAdd, adding = false, texts = {}, accent = '#7a2e3a', onClose,
}) {
  const look = productLook || PLAIN_LOOK;
  const tableMode = look.layout === 'table';
  const frameStyle = look.frameStyle || (look.layout === 'stick' ? 'none' : 'black');
  const mat = !!look.mat && frameStyle !== 'none';
  const group = useRef(groupOf(look)).current;
  const art = images.filter(Boolean);
  const artFor = (i) => (art.length ? art[look.artMode === 'same' ? 0 : i % art.length] : null);

  const stageRef = useRef(null);
  const videoRef = useRef(null);
  const photoRef = useRef(null);
  const groupRef = useRef(null);
  const fileRef = useRef(null);
  const imgRefs = useRef([]);
  const streamRef = useRef(null);

  // placement lives in refs: changed by gestures / detector, drawn by the rAF loop
  const pos = useRef({ x: 0, y: 0, s: 1, r: 0 });
  const target = useRef(null);
  const manual = useRef(false);
  const dirty = useRef(true);
  const base = useRef(null); // one piece's width in px at scale 1 (fixed for the visit)
  if (!base.current) {
    const W = typeof window !== 'undefined' ? window.innerWidth : 400;
    base.current = { w: Math.min(W * (tableMode ? 0.26 : 0.34), tableMode ? 190 : 250) };
  }
  const sizeFactor = useRef(1);
  const [moved, setMoved] = useState(false);
  const markManual = () => { if (!manual.current) { manual.current = true; setMoved(true); } };

  const [source, setSource] = useState('camera'); // camera | photo | none
  const [camError, setCamError] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [table, setTable] = useState(tableMode ? 'loading' : 'off'); // off | loading | searching | found | missing | unavailable
  const [coach, setCoach] = useState(true);
  const [saving, setSaving] = useState(false);
  const [foundNote, setFoundNote] = useState(false);
  // "✓ on your table" shows for a moment, then gets out of the way of the frame
  useEffect(() => {
    if (table !== 'found') return undefined;
    setFoundNote(true);
    const t = setTimeout(() => setFoundNote(false), 2500);
    return () => clearTimeout(t);
  }, [table]);

  // paper size → real relative size (A6 is about half the width of A4)
  const paper = PAPER_SIZES[size] || PAPER_SIZES[String(size || '').toUpperCase()];
  sizeFactor.current = paper ? paper.w / PAPER_SIZES.A4.w : 1;
  useEffect(() => { dirty.current = true; }, [size]);

  // ------------------------------------------------------------ first placement
  const place = () => {
    const st = stageRef.current;
    if (!st) return;
    const W = st.clientWidth; const H = st.clientHeight;
    const gw = base.current.w / group.unit;
    const s0 = Math.min(1, (W * 0.84) / (gw * sizeFactor.current));
    pos.current = { x: W / 2, y: tableMode ? H * 0.68 : H * 0.42, s: s0, r: 0 };
    manual.current = false;
    setMoved(false);
    dirty.current = true;
  };

  // ------------------------------------------------------------ camera
  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  };

  const startCamera = async () => {
    setCamError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera'), { name: 'NoCamera' });
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      stopCamera();
      streamRef.current = stream;
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        await v.play().catch(() => {});
      }
      setSource('camera');
    } catch (err) {
      setSource('none');
      setCamError(err?.name === 'NotAllowedError'
        ? 'Camera permission was blocked. Allow the camera in your browser settings, or use a photo of your wall.'
        : 'Camera is not available on this device. Use a photo of your wall instead.');
    }
  };

  const pickPhoto = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    stopCamera();
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    setPhotoUrl(URL.createObjectURL(f));
    setSource('photo');
    if (tableMode) setTable(t => (t === 'unavailable' ? t : 'searching'));
    place();
  };

  // ------------------------------------------------------------ mount: camera, loop, detector
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    place();
    startCamera();
    const t = setTimeout(() => setCoach(false), 4500);
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    const onResize = () => { dirty.current = true; };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(t);
      stopCamera();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

  // the one animation loop: eases toward the table, writes the transform, runs the detector
  const detectorRef = useRef(null);
  const tableRef = useRef(table);
  tableRef.current = table;
  useEffect(() => {
    let raf = 0;
    let lastDetect = 0;
    let busy = false;
    let lastSeen = 0;
    let readyAt = 0;
    let alive = true;

    if (tableMode) {
      loadTableDetector()
        .then(d => { if (!alive) return; detectorRef.current = d; readyAt = performance.now(); setTable('searching'); })
        .catch(() => { if (alive) setTable('unavailable'); });
    }

    const onTable = (box, srcW, srcH) => {
      const st = stageRef.current;
      if (!st || !box) return false;
      const W = st.clientWidth; const H = st.clientHeight;
      const { k, ox, oy } = coverMap(srcW, srcH, W, H);
      const x = ox + box.x * k; const y = oy + box.y * k; const w = box.w * k; const h = box.h * k;
      // a framed A4 is about a fifth of a table's width
      const s = clamp((w * 0.19) / base.current.w, 0.25, 3.5);
      // only the part of the table that is on the screen counts (the camera picture is cropped)
      const left = Math.max(x, 0); const right = Math.min(x + w, W);
      if (right - left < 40) return false;
      const half = (base.current.w * s * sizeFactor.current) / 2 + 10;
      target.current = {
        x: right - left > half * 2 ? clamp((left + right) / 2, left + half, right - half) : (left + right) / 2,
        // just behind the front edge of the table top
        y: clamp(y + h * 0.2, 90, H - 150),
        s,
      };
      return true;
    };

    const runDetector = async (now) => {
      const det = detectorRef.current;
      if (!det || busy) return;
      busy = true;
      try {
        let found = false;
        if (source === 'camera') {
          const v = videoRef.current;
          if (v && v.readyState >= 2 && v.videoWidth) {
            found = onTable(await findTableInVideo(det, v, now), v.videoWidth, v.videoHeight);
          }
        } else if (source === 'photo') {
          const img = photoRef.current;
          if (img?.complete && img.naturalWidth) {
            found = onTable(await findTableInImage(det, img), img.naturalWidth, img.naturalHeight);
            lastDetect = Infinity; // a still photo needs one look only
            if (!found) { setTable('missing'); return; }
          }
        }
        if (found) {
          lastSeen = now;
          if (tableRef.current !== 'found') setTable('found');
        } else if (now - Math.max(lastSeen, readyAt) > MISSING_AFTER_MS && tableRef.current !== 'missing') {
          setTable('missing');
        }
      } catch {
        /* a dropped frame is fine */
      } finally {
        busy = false;
      }
    };

    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      // no detection while a finger is moving the poster: the drag stays smooth
      if (tableMode && now - lastDetect > DETECT_EVERY_MS && !document.hidden && pointers.current.size === 0) {
        lastDetect = now;
        runDetector(now);
      }
      const p = pos.current;
      const t = target.current;
      if (t && !manual.current) {
        const e = 0.22;
        const dx = t.x - p.x; const dy = t.y - p.y; const ds = t.s - p.s;
        if (Math.abs(dx) + Math.abs(dy) > 0.4 || Math.abs(ds) > 0.002) {
          p.x += dx * e; p.y += dy * e; p.s += ds * e;
          dirty.current = true;
        }
      }
      if (dirty.current && groupRef.current) {
        dirty.current = false;
        const S = p.s * sizeFactor.current;
        groupRef.current.style.transform =
          `translate3d(${p.x}px, ${p.y}px, 0) rotate(${p.r}deg) scale(${S}) translate(-50%, ${tableMode ? '-100%' : '-50%'})`;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  // ------------------------------------------------------------ gestures (anywhere on screen)
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const startGesture = () => {
    const pts = [...pointers.current.values()];
    const p = pos.current;
    if (pts.length === 1) {
      gesture.current = { kind: 1, px: pts[0].x, py: pts[0].y, x: p.x, y: p.y };
    } else if (pts.length >= 2) {
      const [a, b] = pts;
      gesture.current = {
        kind: 2,
        dist: Math.hypot(b.x - a.x, b.y - a.y) || 1,
        angle: Math.atan2(b.y - a.y, b.x - a.x),
        mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2,
        x: p.x, y: p.y, s: p.s, r: p.r,
      };
    }
  };
  const onPointerDown = (e) => {
    if (e.target.closest?.('[data-ui]')) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    startGesture();
    setCoach(false);
  };
  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    const p = pos.current;
    const pts = [...pointers.current.values()];
    if (g.kind === 1 && pts.length === 1) {
      const dx = pts[0].x - g.px; const dy = pts[0].y - g.py;
      if (Math.abs(dx) + Math.abs(dy) > 3) markManual();
      p.x = g.x + dx; p.y = g.y + dy;
    } else if (g.kind === 2 && pts.length >= 2) {
      const [a, b] = pts;
      const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      markManual();
      p.s = clamp((g.s * dist) / g.dist, 0.15, 5);
      p.r = g.r + ((ang - g.angle) * 180) / Math.PI;
      p.x = g.x + ((a.x + b.x) / 2 - g.mx);
      p.y = g.y + ((a.y + b.y) / 2 - g.my);
    }
    dirty.current = true;
  };
  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    startGesture();
  };
  const onWheel = (e) => {
    const p = pos.current;
    p.s = clamp(p.s * Math.exp(-e.deltaY * 0.0015), 0.15, 5);
    markManual();
    dirty.current = true;
  };

  const reset = () => { target.current = null; place(); };
  const snapAgain = () => { manual.current = false; setMoved(false); pos.current.r = 0; dirty.current = true; };

  // ------------------------------------------------------------ save / share a photo
  const savePhoto = async () => {
    const st = stageRef.current;
    if (!st) return;
    setSaving(true);
    try {
      const W = st.clientWidth; const H = st.clientHeight;
      const scale = Math.min(2, window.devicePixelRatio || 1, 1600 / W);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);
      ctx.fillStyle = '#2a2622';
      ctx.fillRect(0, 0, W, H);

      const bg = source === 'camera' ? videoRef.current : source === 'photo' ? photoRef.current : null;
      const bw = bg?.videoWidth || bg?.naturalWidth; const bh = bg?.videoHeight || bg?.naturalHeight;
      if (bg && bw && bh) {
        const { k, ox, oy } = coverMap(bw, bh, W, H);
        ctx.drawImage(bg, ox, oy, bw * k, bh * k);
      }

      const p = pos.current;
      const S = p.s * sizeFactor.current;
      const gw = base.current.w / group.unit;
      const gh = gw / group.aspect;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.r * Math.PI) / 180);
      ctx.scale(S, S);
      ctx.translate(-gw / 2, tableMode ? -gh : -gh / 2);
      const order = group.pieces.map((pc, i) => ({ pc, i })).sort((a, b) => a.pc.z - b.pc.z);
      for (const { pc, i } of order) {
        const pw = (pc.width / 100) * gw; const ph = pw / POSTER_RATIO;
        const px = (pc.left / 100) * gw; const py = (pc.top / 100) * gh;
        ctx.save();
        ctx.translate(px + pw / 2, py + ph);
        ctx.rotate((pc.rot * Math.PI) / 180);
        ctx.translate(-pw / 2, -ph);
        ctx.shadowColor = 'rgba(30, 20, 10, 0.32)';
        ctx.shadowBlur = pw * 0.08 * S * scale;
        ctx.shadowOffsetY = pw * 0.03 * S * scale;
        const pad = frameStyle === 'none' ? 0 : pw * 0.045;
        ctx.fillStyle = frameStyle === 'none' ? '#ffffff' : FRAME_FILL[frameStyle] || FRAME_FILL.black;
        ctx.fillRect(0, 0, pw, ph);
        ctx.shadowColor = 'transparent';
        let ix = pad; let iy = pad; let iw = pw - pad * 2; let ih = ph - pad * 2;
        if (mat) {
          ctx.fillStyle = '#fbfaf7';
          ctx.fillRect(ix, iy, iw, ih);
          const m = pw * 0.07;
          ix += m; iy += m; iw -= m * 2; ih -= m * 2;
        }
        const img = imgRefs.current[i];
        if (img?.complete && img.naturalWidth) {
          const k = Math.max(iw / img.naturalWidth, ih / img.naturalHeight);
          const sw = iw / k; const sh = ih / k;
          ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, ix, iy, iw, ih);
        } else {
          ctx.fillStyle = '#e8ddd0';
          ctx.fillRect(ix, iy, iw, ih);
        }
        if (look.layout === 'stick') {
          ctx.fillStyle = 'rgba(240, 214, 160, 0.8)';
          for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate(side < 0 ? pw * 0.06 : pw * 0.94, ph * 0.01);
            ctx.rotate((side * 32 * Math.PI) / 180);
            ctx.fillRect(-pw * 0.17, -ph * 0.045, pw * 0.34, ph * 0.09);
            ctx.restore();
          }
        }
        ctx.restore();
      }
      ctx.restore();

      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.textAlign = 'right';
      ctx.fillText('thedivinecorner.in', W - 12, H - 14);

      const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.9));
      if (!blob) throw new Error('no image');
      const file = new File([blob], `${name.replace(/[^\w-]+/g, '-').slice(0, 40) || 'poster'}-on-my-wall.jpg`, { type: 'image/jpeg' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: name }).catch(() => {});
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
    } catch {
      /* the browser refused (e.g. a picture without CORS); nothing to save */
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------------------------ render
  const title = tableMode ? (texts.tableText || 'View on your table') : (texts.wallText || 'View on your wall');
  const tableMsg = {
    loading: 'Getting ready to find your table…',
    searching: 'Point your camera at a table…',
    found: '✓ Standing on your table',
    missing: texts.tableHint || 'No table in view. Move closer to a table and point your camera at it.',
    unavailable: 'Drag it onto your table · pinch to resize',
  }[table];
  const priced = (s) => {
    const v = priceOf?.(s);
    return v != null ? `₹${Number(v).toLocaleString('en-IN')}` : '';
  };

  return (
    <div className="lwv" role="dialog" aria-modal="true" aria-label={title} style={{ '--lwv-accent': accent }}>
      <div ref={stageRef} className="lwv-stage"
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        onWheel={onWheel}>
        <video ref={videoRef} className="lwv-bg" playsInline muted autoPlay
          style={{ display: source === 'camera' ? 'block' : 'none' }} />
        {source === 'photo' && photoUrl && (
          <img ref={photoRef} className="lwv-bg" src={photoUrl} alt="" draggable={false}
            onLoad={() => { if (tableMode && detectorRef.current) setTable('searching'); }} />
        )}

        {source === 'none' && (
          <div className="lwv-nocam" data-ui>
            <FiCamera size={34} />
            <p>{camError}</p>
            <button type="button" className="lwv-btn solid" onClick={() => fileRef.current?.click()}><FiImage /> Use a photo of your {tableMode ? 'table' : 'wall'}</button>
            <button type="button" className="lwv-btn ghost" onClick={startCamera}>Try the camera again</button>
          </div>
        )}

        {source !== 'none' && (
          <div ref={groupRef} className={`lwv-group lay-${look.layout || 'hang'}`}
            style={{ width: `${base.current.w / group.unit}px`, aspectRatio: String(group.aspect) }}>
            {tableMode && <div className="lwv-contact" />}
            {group.pieces.map((p, i) => {
              const src = artFor(i);
              return (
                <div key={i} className={`lwv-piece fr-${frameStyle} ${mat ? 'mat' : ''}`}
                  style={{ left: `${p.left}%`, top: `${p.top}%`, width: `${p.width}%`, zIndex: p.z, transform: p.rot ? `rotate(${p.rot}deg)` : undefined }}>
                  <div className="lwv-open">
                    {src && (
                      <img ref={el => { imgRefs.current[i] = el; }} src={cloudinaryFill(src, 700, 990)} alt={i === 0 ? name : ''}
                        crossOrigin="anonymous" draggable={false} decoding="async" />
                    )}
                  </div>
                  {look.layout === 'stick' && (<><span className="lwv-tape t1" /><span className="lwv-tape t2" /></>)}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* top bar */}
      <div className="lwv-top" data-ui>
        <button type="button" className="lwv-round" onClick={onClose} aria-label="Close"><FiX size={22} /></button>
        <strong>{title}</strong>
        <div className="lwv-top-right">
          <button type="button" className="lwv-round" onClick={() => fileRef.current?.click()} aria-label="Use a photo instead"><FiImage size={19} /></button>
          <button type="button" className="lwv-round" onClick={reset} aria-label="Reset position"><FiRotateCcw size={19} /></button>
        </div>
      </div>

      {source !== 'none' && (
        <div className="lwv-chips" data-ui>
          {tableMode && tableMsg && (table !== 'found' || foundNote) && <div className={`lwv-chip ${table === 'missing' ? 'warn' : table === 'found' ? 'ok' : ''}`}>{tableMsg}</div>}
          {tableMode && table === 'found' && moved && (
            <button type="button" className="lwv-chip link" onClick={snapAgain}>Put it back on the table</button>
          )}
          {coach && <div className="lwv-chip">Drag to move · pinch with two fingers to resize</div>}
        </div>
      )}

      {/* bottom: size, save, add to cart */}
      <div className="lwv-bottom" data-ui>
        {sizes.length > 1 && (
          <div className="lwv-sizes" role="radiogroup" aria-label="Size">
            {sizes.map(s => (
              <button key={s} type="button" role="radio" aria-checked={s === size} className={`lwv-size ${s === size ? 'on' : ''}`} onClick={() => onSize?.(s)}>
                <b>{s}</b>{priced(s) && <small>{priced(s)}</small>}
              </button>
            ))}
          </div>
        )}
        <div className="lwv-actions">
          <button type="button" className="lwv-btn ghost" onClick={savePhoto} disabled={saving || source === 'none'}>
            <FiDownload /> {saving ? 'Saving…' : 'Save photo'}
          </button>
          {onAdd && (
            <button type="button" className="lwv-btn solid" onClick={onAdd} disabled={adding}>
              <FiShoppingCart /> {adding ? 'Adding…' : 'Add to cart'}
            </button>
          )}
        </div>
      </div>

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickPhoto} />

      <style jsx global>{`
        .lwv { position: fixed; inset: 0; z-index: 10050; /* above the install banner (9999), below toasts */ background: #111; color: #fff; overscroll-behavior: contain;
          font-family: var(--font-sans, system-ui, sans-serif); }
        .lwv-stage { position: absolute; inset: 0; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; }
        .lwv-stage:active { cursor: grabbing; }
        .lwv-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
        .lwv-group { position: absolute; left: 0; top: 0; transform-origin: 0 0; will-change: transform; container-type: inline-size; pointer-events: none; }
        .lwv-piece { position: absolute; box-sizing: border-box; aspect-ratio: ${POSTER_RATIO}; transform-origin: 50% 100%;
          padding: 4.5%; box-shadow: 0 1.6cqw 4cqw rgba(20, 12, 5, 0.42), 0 0.4cqw 0.8cqw rgba(20, 12, 5, 0.25); }
        .lwv-piece.fr-black { background: #1d1c1b; }
        .lwv-piece.fr-white { background: #f7f6f3; }
        .lwv-piece.fr-wood { background: linear-gradient(135deg, #7b4f2c, #b07d4f 45%, #6d4425); }
        .lwv-piece.fr-gold { background: linear-gradient(135deg, #a9822c, #e9cf7c 45%, #9a7420); }
        .lwv-piece.fr-none { padding: 0; background: #fff; }
        .lwv-piece.mat .lwv-open { padding: 7%; background: #fbfaf7; box-shadow: inset 0 0 0.5cqw rgba(0,0,0,0.2); }
        .lwv-open { width: 100%; height: 100%; box-sizing: border-box; overflow: hidden; background: #efe6dc; }
        .lwv-open img { display: block; width: 100%; height: 100%; object-fit: cover; }
        .lwv-tape { position: absolute; width: 34%; height: 9%; top: -3%; background: rgba(240, 214, 160, 0.82); }
        .lwv-tape.t1 { left: -9%; transform: rotate(-32deg); }
        .lwv-tape.t2 { right: -9%; transform: rotate(32deg); background: rgba(196, 220, 214, 0.85); }
        .lwv-contact { position: absolute; left: 6%; right: 6%; bottom: -3%; height: 7%; border-radius: 50%;
          background: radial-gradient(closest-side, rgba(0,0,0,0.45), transparent); filter: blur(1.2cqw); }

        .lwv-top { position: absolute; left: 0; right: 0; top: 0; display: flex; align-items: center; gap: 10px;
          padding: calc(10px + env(safe-area-inset-top)) 12px 10px; background: linear-gradient(rgba(0,0,0,0.55), transparent); }
        .lwv-top strong { flex: 1; font-size: 1rem; text-shadow: 0 1px 3px rgba(0,0,0,0.5); }
        .lwv-top-right { display: flex; gap: 8px; }
        .lwv-round { width: 42px; height: 42px; border-radius: 50%; border: none; display: grid; place-items: center; cursor: pointer;
          background: rgba(20, 20, 20, 0.55); color: #fff; backdrop-filter: blur(6px); }
        .lwv-chips { position: absolute; left: 0; right: 0; top: calc(66px + env(safe-area-inset-top)); display: flex; flex-direction: column;
          align-items: center; gap: 8px; padding: 0 16px; pointer-events: none; }
        .lwv-chip { pointer-events: auto; max-width: 420px; text-align: center; background: rgba(20, 20, 20, 0.62); color: #fff; border: none;
          padding: 8px 14px; border-radius: 999px; font-size: 0.85rem; font-weight: 600; backdrop-filter: blur(6px); }
        .lwv-chip.ok { background: rgba(22, 120, 70, 0.85); }
        .lwv-chip.warn { background: rgba(176, 96, 0, 0.92); border-radius: 14px; }
        .lwv-chip.link { cursor: pointer; text-decoration: underline; }
        .lwv-bottom { position: absolute; left: 0; right: 0; bottom: 0; padding: 14px 14px calc(14px + env(safe-area-inset-bottom));
          background: linear-gradient(transparent, rgba(0,0,0,0.6) 35%); display: flex; flex-direction: column; gap: 10px; align-items: center; }
        .lwv-sizes { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
        .lwv-size { min-width: 58px; padding: 6px 12px; border-radius: 12px; border: 1.5px solid rgba(255,255,255,0.6); background: rgba(0,0,0,0.35);
          color: #fff; display: flex; flex-direction: column; align-items: center; line-height: 1.2; cursor: pointer; }
        .lwv-size.on { background: #fff; color: #1f1a17; border-color: #fff; }
        .lwv-size small { font-size: 0.72rem; opacity: 0.85; }
        .lwv-actions { display: flex; gap: 10px; width: 100%; max-width: 460px; }
        .lwv-btn { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 48px; border-radius: 14px;
          font-weight: 700; font-size: 0.95rem; cursor: pointer; border: none; }
        .lwv-btn.solid { background: var(--lwv-accent); color: #fff; }
        .lwv-btn.ghost { background: rgba(255,255,255,0.92); color: #1f1a17; }
        .lwv-btn:disabled { opacity: 0.6; cursor: default; }
        .lwv-nocam { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px;
          padding: 24px; text-align: center; background: #1d1a17; }
        .lwv-nocam p { max-width: 340px; color: #e9e1d8; line-height: 1.5; margin: 0 0 6px; }
        .lwv-nocam .lwv-btn { flex: none; width: min(320px, 100%); }
      `}</style>
    </div>
  );
}
