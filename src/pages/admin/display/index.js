// Admin → Customise Display: which categories have their own store design (poster store etc.)
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiSliders, FiExternalLink, FiPlus } from 'react-icons/fi';
import { adminLayout } from '../../../components/admin/AdminLayout';
import { adminService } from '../../../services/adminService';
import { categoryTree } from '../../../components/admin/ParentCategoryField';
import { showToast } from '../../../utils/toast';
import { apiError, fmtDate } from '../../../utils/format';
import { categoryPath } from '../../../utils/urls';

export default function DisplayList() {
  const router = useRouter();
  const [displays, setDisplays] = useState(null);
  const [cats, setCats] = useState([]);
  const [pick, setPick] = useState('');

  useEffect(() => {
    adminService.displays().then(r => setDisplays(r.data || [])).catch(err => { setDisplays([]); showToast.error(apiError(err)); });
    adminService.allCategories().then(r => {
      const list = r.data.content || [];
      setCats(list);
      const posters = list.find(c => /poster/i.test(c.name) && !c.parentId);
      if (posters) setPick(posters.id);
    }).catch(() => {});
  }, []);

  const has = new Set((displays || []).map(d => String(d.categoryId)));
  const catOf = (id) => cats.find(c => String(c.id) === String(id));

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Customise Display</h1>
          <p>Kisi category ka apna store design: running offer bar, nav bar, banners, sections, offers, popup aur wall templates. Sub categories bhi isi design me aati hain.</p>
        </div>
      </div>

      <div className="adm-card" style={{ marginBottom: 16 }}>
        <h2 className="adm-card-title" style={{ marginBottom: 10 }}>Nayi category ka design banao</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select className="adm-select" style={{ maxWidth: 360 }} value={pick} onChange={e => setPick(e.target.value)}>
            <option value="">— Category chuno —</option>
            {categoryTree(cats).map(c => (
              <option key={c.id} value={c.id}>{'— '.repeat(c.depth)}{c.name}{has.has(String(c.id)) ? ' ✓' : ''}</option>
            ))}
          </select>
          <button type="button" className="adm-btn primary" disabled={!pick} onClick={() => router.push(`/admin/display/${pick}`)}>
            <FiPlus /> {has.has(String(pick)) ? 'Edit design' : 'Set up design'}
          </button>
        </div>
      </div>

      {!displays ? <div className="adm-skel" style={{ height: 160 }} /> : displays.length === 0 ? (
        <div className="adm-card adm-empty">
          <FiSliders />
          <h3>Abhi koi design nahi</h3>
          <p>Upar Posters category chuno aur &quot;Set up design&quot; dabao — unke jaise offers ke saath shuru hoga.</p>
        </div>
      ) : (
        <div className="adm-grid adm-grid-3">
          {displays.map(d => {
            const c = catOf(d.categoryId);
            return (
              <div key={d.categoryId} className="adm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <b style={{ fontSize: '1.05rem' }}>{d.categoryName}</b>
                  <span className={`adm-badge ${d.enabled ? 'success' : 'danger'}`}>{d.enabled ? 'ON' : 'OFF'}</span>
                </div>
                <div className="adm-hint">
                  {(d.config?.templates || []).length} templates · {(d.config?.sections || []).length} sections ·
                  {' '}{d.config?.offers?.enabled ? `${(d.config.offers.tiers || []).length} offers` : 'offers off'}
                  {d.updatedAt ? ` · updated ${fmtDate(d.updatedAt)}` : ''}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                  <Link href={`/admin/display/${d.categoryId}`} className="adm-btn sm primary" style={{ flex: 1 }}><FiSliders /> Edit</Link>
                  {c && <a href={categoryPath(c)} target="_blank" rel="noreferrer" className="adm-btn sm"><FiExternalLink /> View</a>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

DisplayList.getLayout = adminLayout('Customise Display');
