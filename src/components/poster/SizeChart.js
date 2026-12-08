// Size comparison drawn to scale (or the admin's own size chart picture).
import { PAPER_SIZES } from '../../utils/display';
import { cloudinaryWidth } from '../../utils/cloudinary';

const parse = (name) => {
  const key = String(name || '').trim().toUpperCase().replace(/\s+/g, '');
  if (PAPER_SIZES[key]) return PAPER_SIZES[key];
  const m = key.match(/^(\d+(?:\.\d+)?)[X×*](\d+(?:\.\d+)?)/);
  if (m) return { w: Number(m[1]), h: Number(m[2]) };
  return null;
};

export default function SizeChart({ chart, sizes = [], ratio = 1, compact = false }) {
  if (chart?.image) {
    return (
      <div className="sc-img" style={{ aspectRatio: String(ratio) }}>
        <img src={cloudinaryWidth(chart.image, 900)} alt="Size chart" loading="lazy" />
        <style jsx>{`
          .sc-img { width: 100%; background: #fff; display: grid; place-items: center; }
          .sc-img img { max-width: 100%; max-height: 100%; object-fit: contain; }
        `}</style>
      </div>
    );
  }

  const wanted = (sizes.length ? sizes : chart?.sizes || ['A3', 'A4', 'A5', 'A6']);
  const items = wanted.map(n => ({ name: n, d: parse(n) })).filter(x => x.d);
  if (items.length === 0) return null;

  return (
    <div className={`sc ${compact ? 'compact' : ''}`} style={{ aspectRatio: String(ratio) }}>
      <div className="sc-title">Size guide</div>
      <div className="sc-row">
        {items.map(({ name, d }) => (
          <div key={name} className="sc-item" style={{ flex: `${d.w} 1 0` }}>
            <div className="sc-sheet" style={{ aspectRatio: `${d.w} / ${d.h}` }}>
              <span>{name}</span>
            </div>
            <small>{d.w}&quot; × {d.h}&quot;</small>
            <small className="cm">{(d.w * 2.54).toFixed(1)} × {(d.h * 2.54).toFixed(1)} cm</small>
          </div>
        ))}
      </div>
      {chart?.note && !compact && <p className="sc-note">{chart.note}</p>}
      <style jsx>{`
        .sc { width: 100%; box-sizing: border-box; background: linear-gradient(#fbf8f3, #f2ece3); padding: 6% 5% 5%;
          display: flex; flex-direction: column; container-type: inline-size; }
        .sc-title { font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; font-size: 3.4cqw; color: #5a3b26; text-align: center; margin-bottom: 3%; }
        .sc-row { flex: 1; display: flex; align-items: flex-end; justify-content: center; gap: 3%; min-height: 0; }
        .sc-item { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; min-width: 0; }
        .sc-sheet { width: 100%; background: #fff; border: 0.4cqw solid #3b2a20; border-radius: 0.6cqw;
          box-shadow: 0.8cqw 0.8cqw 0 rgba(122, 46, 58, 0.18); display: grid; place-items: center; box-sizing: border-box; }
        .sc-sheet span { font-weight: 800; font-size: 4cqw; color: #7a2e3a; }
        small { font-size: 2.4cqw; color: #5b4a3e; margin-top: 1.4cqw; white-space: nowrap; }
        small.cm { margin-top: 0.2cqw; color: #8a776a; }
        .sc-note { font-size: 2.3cqw; color: #7a6a5e; text-align: center; margin: 3% 0 0; }
        .compact .sc-title { font-size: 6cqw; }
        .compact small { display: none; }
      `}</style>
    </div>
  );
}
