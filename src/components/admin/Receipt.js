import { inr, fmtDate } from '../../utils/format';
import { billView } from '../../utils/pos';

/** Printable bill (works on 80mm thermal paper and on A4). */
export default function Receipt({ bill, site }) {
  if (!bill) return null;
  const { items, gross, discount, pointsOff } = billView(bill);
  const hasPoints = bill.loyaltyPointsEarned > 0 || bill.loyaltyPointsRedeemed > 0 || bill.loyaltyGiftPoints > 0;
  return (
    <div className="dc-receipt">
      <div className="r-center">
        <div className="r-logo">ॐ</div>
        <div className="r-shop">THE DIVINE CORNER</div>
        {site && <div className="r-small">{site}</div>}
      </div>
      <div className="r-rule" />
      <div className="r-meta">
        <div><span>Bill</span><b>{bill.billNumber}</b></div>
        <div><span>Date</span><b>{fmtDate(bill.billDate, true)}</b></div>
        {bill.customerName && <div><span>Customer</span><b>{bill.customerName}</b></div>}
        <div><span>Mobile</span><b>{bill.customerPhone}</b></div>
      </div>
      <div className="r-rule" />
      <table className="r-items">
        <thead>
          <tr><th>Item</th><th className="n">Qty</th><th className="n">Rate</th><th className="n">Amt</th></tr>
        </thead>
        <tbody>
          {items.map((i, idx) => (
            <tr key={idx}>
              <td>{i.productName}</td>
              <td className="n">{i.quantity}</td>
              <td className="n">{inr(i.rate)}</td>
              <td className="n">{inr(i.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="r-rule" />
      {(discount > 0 || pointsOff > 0) && <div className="r-line"><span>Total</span><span>{inr(gross)}</span></div>}
      {discount > 0 && <div className="r-line"><span>Discount</span><span>− {inr(discount)}</span></div>}
      {pointsOff > 0 && <div className="r-line"><span>The Divine Corner Points:-</span><span>{inr(pointsOff, { decimals: true })}</span></div>}
      <div className="r-line r-total"><span>TOTAL ({bill.totalQuantity} items)</span><span>{inr(bill.total)}</span></div>
      <div className="r-line"><span>Paid ({bill.paymentMethod})</span><span>{inr(bill.amountPaid)}</span></div>
      {Number(bill.advanceUsed) > 0 && <div className="r-line"><span>&nbsp;&nbsp;incl. from advance</span><span>{inr(bill.advanceUsed)}</span></div>}
      {Number(bill.oldDuePaid) > 0 && <div className="r-line"><span>Old due paid (extra)</span><span>{inr(bill.oldDuePaid)}</span></div>}
      {Number(bill.advanceAdded) > 0 && <div className="r-line"><span>Kept as advance (extra)</span><span>{inr(bill.advanceAdded)}</span></div>}
      {Number(bill.amountDue) > 0 && <div className="r-line r-due"><span>Balance due</span><span>{inr(bill.amountDue)}</span></div>}
      {hasPoints && !bill.voided && (
        <>
          <div className="r-rule" />
          <div className="r-center r-points">
            {bill.loyaltyGiftPoints > 0 && <div>🎁 Free gift: {bill.loyaltyGifts} ({bill.loyaltyGiftPoints} The Divine Corner Points)</div>}
            {bill.loyaltyPointsEarned > 0 && <div>+{bill.loyaltyPointsEarned} The Divine Corner Points earned</div>}
            {bill.loyaltyBalanceAfter != null && <div>The Divine Corner Points balance: <b>{bill.loyaltyBalanceAfter}</b></div>}
          </div>
        </>
      )}
      {bill.notes && <div className="r-notes">Note: {bill.notes}</div>}
      {bill.voided && <div className="r-void">VOID — {bill.voidReason}</div>}
      <div className="r-rule" />
      <div className="r-center r-small">Thank you! Visit again 🙏</div>

      <style jsx>{`
        .dc-receipt {
          width: 100%; max-width: 360px; margin: 0 auto; background: #fff; color: #111;
          font-family: 'Courier New', ui-monospace, monospace; font-size: 12.5px; line-height: 1.45; padding: 14px;
        }
        .r-center { text-align: center; }
        .r-logo { font-size: 22px; }
        .r-shop { font-weight: 800; font-size: 15px; letter-spacing: 0.08em; }
        .r-small { font-size: 11px; color: #444; }
        .r-rule { border-top: 1px dashed #999; margin: 8px 0; }
        .r-meta div { display: flex; justify-content: space-between; gap: 10px; }
        .r-meta span { color: #555; }
        .r-items { width: 100%; border-collapse: collapse; }
        .r-items th { text-align: left; font-size: 11px; color: #555; font-weight: 600; padding-bottom: 4px; }
        .r-items td { padding: 3px 0; vertical-align: top; }
        .r-items .n { text-align: right; white-space: nowrap; padding-left: 6px; }
        .r-line { display: flex; justify-content: space-between; padding: 2px 0; }
        .r-total { font-weight: 800; font-size: 14px; border-top: 1px solid #111; margin-top: 4px; padding-top: 6px; }
        .r-due { font-weight: 800; }
        .r-notes { margin-top: 6px; font-size: 11.5px; }
        .r-points { font-size: 12px; }
        .r-void { margin-top: 8px; text-align: center; font-weight: 800; color: #b91c1c; border: 2px solid #b91c1c; padding: 4px; }
        @media print {
          .dc-receipt { max-width: 80mm; padding: 0; font-size: 12px; }
        }
      `}</style>
    </div>
  );
}
