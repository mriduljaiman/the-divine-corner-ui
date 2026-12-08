import { useEffect, useRef, useState } from 'react';
import { FiPrinter, FiGift, FiCheck, FiFileText } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import Receipt from './Receipt';
import { whatsappText, whatsappUrl } from '../../utils/pos';
import { billPdfFile, downloadFile } from '../../utils/billPdf';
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
  const [making, setMaking] = useState(false);
  const receiptRef = useRef(null);
  const site = typeof window !== 'undefined' ? window.location.origin : '';
  const host = site.replace(/^https?:\/\//, '');

  useEffect(() => { getLoyaltyRules().then(setRules).catch(() => {}); }, []);

  const print = () => window.print();
  const share = () => {
    window.open(whatsappUrl(bill.customerPhone, whatsappText(bill, site, rules)), '_blank', 'noopener');
  };

  // Bill as a PDF: on phones the share sheet opens (pick WhatsApp → customer); elsewhere it downloads
  // and the customer's WhatsApp chat opens so the file can be attached.
  const sharePdf = async () => {
    if (making) return;
    const el = receiptRef.current?.querySelector('.dc-receipt');
    if (!el) return;
    setMaking(true);
    try {
      const file = await billPdfFile(el, bill);
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: `Bill ${bill.billNumber}`, text: `The Divine Corner — Bill ${bill.billNumber}` });
        } catch (err) {
          if (err?.name !== 'AbortError') throw err;
        }
      } else {
        downloadFile(file);
        window.open(whatsappUrl(bill.customerPhone, `Namaste 🙏 Your bill ${bill.billNumber} from The Divine Corner is attached.`), '_blank', 'noopener');
        showToast.success('PDF downloaded — attach it in the WhatsApp chat');
      }
    } catch (err) {
      showToast.error('Could not make the PDF');
    } finally {
      setMaking(false);
    }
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
      <div className="adm-print-area" ref={receiptRef}>
        <Receipt bill={bill} site={host} />
      </div>
      <div className="adm-no-print" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
        <button type="button" className="adm-btn" onClick={print} style={{ flex: 1 }}><FiPrinter /> Print bill</button>
        <button type="button" className="adm-btn whatsapp" onClick={share} style={{ flex: 1 }}><FaWhatsapp size={18} /> WhatsApp bill</button>
        <button type="button" className="adm-btn whatsapp" onClick={sharePdf} disabled={making} style={{ flex: 1 }}>
          <FiFileText /> {making ? 'Making PDF…' : 'WhatsApp PDF'}
        </button>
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
