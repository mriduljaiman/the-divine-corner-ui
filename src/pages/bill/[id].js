import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { FiDownload, FiShoppingBag } from 'react-icons/fi';
import api from '../../services/api';
import Seo from '../../components/Seo';
import Receipt from '../../components/admin/Receipt';
import { billPdfFile, downloadFile } from '../../utils/billPdf';

/**
 * The customer's bill, opened from the link in the WhatsApp bill message.
 * Shows only this one bill (as it is now). Back goes to the shop's home page.
 */
export default function CustomerBill() {
  const router = useRouter();
  const { id } = router.query;
  const [bill, setBill] = useState(null);
  const [error, setError] = useState('');
  const [making, setMaking] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!id) return;
    api.get(`/public/bills/${encodeURIComponent(id)}`)
      .then(({ data }) => setBill(data))
      .catch(() => setError('Bill not found. Please check the link.'));
  }, [id]);

  // Opened straight from WhatsApp there is no page to go back to: put the home page behind this one.
  useEffect(() => {
    if (!id || typeof window === 'undefined') return;
    const fromOurSite = document.referrer && document.referrer.startsWith(window.location.origin);
    if (fromOurSite || window.history.state?.billHome) return;
    const here = window.location.pathname + window.location.search;
    window.history.replaceState({ ...window.history.state, as: '/', url: '/' }, '', '/');
    window.history.pushState({ ...window.history.state, billHome: true, as: here, url: `/bill/[id]?id=${encodeURIComponent(id)}` }, '', here);
  }, [id]);

  const download = async () => {
    const el = ref.current?.querySelector('.dc-receipt');
    if (!el || making) return;
    setMaking(true);
    try {
      downloadFile(await billPdfFile(el, bill));
    } finally {
      setMaking(false);
    }
  };

  return (
    <>
      <Seo title={bill ? `Bill ${bill.billNumber} · The Divine Corner` : 'Your bill · The Divine Corner'} noindex />
      <div className="bill-page">
        {!bill && !error && <p className="bill-msg">Loading your bill…</p>}
        {error && <p className="bill-msg">{error}</p>}
        {bill && (
          <>
            <div className="bill-card" ref={ref}>
              <Receipt bill={bill} site="thedivinecorner.in" />
            </div>
            <div className="bill-actions">
              <button type="button" className="bill-btn" onClick={download} disabled={making}>
                <FiDownload /> {making ? 'Preparing PDF…' : 'Download PDF'}
              </button>
              <Link href="/" className="bill-btn primary"><FiShoppingBag /> Shop at The Divine Corner</Link>
            </div>
          </>
        )}
        {error && <div className="bill-actions"><Link href="/" className="bill-btn primary"><FiShoppingBag /> Go to The Divine Corner</Link></div>}
      </div>
      <style jsx>{`
        .bill-page { max-width: 420px; margin: 0 auto; padding: 20px 12px 40px; }
        .bill-card { background: #fff; border: 1px solid #eee; border-radius: 12px; box-shadow: 0 2px 12px rgba(0,0,0,.06); }
        .bill-msg { text-align: center; padding: 40px 0; color: #555; }
        .bill-actions { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
        .bill-actions :global(.bill-btn) {
          display: flex; align-items: center; justify-content: center; gap: 8px; padding: 12px 16px; border-radius: 10px;
          border: 1px solid #ddd; background: #fff; color: #222; font-weight: 600; font-size: 15px; cursor: pointer; text-decoration: none;
        }
        .bill-actions :global(.bill-btn.primary) { background: #b45309; border-color: #b45309; color: #fff; }
        .bill-actions :global(.bill-btn:disabled) { opacity: .6; }
      `}</style>
    </>
  );
}
