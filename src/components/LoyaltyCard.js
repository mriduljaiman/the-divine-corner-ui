// Customer's own TDC loyalty points, shown on the website profile.
import { useEffect, useState } from 'react';
import { authService } from '../services/authService';

const LABEL = {
  EARN: 'Earned',
  REDEEM: 'Used on a bill',
  GIFT: 'Free gift',
  EARN_REVERSED: 'Taken back (bill cancelled)',
  REDEEM_REFUNDED: 'Returned (bill cancelled)',
  ADJUST: 'Adjusted by shop',
};
const fmt = (n) => Number(n || 0).toLocaleString('en-IN');
const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function LoyaltyCard({ phoneKey }) {
  const [data, setData] = useState(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let alive = true;
    authService.myLoyalty().then(({ data: d }) => { if (alive) setData(d); }).catch(() => {});
    return () => { alive = false; };
  }, [phoneKey]);

  if (!data || !data.enabled) return null;
  const history = showAll ? data.history : data.history.slice(0, 5);

  return (
    <section className="tdc-points" aria-label={data.programName}>
      <div className="tdc-head">
        <div>
          <div className="tdc-name">🎁 {data.programName}</div>
          {data.phone
            ? <div className="tdc-sub">Mobile {data.phone} · har purchase pe {Number(data.earnPercent)}% points</div>
            : <div className="tdc-sub">Apna mobile number neeche Phone me daalo — shop pe usi number se points milte hain.</div>}
        </div>
        <div className="tdc-balance">
          <b>{fmt(data.balance)}</b>
          <span>points · worth {rupees(data.balanceValue)}</span>
        </div>
      </div>

      <p className="tdc-how">
        Shop pe bill banwate waqt apna number batao.{' '}
        {Number(data.redeemMinBill) > 0
          ? <>Aapki next shopping <b>{rupees(data.redeemMinBill)}</b> se upar hone par ye points bill me se minus ho jayenge</>
          : <>Next shopping pe ye points bill me se minus ho jayenge</>}
        , ya points se free gift le sakte ho.
      </p>

      {data.gifts.length > 0 && (
        <div className="tdc-gifts">
          {data.gifts.map(g => (
            <span key={g.id} className={`tdc-gift ${g.pointsCost <= data.balance ? 'ok' : ''}`}>{g.name} · {fmt(g.pointsCost)} pts</span>
          ))}
        </div>
      )}

      {history.length > 0 && (
        <ul className="tdc-history">
          {history.map((h, i) => (
            <li key={i}>
              <span>{LABEL[h.type] || h.type}{h.detail ? ` — ${h.detail}` : ''}<small>{(h.date || '').slice(0, 10)}</small></span>
              <b className={h.points < 0 ? 'neg' : 'pos'}>{h.points > 0 ? '+' : ''}{fmt(h.points)}</b>
            </li>
          ))}
        </ul>
      )}
      {data.history.length > 5 && (
        <button type="button" className="tdc-more" onClick={() => setShowAll(v => !v)}>{showAll ? 'Show less' : 'Show all'}</button>
      )}

      <style jsx>{`
        .tdc-points { margin: 0 0 24px; padding: 18px; border-radius: 14px; border: 1.5px solid #f3d38a; background: #fffaf0; color: #3b2a07; }
        .tdc-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
        .tdc-name { font-weight: 800; font-size: 1.05rem; }
        .tdc-sub { font-size: 0.85rem; color: #6b5a33; margin-top: 2px; }
        .tdc-balance { text-align: right; display: flex; flex-direction: column; }
        .tdc-balance b { font-size: 1.8rem; line-height: 1.1; }
        .tdc-balance span { font-size: 0.82rem; color: #6b5a33; }
        .tdc-how { font-size: 0.88rem; margin: 12px 0 0; }
        .tdc-gifts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
        .tdc-gift { font-size: 0.8rem; padding: 4px 10px; border-radius: 999px; background: #fff; border: 1px solid #ead9b0; color: #6b5a33; }
        .tdc-gift.ok { border-color: #16a34a; color: #166534; }
        .tdc-history { list-style: none; padding: 0; margin: 14px 0 0; border-top: 1px dashed #ead9b0; }
        .tdc-history li { display: flex; justify-content: space-between; gap: 10px; padding: 7px 0; border-bottom: 1px dashed #f0e4c4; font-size: 0.88rem; }
        .tdc-history small { display: block; color: #8a7a55; font-size: 0.75rem; }
        .tdc-history .pos { color: #166534; }
        .tdc-history .neg { color: #b91c1c; }
        .tdc-more { margin-top: 8px; background: none; border: none; color: #92400e; font-weight: 700; cursor: pointer; padding: 0; }
        @media (prefers-color-scheme: dark) {
          .tdc-points { background: #2a2210; border-color: #6b5420; color: #f5e7c4; }
          .tdc-sub, .tdc-balance span, .tdc-history small { color: #cbb98a; }
          .tdc-gift { background: #1f1a0d; border-color: #6b5420; color: #e5d3a3; }
        }
      `}</style>
    </section>
  );
}
