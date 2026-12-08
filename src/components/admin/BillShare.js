import { useEffect, useState } from 'react';
import { FiPrinter, FiGift, FiCheck } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import Receipt from './Receipt';
import { whatsappText, whatsappUrl } from '../../utils/pos';
import { getLoyaltyRules, loyaltyMessageText } from '../../utils/loyalty';
import { adminService } from '../../services/adminService';
import { showToast } from '../../utils/toast';
import { apiError, fmtDate } from '../../utils/format';

/**
 * Receipt + Print / WhatsApp actions. The receipt is the only thing printed.
 * "TDC points" sends the customer their points balance on WhatsApp — once per bill
 * (the next bill for the same customer allows it again). `onBillChange` gets the updated bill.
 */
export default function BillShare({ bill, children, onBillChange }) {
  const [rules, setRules] = useState(null);
  const [sending, setSending] = useState(false);
  const site = typeof window !== 'undefined' ? window.location.origin : '';
  const host = site.replace(/^https?:\/\//, '');

  useEffect(() => { getLoyaltyRules().then(setRules).catch(() => {}); }, []);

  const print = () => window.print();
  const share = () => {
    window.open(whatsappUrl(bill.customerPhone, whatsappText(bill, site, rules)), '_blank', 'noopener');
  };

  const sendPoints = async () => {
    if (sending || bill.loyaltyMsgSentAt) return;
    // open the WhatsApp tab right away (browsers block pop-ups opened after a network wait)
    const win = window.open('', '_blank');
    setSending(true);
    try {
      const { data: account } = await adminService.loyaltyCustomer(bill.customerPhone);
      const url = whatsappUrl(bill.customerPhone, loyaltyMessageText(bill, account, rules, site));
      if (win) win.location.href = url; else window.open(url, '_blank', 'noopener');
      const { data } = await adminService.markLoyaltyMessage(bill.id);
      onBillChange?.(data);
      showToast.success('TDC points message opened in WhatsApp');
    } catch (err) {
      if (win) win.close();
      showToast.error(apiError(err, 'Could not prepare the points message'));
    } finally {
      setSending(false);
    }
  };

  const pointsOn = rules?.enabled && !bill.voided;

  return (
    <>
      <div className="adm-print-area">
        <Receipt bill={bill} site={host} />
      </div>
      <div className="adm-no-print" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
        <button type="button" className="adm-btn" onClick={print} style={{ flex: 1 }}><FiPrinter /> Print bill</button>
        <button type="button" className="adm-btn whatsapp" onClick={share} style={{ flex: 1 }}><FaWhatsapp size={18} /> WhatsApp bill</button>
        {pointsOn && (
          bill.loyaltyMsgSentAt ? (
            <button type="button" className="adm-btn" disabled style={{ flex: '1 1 100%' }} title={`Sent ${fmtDate(bill.loyaltyMsgSentAt, true)}`}>
              <FiCheck /> TDC points sent · {fmtDate(bill.loyaltyMsgSentAt, true)}
            </button>
          ) : (
            <button type="button" className="adm-btn whatsapp" onClick={sendPoints} disabled={sending} style={{ flex: '1 1 100%' }}>
              <FiGift /> {sending ? 'Opening…' : 'Send TDC points on WhatsApp'}
            </button>
          )
        )}
        {children}
      </div>
    </>
  );
}
