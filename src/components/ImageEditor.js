import { useState, useEffect, useRef, useCallback } from 'react';
import { FiRotateCcw, FiRotateCw, FiX, FiCheck, FiRefreshCw } from 'react-icons/fi';

// Rotate + crop a photo in the browser before it is compressed and uploaded.
// The crop box is kept in fractions (0..1) of the rotated picture, so the same box
// can be drawn on the small preview and applied to the full-size image.

const MIN_BOX = 40; // smallest crop box on screen, in px
const MAX_OUTPUT_SIDE = 2400; // the edited file is compressed afterwards; no need to keep more
const ASPECTS = [
  { label: 'Free', value: null },
  { label: '3:4', value: 3 / 4 },
  { label: '1:1', value: 1 },
  { label: '4:3', value: 4 / 3 },
];

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

const loadImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => resolve({ img, url });
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`${file.name} is not a readable image`)); };
  img.src = url;
});

const rotatedSize = (img, rotation) => (rotation % 180 === 0
  ? { w: img.naturalWidth, h: img.naturalHeight }
  : { w: img.naturalHeight, h: img.naturalWidth });

// Draws the picture rotated so that its rotated top-left corner sits at (0, 0).
const drawRotated = (ctx, img, rotation) => {
  const { w, h } = rotatedSize(img, rotation);
  ctx.translate(w / 2, h / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
};

// Largest box of the given ratio (width / height, in screen px) centred in the picture.
const fullBox = (aspect, dispW, dispH) => {
  if (!aspect || !dispW || !dispH) return { x: 0, y: 0, w: 1, h: 1 };
  let w = dispW;
  let h = w / aspect;
  if (h > dispH) { h = dispH; w = h * aspect; }
  return { x: (dispW - w) / 2 / dispW, y: (dispH - h) / 2 / dispH, w: w / dispW, h: h / dispH };
};

const getViewport = () => {
  if (typeof window === 'undefined') return { maxW: 560, maxH: 480 };
  // 64 = overlay padding (2 x 12) + stage padding (2 x 16) + room for the corner handles
  return {
    maxW: Math.max(120, Math.min(window.innerWidth - 64, 640)),
    maxH: Math.max(160, Math.min(window.innerHeight - 280, 520)),
  };
};

const ImageEditor = ({ file, index = 0, total = 1, onApply, onSkip, onCancel }) => {
  const [img, setImg] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [rotation, setRotation] = useState(0);
  const [aspect, setAspect] = useState(null);
  const [crop, setCrop] = useState({ x: 0, y: 0, w: 1, h: 1 });
  const [viewport, setViewport] = useState(getViewport);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);

  // Load the photo
  useEffect(() => {
    let url;
    let cancelled = false;
    setImg(null);
    setLoadError('');
    setRotation(0);
    setCrop({ x: 0, y: 0, w: 1, h: 1 });
    loadImage(file)
      .then((res) => {
        url = res.url;
        if (!cancelled) setImg(res.img);
      })
      .catch((err) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file]);

  useEffect(() => {
    const onResize = () => setViewport(getViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Esc cancels, and the page behind the popup doesn't scroll while it is open
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onCancel]);

  const rot = img ? rotatedSize(img, rotation) : { w: 1, h: 1 };
  const scale = img ? Math.min(viewport.maxW / rot.w, viewport.maxH / rot.h, 1) : 1;
  const dispW = Math.max(1, Math.round(rot.w * scale));
  const dispH = Math.max(1, Math.round(rot.h * scale));

  // Draw the rotated preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!img || !canvas) return;
    canvas.width = dispW;
    canvas.height = dispH;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.clearRect(0, 0, dispW, dispH);
    ctx.scale(scale, scale);
    ctx.imageSmoothingQuality = 'high';
    drawRotated(ctx, img, rotation);
    ctx.restore();
  }, [img, rotation, dispW, dispH, scale]);

  const rotate = (deg) => {
    const next = (rotation + deg + 360) % 360;
    setRotation(next);
    if (img) {
      const r = rotatedSize(img, next);
      const s = Math.min(viewport.maxW / r.w, viewport.maxH / r.h, 1);
      setCrop(fullBox(aspect, r.w * s, r.h * s));
    }
  };

  const chooseAspect = (value) => {
    setAspect(value);
    setCrop(fullBox(value, dispW, dispH));
  };

  const reset = () => {
    setRotation(0);
    setAspect(null);
    setCrop({ x: 0, y: 0, w: 1, h: 1 });
  };

  // ---- Dragging the crop box (mouse + touch via pointer events) ----
  const onPointerMove = useCallback((e) => {
    const d = dragRef.current;
    if (!d) return;
    e.preventDefault();
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const { box, mode, dispW: W, dispH: H, aspect: a } = d;

    if (mode === 'move') {
      const x = clamp(box.x + dx, 0, W - box.w);
      const y = clamp(box.y + dy, 0, H - box.h);
      setCrop({ x: x / W, y: y / H, w: box.w / W, h: box.h / H });
      return;
    }

    const west = mode.includes('w');
    const north = mode.includes('n');
    // the opposite corner stays where it is
    const ax = west ? box.x + box.w : box.x;
    const ay = north ? box.y + box.h : box.y;
    const cornerX = (west ? box.x : box.x + box.w) + dx;
    const cornerY = (north ? box.y : box.y + box.h) + dy;
    const limitW = west ? ax : W - ax;
    const limitH = north ? ay : H - ay;

    let w = clamp(west ? ax - cornerX : cornerX - ax, MIN_BOX, limitW);
    let h = clamp(north ? ay - cornerY : cornerY - ay, MIN_BOX, limitH);
    if (a) {
      if (w / h > a) h = w / a; else w = h * a;
      if (w > limitW) { w = limitW; h = w / a; }
      if (h > limitH) { h = limitH; w = h * a; }
    }
    const x = west ? ax - w : ax;
    const y = north ? ay - h : ay;
    setCrop({ x: x / W, y: y / H, w: w / W, h: h / H });
  }, []);

  const onPointerUp = useCallback(() => {
    dragRef.current = null;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
  }, [onPointerMove]);

  useEffect(() => onPointerUp, [onPointerUp]);

  const startDrag = (mode) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      dispW,
      dispH,
      aspect,
      box: { x: crop.x * dispW, y: crop.y * dispH, w: crop.w * dispW, h: crop.h * dispH },
    };
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  // ---- Produce the edited file at full resolution ----
  const apply = async () => {
    if (!img) return;
    setSaving(true);
    try {
      const { w: rw, h: rh } = rotatedSize(img, rotation);
      const cx = Math.round(crop.x * rw);
      const cy = Math.round(crop.y * rh);
      const cw = Math.max(1, Math.round(crop.w * rw));
      const ch = Math.max(1, Math.round(crop.h * rh));
      const s = Math.min(1, MAX_OUTPUT_SIDE / Math.max(cw, ch));

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(cw * s));
      canvas.height = Math.max(1, Math.round(ch * s));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; // JPEG has no transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.scale(s, s);
      ctx.translate(-cx, -cy);
      drawRotated(ctx, img, rotation);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not save edited image'))), 'image/jpeg', 0.92);
      });
      const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
      onApply(new File([blob], name, { type: 'image/jpeg' }));
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const box = { left: crop.x * dispW, top: crop.y * dispH, width: crop.w * dispW, height: crop.h * dispH };
  const edited = rotation !== 0 || crop.x > 0.001 || crop.y > 0.001 || crop.w < 0.999 || crop.h < 0.999;

  return (
    <div
      className="img-editor-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Edit photo"
      // a file dropped on the popup must not make the browser navigate away to it
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
    >
      <div className="img-editor">
        <div className="img-editor-header">
          <h3>Edit photo {total > 1 ? `(${index + 1} of ${total})` : ''}</h3>
          <button type="button" className="img-editor-close" onClick={onCancel} aria-label="Cancel upload">
            <FiX />
          </button>
        </div>

        <div className="img-editor-stage" style={{ minHeight: Math.min(viewport.maxH, 240) }}>
          {loadError && <p className="img-editor-error">{loadError}</p>}
          {!img && !loadError && <p className="img-editor-loading">Loading photo…</p>}
          {img && (
            <div className="img-editor-canvas-wrap" style={{ width: dispW, height: dispH }}>
              <canvas ref={canvasRef} style={{ width: dispW, height: dispH }} />
              <div className="img-editor-shade">
                <span style={box} />
              </div>
              <div
                className="img-editor-crop"
                style={box}
                onPointerDown={startDrag('move')}
              >
                <span className="img-editor-grid" />
                {['nw', 'ne', 'sw', 'se'].map((corner) => (
                  <span
                    key={corner}
                    className={`img-editor-handle ${corner}`}
                    onPointerDown={startDrag(corner)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="img-editor-tools">
          <div className="img-editor-group">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => rotate(-90)} disabled={!img}>
              <FiRotateCcw /> Left
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => rotate(90)} disabled={!img}>
              <FiRotateCw /> Right
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={reset} disabled={!img || !edited}>
              <FiRefreshCw /> Reset
            </button>
          </div>
          <div className="img-editor-group">
            <span className="img-editor-label">Crop</span>
            {ASPECTS.map((a) => (
              <button
                key={a.label}
                type="button"
                className={`img-editor-chip ${aspect === a.value ? 'active' : ''}`}
                onClick={() => chooseAspect(a.value)}
                disabled={!img}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <div className="img-editor-footer">
          <button type="button" className="btn btn-secondary" onClick={onSkip} disabled={saving}>
            Use original
          </button>
          <button type="button" className="btn btn-primary" onClick={apply} disabled={!img || saving}>
            <FiCheck /> {saving ? 'Saving…' : (index + 1 < total ? 'Apply & next' : 'Apply & upload')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImageEditor;
