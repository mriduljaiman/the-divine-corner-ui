import { useCallback, useEffect, useRef, useState } from 'react';
import { FiSearch, FiDownload, FiEye, FiTrash2, FiInbox, FiRefreshCw, FiHardDrive, FiPhone, FiArchive } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { adminLayout } from '../../components/admin/AdminLayout';
import { uploadService } from '../../services/uploadService';
import { UPLOAD_TYPES, UPLOAD_STATUS, uploadType } from '../../config/uploadTypes';
import { publishNewUploads } from '../../utils/newUploads';
import { whatsappUrl } from '../../utils/pos';
import { apiError, fmtDate } from '../../utils/format';
import { fileSize, extOf, openFileUrl } from '../../utils/files';
import { showToast } from '../../utils/toast';

const TABS = [['', 'All'], ...Object.entries(UPLOAD_STATUS).map(([k, v]) => [k, v.label])];

const message = (u) => {
  const what = `${uploadType(u.type).label} (${u.uploadNo})`;
  if (u.status === 'READY') return `Hello ${u.customerName}, your ${what} is ready. – The Divine Corner`;
  return `Hello ${u.customerName}, we have received your files for ${what}. – The Divine Corner`;
};

export default function AdminUploads() {
  const [tab, setTab] = useState('NEW');
  const [type, setType] = useState('');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [working, setWorking] = useState(false);
  const request = useRef(0);

  const loadSummary = useCallback(() => uploadService.summary()
    .then(r => { setSummary(r.data); publishNewUploads(r.data.counts.NEW); }).catch(() => {}), []);

  const load = useCallback(async () => {
    const mine = ++request.current;   // a slow older answer must not replace a newer one
    setLoading(true);
    setError('');
    try {
      const r = await uploadService.list({ status: tab || undefined, type: type || undefined, q: q || undefined, page, size: 20 });
      if (mine === request.current) setData(r.data);
    } catch (err) {
      if (mine === request.current) setError(apiError(err, 'Could not load uploads'));
    } finally {
      if (mine === request.current) setLoading(false);
    }
  }, [tab, type, q, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadSummary(); }, [loadSummary]);
  useEffect(() => {
    const t = setTimeout(() => { setQ(text.trim()); setPage(0); }, 350);
    return () => clearTimeout(t);
  }, [text]);

  const refresh = () => { load(); loadSummary(); };

  const view = async (f) => {
    // open the tab right away (browsers block pop-ups opened after a network wait)
    const win = window.open('', '_blank');
    try {
      const url = await uploadService.adminUrl(f.id, 'VIEW');
      if (win) { win.opener = null; win.location.href = url; } else window.location.href = url;
    } catch (err) {
      win?.close();
      showToast.error(apiError(err, 'Could not open the file'));
    }
  };

  const download = async (id, kind) => {
    try { openFileUrl(await uploadService.adminUrl(id, kind)); } catch (err) { showToast.error(apiError(err, 'Could not download')); }
  };

  const changeStatus = async (u, status) => {
    try {
      const r = await uploadService.setStatus(u.id, status);
      setData(d => ({ ...d, content: d.content.map(x => (x.id === u.id ? r.data : x)) }));
      loadSummary();
      showToast.success(`${u.uploadNo}: ${UPLOAD_STATUS[status].label}`);
    } catch (err) {
      showToast.error(apiError(err, 'Could not change the status'));
    }
  };

  const confirmDelete = async () => {
    setWorking(true);
    try {
      await uploadService.remove(toDelete.id);
      showToast.success(`${toDelete.uploadNo} deleted`);
      setToDelete(null);
      if (data.content.length === 1 && page > 0) { setPage(page - 1); loadSummary(); } else refresh();
    } catch (err) {
      showToast.error(apiError(err, 'Could not delete'));
    } finally {
      setWorking(false);
    }
  };

  const list = data?.content || [];

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Customer Uploads</h1>
          <p>Files download exactly as the customer sent them, in original quality.</p>
        </div>
        <div className="adm-actions">
          {summary && <span className="au-disk"><FiHardDrive /> {fileSize(summary.usedBytes)} used · {fileSize(summary.freeBytes)} left</span>}
          <button type="button" className="adm-btn" onClick={refresh} disabled={loading}><FiRefreshCw /> Refresh</button>
        </div>
      </div>

      <div className="adm-chips" style={{ marginBottom: 14 }}>
        {TABS.map(([key, label]) => (
          <button key={key} type="button" className={`adm-chip ${tab === key ? 'active' : ''}`} aria-pressed={tab === key} onClick={() => { setTab(key); setPage(0); }}>
            {label}{key && summary?.counts[key] > 0 ? ` (${summary.counts[key]})` : ''}
          </button>
        ))}
      </div>
      <div className="adm-toolbar">
        <div className="adm-input-group grow"><FiSearch /><input className="adm-input" aria-label="Search uploads" placeholder="Name, mobile or upload number" value={text} onChange={e => setText(e.target.value)} /></div>
        <select className="adm-select" style={{ width: 'auto' }} aria-label="Product" value={type} onChange={e => { setType(e.target.value); setPage(0); }}>
          <option value="">All products</option>
          {UPLOAD_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>

      {error ? (
        <div className="adm-card adm-empty"><h3>{error}</h3><button type="button" className="adm-btn" onClick={load}><FiRefreshCw /> Retry</button></div>
      ) : !data ? (
        <div className="au-list">{[0, 1, 2].map(i => <div key={i} className="adm-skel" style={{ height: 170 }} />)}</div>
      ) : list.length === 0 ? (
        <div className="adm-card adm-empty"><FiInbox /><h3>No uploads here</h3><p>{q || type ? 'Try another search or product.' : 'Files sent from the website’s Upload page show up here.'}</p></div>
      ) : (
        <div className="au-list" style={{ opacity: loading ? 0.6 : 1 }}>
          {list.map(u => (
            <article key={u.id} className="adm-card au-card">
              <div className="au-head">
                <div>
                  <div className="au-title"><h2>{uploadType(u.type).label}</h2><span className={`adm-badge ${UPLOAD_STATUS[u.status].tone}`}>{UPLOAD_STATUS[u.status].label}</span></div>
                  <div className="adm-card-sub">{u.uploadNo} · {fmtDate(u.createdAt, true)}</div>
                </div>
                <select className="adm-select au-status" aria-label={`Status of ${u.uploadNo}`} value={u.status} onChange={e => changeStatus(u, e.target.value)}>
                  {Object.entries(UPLOAD_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>

              <dl className="au-facts">
                <div><dt>Customer</dt><dd>{u.customerName}</dd></div>
                <div><dt>Mobile</dt><dd><a href={`tel:+91${u.customerPhone}`}><FiPhone size={13} /> {u.customerPhone}</a></dd></div>
                <div><dt>Quantity</dt><dd>{u.quantity}</dd></div>
                <div><dt>Size</dt><dd>{u.size || 'Not given'}</dd></div>
              </dl>
              {u.note && <p className="au-note">{u.note}</p>}

              <ul className="au-files">
                {u.files.map(f => (
                  <li key={f.id}>
                    <span className="au-thumb">{f.thumb ? <img src={f.thumb} alt="" loading="lazy" /> : extOf(f.name)}</span>
                    <div className="au-file-main"><div className="adm-truncate" title={f.name}>{f.name}</div><small>{fileSize(f.size)}</small></div>
                    {f.viewable && <button type="button" className="adm-btn sm" onClick={() => view(f)}><FiEye /> Open</button>}
                    <button type="button" className="adm-btn sm" onClick={() => download(f.id, 'DOWNLOAD')} aria-label={`Download ${f.name}`}><FiDownload /> <span className="adm-hide-mobile">Download</span></button>
                  </li>
                ))}
              </ul>

              <div className="au-foot">
                {u.files.length > 1 && <button type="button" className="adm-btn primary sm" onClick={() => download(u.id, 'ZIP')}><FiArchive /> Download all ({fileSize(u.totalBytes)})</button>}
                <a className="adm-btn whatsapp sm" href={whatsappUrl(u.customerPhone, message(u))} target="_blank" rel="noopener noreferrer"><FaWhatsapp size={15} /> WhatsApp</a>
                <button type="button" className="adm-btn danger sm au-del" onClick={() => setToDelete(u)}><FiTrash2 /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {data?.totalPages > 1 && (
        <div className="au-pages">
          <button type="button" className="adm-btn sm" disabled={page === 0 || loading} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page + 1} of {data.totalPages}</span>
          <button type="button" className="adm-btn sm" disabled={data.last || loading} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}

      {toDelete && (
        <div className="adm-modal-backdrop" onClick={() => !working && setToDelete(null)}>
          <div className="adm-modal" role="dialog" aria-modal="true" aria-labelledby="au-del-title" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head"><h3 id="au-del-title">Delete {toDelete.uploadNo}?</h3></div>
            <div className="adm-modal-body">
              {toDelete.customerName}&apos;s {toDelete.files.length} file{toDelete.files.length === 1 ? '' : 's'} ({fileSize(toDelete.totalBytes)}) will be removed from the server for good. Download them first if you still need them.
            </div>
            <div className="adm-modal-foot">
              <button type="button" className="adm-btn" disabled={working} onClick={() => setToDelete(null)}>Keep</button>
              <button type="button" className="adm-btn danger" disabled={working} onClick={confirmDelete}><FiTrash2 /> {working ? 'Deleting…' : 'Delete files'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

AdminUploads.getLayout = adminLayout('Customer Uploads');
