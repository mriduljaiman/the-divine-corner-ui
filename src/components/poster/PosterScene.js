// Draws a poster inside a room scene (wall template from Admin → Customise Display → Wall templates).
// Pure CSS: no room photos needed. A template may also carry its own wall photo (wallImage).
import { cloudinaryFill, cloudinaryWidth } from '../../utils/cloudinary';

export const POSTER_RATIO = 0.72; // width / height of an A-size print (incl. frame)

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function gridFor(n) {
  if (n <= 3) return { cols: n, rows: 1 };
  if (n === 4) return { cols: 2, rows: 2 };
  if (n <= 6) return { cols: 3, rows: 2 };
  if (n <= 8) return { cols: 4, rows: 2 };
  return { cols: 4, rows: Math.ceil(n / 4) };
}

/**
 * Positions of every piece in % of the scene (left/top/width; height follows the poster ratio).
 * ratio = scene width / height.
 */
export function layoutPieces(look, ratio) {
  const n = clamp(Number(look.frames) || 1, 1, 12);
  const hOf = (w) => (w * ratio) / POSTER_RATIO; // piece height in % of scene height
  const pieces = [];
  const layout = look.layout || 'hang';

  if (layout === 'hang') {
    let w = Number(look.artWidth) || 44;
    const top = Number(look.artTop) || 15;
    w = Math.min(w, ((78 - top) * POSTER_RATIO) / ratio);
    pieces.push({ left: 50 - w / 2, top, width: w, rot: 0 });
    return { pieces, n: 1 };
  }

  if (layout === 'table') {
    const tableTop = 72;
    let w = Number(look.artWidth) || 36;
    w = Math.min(w, ((tableTop - 8) * POSTER_RATIO) / ratio);
    const h = hOf(w);
    pieces.push({ left: 44 - w / 2, top: tableTop - h, width: w, rot: 0 });
    return { pieces, n: 1, tableTop };
  }

  if (layout === 'shelf') {
    const shelfTop = 68;
    const count = n;
    let w = Number(look.artWidth) ? Number(look.artWidth) / count : Math.min(30, 66 / count);
    w = Math.min(w, ((shelfTop - 8) * POSTER_RATIO) / ratio);
    const step = w * 0.86;
    const total = step * (count - 1) + w;
    const start = 50 - total / 2 - 4;
    for (let i = 0; i < count; i++) {
      const pw = i % 2 === 1 ? w * 0.84 : w;
      pieces.push({ left: start + i * step + (w - pw) / 2, top: shelfTop - hOf(pw), width: pw, rot: i % 2 === 0 ? -2.2 : 1.6, z: i % 2 === 1 ? 2 : 1 });
    }
    return { pieces, n: count, shelfTop };
  }

  // frames + stick: a grid on the wall
  const { cols, rows } = gridFor(n);
  const areaW = Number(look.artWidth) || (layout === 'stick' ? 82 : 78);
  const top = Number(look.artTop) || (layout === 'stick' ? 8 : 9);
  const maxH = (layout === 'stick' ? 72 : 60) - (top - 9);
  const gap = layout === 'stick' ? 3 : 4.5;
  let w = (areaW - (cols - 1) * gap) / cols;
  const fitH = rows * hOf(w) + (rows - 1) * gap * ratio;
  if (fitH > maxH) w = w * (maxH / fitH);
  const h = hOf(w);
  const vgap = gap * ratio;
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols);
    const inRow = Math.min(cols, n - r * cols);
    const rowW = inRow * w + (inRow - 1) * gap;
    const c = i % cols;
    pieces.push({
      left: 50 - rowW / 2 + c * (w + gap),
      top: top + r * (h + vgap),
      width: w,
      rot: layout === 'stick' ? [-1.6, 1.2, -0.6, 1.8, -1.2, 0.8][i % 6] : 0,
    });
  }
  return { pieces, n };
}

/**
 * Art for a product's wall template: frame 1 = first photo, frames 2..n = the admin's own frame photos
 * (when set; they win over "same photo in every frame"). Else the template's own rule over the photos.
 */
export function sceneArt(product, images = product?.images || []) {
  const look = product?.display || null;
  const frames = Number(look?.frames) || 1;
  const extra = (product?.frameImages || []).filter(Boolean).slice(0, Math.max(0, frames - 1));
  if (!look || !extra.length || !images[0]) return { look, art: images };
  return { look: { ...look, artMode: 'cycle' }, art: [images[0], ...extra] };
}

export default function PosterScene({ look, images = [], alt = '', ratio = 0.75, quality = 'card' }) {
  const layout = look?.layout || 'hang';
  const frameStyle = look?.frameStyle || (layout === 'stick' ? 'none' : 'black');
  const mat = !!look?.mat && frameStyle !== 'none';
  const showDecor = look?.decor !== false && !look?.wallImage;
  const { pieces, tableTop, shelfTop } = layoutPieces(look || {}, ratio);
  const list = images.filter(Boolean);
  const px = quality === 'large' ? 720 : quality === 'thumb' ? 160 : 320;

  const artFor = (i) => {
    if (list.length === 0) return null;
    const url = look?.artMode === 'same' ? list[0] : list[i % list.length];
    return cloudinaryFill(url, px, Math.round(px / 0.707));
  };

  const sceneStyle = {
    '--wall': look?.wall || '#ece3d8',
    '--decor': look?.decorColor || '#8d6e5a',
    aspectRatio: String(ratio),
    backgroundImage: look?.wallImage ? `url("${cloudinaryWidth(look.wallImage, quality === 'large' ? 1200 : 600)}")` : undefined,
  };

  const hang = layout === 'hang' && pieces[0];

  return (
    <div className={`scene lay-${layout} ${look?.wallImage ? 'has-photo' : ''}`} style={sceneStyle} role="img" aria-label={alt}>
      {!look?.wallImage && <div className="light" />}

      {/* floor / furniture behind the art */}
      {showDecor && (layout === 'hang' || layout === 'frames') && <div className="floor" />}

      {hang && (
        <svg className="string" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line x1="50" y1={hang.top - 8} x2={hang.left + hang.width * 0.22} y2={hang.top + 0.6} vectorEffect="non-scaling-stroke" />
          <line x1="50" y1={hang.top - 8} x2={hang.left + hang.width * 0.78} y2={hang.top + 0.6} vectorEffect="non-scaling-stroke" />
          <circle cx="50" cy={hang.top - 8} r="0.9" />
        </svg>
      )}

      {layout === 'table' && showDecor && (
        <>
          <div className="easel" style={{ left: `${pieces[0].left + pieces[0].width * 0.62}%`, top: `${tableTop - 12}%`, width: `${pieces[0].width * 0.06}%` }} />
        </>
      )}

      {pieces.map((p, i) => {
        const src = artFor(i);
        return (
          <div key={i} className={`piece fr-${frameStyle} ${mat ? 'mat' : ''}`}
            style={{
              left: `${p.left}%`, top: `${p.top}%`, width: `${p.width}%`,
              transform: p.rot ? `rotate(${p.rot}deg)` : undefined, zIndex: p.z || 1,
              '--pw': p.width,
            }}>
            <div className="opening">
              {src ? <img src={src} alt={i === 0 ? alt : ''} loading="lazy" decoding="async" draggable={false} />
                : <div className="blank" />}
            </div>
            {layout === 'stick' && (
              <>
                <span className="tape t1" />
                <span className="tape t2" />
              </>
            )}
          </div>
        );
      })}

      {/* furniture in front */}
      {showDecor && layout === 'hang' && (
        <div className="console">
          <div className="console-top" />
          <div className="vase"><i /><b /><b /><b /></div>
          <div className="books"><i /><i /><i /><i /></div>
        </div>
      )}
      {showDecor && layout === 'frames' && (
        <div className="sofa">
          <div className="sofa-back" />
          <div className="cushion c1" />
          <div className="cushion c2" />
          <div className="sofa-seat" />
          <div className="sofa-arm a1" />
          <div className="sofa-arm a2" />
        </div>
      )}
      {showDecor && layout === 'stick' && (
        <div className="desk">
          <div className="lamp"><i /><b /></div>
          <div className="mug" />
          <div className="desk-top" />
        </div>
      )}
      {layout === 'table' && (
        <div className="table" style={{ top: `${tableTop}%` }}>
          <div className="table-top" />
          {showDecor && <div className="plant on-table"><i /><i /><i /><i /><b /></div>}
          {showDecor && <div className="candle"><i /></div>}
        </div>
      )}
      {layout === 'shelf' && (
        <div className="shelf" style={{ top: `${shelfTop}%` }}>
          <div className="ledge" />
          {showDecor && <div className="plant on-shelf"><i /><i /><i /><i /><b /></div>}
        </div>
      )}

      <style jsx>{`
        .scene {
          position: relative; width: 100%; overflow: hidden; container-type: inline-size;
          background-color: var(--wall); background-size: cover; background-position: center;
          user-select: none;
        }
        .light {
          position: absolute; inset: 0; pointer-events: none;
          background:
            radial-gradient(120% 75% at 22% 0%, rgba(255, 255, 255, 0.5), transparent 60%),
            linear-gradient(to bottom, transparent 62%, rgba(60, 40, 20, 0.07));
        }
        .floor {
          position: absolute; left: 0; right: 0; bottom: 0; height: 9%;
          background: linear-gradient(to bottom, rgba(0, 0, 0, 0.12), transparent 18%), #c9b49a;
        }
        .floor::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 1.4cqw; background: #f6f1ea; opacity: 0.9; }

        .string { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; }
        .string line { stroke: #6b5b4e; stroke-width: 1; }
        .string circle { fill: #4a3d33; }

        .piece {
          position: absolute; box-sizing: border-box; aspect-ratio: ${POSTER_RATIO};
          padding: calc(var(--pw) * 0.045cqw);
          box-shadow: 0 calc(var(--pw) * 0.03cqw) calc(var(--pw) * 0.07cqw) rgba(30, 20, 10, 0.28),
            0 0.3cqw 0.6cqw rgba(30, 20, 10, 0.18);
          transform-origin: 50% 100%;
        }
        .fr-black { background: #1d1c1b; }
        .fr-white { background: #f7f6f3; box-shadow: inset 0 0 0 0.25cqw rgba(0,0,0,0.06), 0 calc(var(--pw) * 0.03cqw) calc(var(--pw) * 0.07cqw) rgba(30,20,10,0.22); }
        .fr-wood { background: linear-gradient(135deg, #7b4f2c, #b07d4f 45%, #6d4425); }
        .fr-gold { background: linear-gradient(135deg, #a9822c, #e9cf7c 45%, #9a7420); }
        .fr-none { padding: 0; box-shadow: 0 0.6cqw 1.2cqw rgba(30, 20, 10, 0.22); }
        .mat .opening { padding: calc(var(--pw) * 0.07cqw); background: #fbfaf7; box-shadow: inset 0 0 0.4cqw rgba(0,0,0,0.18); }
        .opening { width: 100%; height: 100%; box-sizing: border-box; overflow: hidden; background: #fff; }
        .opening img { display: block; width: 100%; height: 100%; object-fit: cover; }
        .blank { width: 100%; height: 100%; background: linear-gradient(135deg, #d9cbbb, #efe6dc); }

        .tape {
          position: absolute; width: 34%; height: 9%; top: -3%;
          background: rgba(240, 214, 160, 0.78); box-shadow: 0 0.2cqw 0.4cqw rgba(0,0,0,0.08);
        }
        .tape.t1 { left: -9%; transform: rotate(-32deg); }
        .tape.t2 { right: -9%; transform: rotate(32deg); background: rgba(196, 220, 214, 0.8); }

        /* console (hang) */
        .console { position: absolute; left: 22%; right: 22%; top: 80%; height: 20%; z-index: 3; }
        .console-top { position: absolute; left: 0; right: 0; top: 0; height: 3.4cqw; border-radius: 0.6cqw;
          background: linear-gradient(to bottom, #a77b55, #8a603c); box-shadow: 0 1cqw 1.6cqw rgba(0,0,0,0.18); }
        .vase { position: absolute; left: 8%; bottom: calc(100% - 0.2cqw); width: 7cqw; height: 11cqw; }
        .vase i { position: absolute; bottom: 0; left: 0; right: 0; height: 6cqw; border-radius: 45% 45% 30% 30%;
          background: linear-gradient(90deg, #e7ddd1, #fffaf3 40%, #d8ccbd); }
        .vase b { position: absolute; bottom: 5cqw; left: 48%; width: 0.35cqw; height: 7cqw; background: #6f7d5c; transform-origin: bottom; }
        .vase b:nth-of-type(1) { transform: rotate(-18deg); }
        .vase b:nth-of-type(3) { transform: rotate(16deg); height: 6cqw; }
        .vase b::after { content: ''; position: absolute; top: -1.4cqw; left: -1cqw; width: 2.4cqw; height: 1.6cqw; border-radius: 50%; background: #c98f6b; }
        .books { position: absolute; right: 10%; bottom: calc(100% - 0.2cqw); display: flex; align-items: flex-end; gap: 0.3cqw; }
        .books i { display: block; width: 2cqw; border-radius: 0.3cqw 0.3cqw 0 0; }
        .books i:nth-child(1) { height: 7cqw; background: #2f5d62; }
        .books i:nth-child(2) { height: 8.5cqw; background: #c8a46e; }
        .books i:nth-child(3) { height: 6.5cqw; background: #8c3b3b; }
        .books i:nth-child(4) { height: 7.6cqw; background: #5b6b8c; transform: rotate(10deg); transform-origin: bottom left; }

        /* sofa (frames) */
        .sofa { position: absolute; left: 10%; right: 10%; top: 72%; height: 26%; z-index: 3; }
        .sofa-back { position: absolute; left: 6%; right: 6%; top: 0; height: 55%; border-radius: 3cqw 3cqw 1cqw 1cqw; background: var(--decor); filter: brightness(1.05); }
        .sofa-seat { position: absolute; left: 3%; right: 3%; top: 45%; height: 32%; border-radius: 1.6cqw; background: var(--decor); box-shadow: 0 1.4cqw 2cqw rgba(0,0,0,0.2); }
        .sofa-arm { position: absolute; top: 28%; width: 9%; height: 52%; border-radius: 2cqw; background: var(--decor); filter: brightness(0.92); }
        .sofa-arm.a1 { left: 0; } .sofa-arm.a2 { right: 0; }
        .cushion { position: absolute; top: 18%; width: 16%; height: 34%; border-radius: 1.6cqw; }
        .cushion.c1 { left: 14%; background: #efe3cf; transform: rotate(-6deg); }
        .cushion.c2 { right: 14%; background: #c2786a; transform: rotate(5deg); }

        /* desk (stick) */
        .desk { position: absolute; left: 0; right: 0; top: 84%; bottom: 0; z-index: 3; }
        .desk-top { position: absolute; left: 0; right: 0; top: 0; bottom: 0; background: linear-gradient(to bottom, #d2b48c, #b8966b); box-shadow: 0 -0.6cqw 1.4cqw rgba(0,0,0,0.12); }
        .lamp { position: absolute; left: 9%; bottom: 100%; width: 14cqw; height: 18cqw; z-index: 1; }
        .lamp i { position: absolute; left: 0; top: 0; width: 13cqw; height: 6.5cqw; border-radius: 13cqw 13cqw 0 0; background: #2f4f4c; }
        .lamp b { position: absolute; left: 6cqw; top: 6cqw; width: 0.9cqw; height: 12cqw; background: #3b3b3b; }
        .lamp::after { content: ''; position: absolute; left: 3cqw; bottom: 0; width: 7cqw; height: 1.2cqw; border-radius: 1cqw; background: #3b3b3b; }
        .mug { position: absolute; right: 14%; bottom: 100%; width: 5cqw; height: 5.5cqw; border-radius: 0 0 1cqw 1cqw; background: #f4efe6; z-index: 1; box-shadow: inset -1cqw 0 0 rgba(0,0,0,0.05); }
        .mug::after { content: ''; position: absolute; right: -2cqw; top: 1cqw; width: 2.2cqw; height: 2.6cqw; border: 0.6cqw solid #f4efe6; border-left: none; border-radius: 0 2cqw 2cqw 0; }

        /* table */
        .table { position: absolute; left: 0; right: 0; bottom: 0; z-index: 3; }
        .table-top { position: absolute; left: -2%; right: -2%; top: 0; bottom: 0;
          background: linear-gradient(to bottom, #b58a62 0, #9b7049 3cqw, #7d5636 3.4cqw, #8d6443 100%); box-shadow: 0 -0.8cqw 2cqw rgba(0,0,0,0.1); }
        .easel { position: absolute; height: 14%; background: #5c4330; transform: rotate(14deg); transform-origin: top; z-index: 0; border-radius: 0.3cqw; }
        .candle { position: absolute; left: 13%; bottom: calc(100% - 1.6cqw); width: 4.6cqw; height: 7cqw; background: #f5efe4; border-radius: 0.6cqw; box-shadow: inset -0.8cqw 0 0 rgba(0,0,0,0.06); }
        .candle i { position: absolute; left: 1.6cqw; top: -2.4cqw; width: 1.4cqw; height: 2.2cqw; border-radius: 50% 50% 50% 50% / 65% 65% 35% 35%; background: radial-gradient(circle at 50% 70%, #fff6c9, #f5a524); }

        /* plant (table, shelf) */
        .plant { position: absolute; width: 12cqw; height: 18cqw; }
        .plant.on-table { right: 12%; bottom: calc(100% - 1.6cqw); }
        .plant.on-shelf { right: 15%; bottom: 100%; width: 9cqw; height: 13cqw; }
        .plant b { position: absolute; left: 18%; right: 18%; bottom: 0; height: 38%; background: #c06b4c; clip-path: polygon(0 0, 100% 0, 84% 100%, 16% 100%); }
        .plant i { position: absolute; bottom: 34%; left: 44%; width: 28%; height: 52%; border-radius: 50% 50% 50% 50% / 70% 70% 30% 30%; background: #4f7a52; transform-origin: 50% 100%; }
        .plant i:nth-child(1) { transform: rotate(-38deg); background: #5e8b5c; }
        .plant i:nth-child(2) { transform: rotate(-10deg); height: 60%; }
        .plant i:nth-child(3) { transform: rotate(18deg); background: #6c9a66; }
        .plant i:nth-child(4) { transform: rotate(44deg); height: 42%; }

        /* shelf */
        .shelf { position: absolute; left: 10%; right: 10%; height: 3cqw; z-index: 3; }
        .ledge { position: absolute; left: 0; right: 0; top: 0; height: 2.6cqw; border-radius: 0.4cqw;
          background: linear-gradient(to bottom, #f3eee7, #d9d0c3); box-shadow: 0 1.4cqw 1.8cqw rgba(0,0,0,0.16); }
      `}</style>
    </div>
  );
}
