// Admin → Customise Display → one category: every storefront setting of the poster store.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiSave, FiExternalLink, FiArrowLeft, FiTrash2, FiRotateCcw, FiZap } from 'react-icons/fi';
import QuickSetup from '../../../components/admin/display/QuickSetup';
import { adminLayout } from '../../../components/admin/AdminLayout';
import { adminService } from '../../../services/adminService';
import { categoryTree } from '../../../components/admin/ParentCategoryField';
import { ThemeTab, BarTab, NavTab, BannersTab, HomeTab, OffersTab, PopupTab, TemplatesTab, ProductTab } from '../../../components/admin/display/Tabs';
import { withDefaults, defaultDisplay, forgetDisplays, newId } from '../../../utils/display';
import { showToast } from '../../../utils/toast';
import { apiError } from '../../../utils/format';
import { categoryPath } from '../../../utils/urls';

const TABS = [
  ['theme', 'Look & ON/OFF'],
  ['bar', 'Running bar'],
  ['nav', 'Nav bar'],
  ['banners', 'Banners'],
  ['home', 'Home sections'],
  ['offers', 'Offers'],
  ['popup', 'Popup'],
  ['templates', 'Wall templates'],
  ['product', 'Product page'],
];

// templates/sections need a stable id so typing in them never loses focus
const withIds = (cfg) => ({
  ...cfg,
  templates: (cfg.templates || []).map(t => (t.id ? t : { ...t, id: newId('tpl') })),
  sections: (cfg.sections || []).map(s => (s.id ? s : { ...s, id: newId('sec') })),
  banners: { ...cfg.banners, slides: (cfg.banners?.slides || []).map(s => (s.id ? s : { ...s, id: newId('slide') })) },
});

export default function DisplayEditor() {
  const router = useRouter();
  const { categoryId } = router.query;
  const [category, setCategory] = useState(null);
  const [cats, setCats] = useState([]);
  const [cfg, setCfg] = useState(null);
  const [enabled, setEnabled] = useState(true);
  const [isNew, setIsNew] = useState(false);
  const [saved, setSaved] = useState('');
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState('theme');
  const [sampleImages, setSampleImages] = useState([]);
  const [setupOpen, setSetupOpen] = useState(false);

  useEffect(() => {
    if (!categoryId) return;
    Promise.all([adminService.display(categoryId), adminService.allCategories()])
      .then(([d, c]) => {
        const list = c.data.content || [];
        setCats(list);
        const cat = list.find(x => String(x.id) === String(categoryId)) || { id: categoryId, name: d.data.categoryName };
        setCategory(cat);
        const fresh = !d.data.config;
        const next = withIds(fresh ? defaultDisplay(cat.name) : withDefaults(d.data.config, cat.name));
        setIsNew(fresh);
        setEnabled(fresh ? true : !!d.data.enabled);
        setCfg(next);
        setSaved(fresh ? '' : JSON.stringify({ e: !!d.data.enabled, c: next }));
      })
      .catch(err => { showToast.error(apiError(err)); router.replace('/admin/display'); });
    // photos of a real product of this category for the template previews
    adminService.searchProducts({ categoryId, size: 5 })
      .then(r => {
        const withImgs = (r.data?.content || []).find(p => (p.images || []).length > 0);
        setSampleImages(withImgs ? withImgs.images : []);
      })
      .catch(() => {});
  }, [categoryId]);

  const dirty = cfg && JSON.stringify({ e: enabled, c: cfg }) !== saved;

  // warn before leaving with unsaved changes
  useEffect(() => {
    const beforeUnload = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);

  const subcats = useMemo(() => {
    if (!category) return [];
    const under = new Set();
    const add = (id) => cats.filter(c => c.parentId === id).forEach(c => { under.add(c.id); add(c.id); });
    add(category.id);
    const tree = categoryTree(cats);
    const own = tree.find(c => c.id === category.id)?.depth || 0;
    return tree.filter(c => under.has(c.id)).map(c => ({ ...c, depth: Math.max(0, c.depth - own - 1) }));
  }, [cats, category]);

  if (!cfg || !category) return <div className="adm-skel" style={{ height: 400 }} />;
  const cfgState = cfg;

  const patch = (key, p) => setCfg(prev => ({ ...prev, [key]: { ...prev[key], ...p } }));
  const setTop = (key, value) => setCfg(prev => ({ ...prev, [key]: value }));
  const display = { categoryId: category.id, categoryName: category.name };

  const save = async (override) => {
    const cfg = override && override.templates ? override : cfgState; // eslint-disable-line no-shadow
    // simple checks the server also makes
    const keys = cfg.templates.map(t => t.key);
    if (keys.some(k => !/^[a-z0-9][a-z0-9_-]{0,39}$/.test(k || ''))) { setTab('templates'); showToast.error('Template key me sirf chhote letters, number, - aur _'); return; }
    if (new Set(keys).size !== keys.length) { setTab('templates'); showToast.error('Do templates ki key same hai'); return; }
    if ((cfg.offers.tiers || []).some(t => !(t.buy >= 1) || !(t.get >= 1))) { setTab('offers'); showToast.error('Har offer me Buy aur Get 1 ya zyada hona chahiye'); return; }
    setSaving(true);
    try {
      const { data } = await adminService.saveDisplay(category.id, override ? true : enabled, cfg);
      const next = withIds(withDefaults(data.config, category.name));
      setCfg(next);
      setSaved(JSON.stringify({ e: !!data.enabled, c: next }));
      setEnabled(!!data.enabled);
      setIsNew(false);
      forgetDisplays();
      showToast.success('Saved — website pe 1–2 minute me dikhega');
    } catch (err) {
      showToast.error(apiError(err, 'Save nahi hua'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirm(`${category.name} ka poora design delete karna hai? Offers bhi band ho jayenge.`)) return;
    try {
      await adminService.deleteDisplay(category.id);
      forgetDisplays();
      showToast.success('Design removed');
      setSaved(JSON.stringify({ e: enabled, c: cfg }));
      router.push('/admin/display');
    } catch (err) {
      showToast.error(apiError(err));
    }
  };

  const reset = () => {
    if (!confirm('Saari settings default (starting) pe wapas karni hain? Save dabane tak kuch nahi badlega.')) return;
    setCfg(withIds(defaultDisplay(category.name)));
  };

  const props = { cfg, patch, setTop, subcats, categories: cats, display, ownerName: category.name, sampleImages, enabled, setEnabled };

  return (
    <div className="dx">
      <div className="adm-page-head">
        <div>
          <Link href="/admin/display" className="adm-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><FiArrowLeft /> Customise Display</Link>
          <h1 style={{ marginTop: 4 }}>{category.name} — store design</h1>
          <p>{isNew ? 'Naya design — default settings bhari hain, dekh ke Save dabao.' : enabled ? 'ON — website pe dikh raha hai' : 'OFF — website pe normal page'}</p>
        </div>
        <div className="adm-actions">
          <a href={categoryPath(category)} target="_blank" rel="noreferrer" className="adm-btn"><FiExternalLink /> View page</a>
          <button type="button" className="adm-btn primary" onClick={() => setSetupOpen(true)}><FiZap /> One-click setup</button>
          <button type="button" className="adm-btn ghost" onClick={reset}><FiRotateCcw /> Defaults</button>
          {!isNew && <button type="button" className="adm-btn danger" onClick={remove}><FiTrash2 /></button>}
        </div>
      </div>

      <div className="dx-tabs">
        <div className="adm-tabs" role="tablist">
          {TABS.map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={`adm-tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
      </div>

      {setupOpen && (
        <QuickSetup cfg={cfg} category={category} categories={cats}
          onClose={() => setSetupOpen(false)}
          onApply={async (next) => {
            setCfg(next);
            await save(next);
            // the new sub categories show up in the Nav / Offers tabs
            adminService.allCategories().then(c => setCats(c.data.content || [])).catch(() => {});
          }} />
      )}

      {tab === 'theme' && <ThemeTab {...props} />}
      {tab === 'bar' && <BarTab {...props} />}
      {tab === 'nav' && <NavTab {...props} />}
      {tab === 'banners' && <BannersTab {...props} />}
      {tab === 'home' && <HomeTab {...props} />}
      {tab === 'offers' && <OffersTab {...props} />}
      {tab === 'popup' && <PopupTab {...props} />}
      {tab === 'templates' && <TemplatesTab {...props} />}
      {tab === 'product' && <ProductTab {...props} />}

      <div className={`dx-save ${dirty || isNew ? 'show' : ''}`}>
        <span>{isNew ? 'Naya design abhi save nahi hua' : dirty ? 'Changes save nahi hue' : 'Saved'}</span>
        <button type="button" className="adm-btn primary" onClick={() => save()} disabled={saving || (!dirty && !isNew)}>
          <FiSave /> {saving ? 'Saving…' : 'Save'}
        </button>
      </div>

      <style jsx>{`
        .dx { padding-bottom: 90px; }
        .dx-tabs { overflow-x: auto; margin-bottom: 16px; scrollbar-width: none; }
        .dx-tabs::-webkit-scrollbar { display: none; }
        .dx-tabs :global(.adm-tabs) { flex-wrap: nowrap; }
        .dx-tabs :global(.adm-tab) { white-space: nowrap; }
        .dx-save { position: fixed; left: 50%; bottom: 18px; transform: translate(-50%, 140%); z-index: 60; display: flex; gap: 14px; align-items: center;
          background: #1f2333; color: #fff; padding: 10px 10px 10px 18px; border-radius: 16px; box-shadow: 0 14px 34px rgba(0,0,0,0.3);
          transition: transform 0.2s; font-size: 0.88rem; font-weight: 600; max-width: calc(100vw - 24px); }
        .dx-save.show { transform: translate(-50%, 0); }
        @media (max-width: 900px) { .dx-save { bottom: calc(76px + env(safe-area-inset-bottom)); } }
      `}</style>
    </div>
  );
}

DisplayEditor.getLayout = adminLayout('Customise Display');
