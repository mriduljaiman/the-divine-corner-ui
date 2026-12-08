// The poster store: /category/<posters> and its sub categories, laid out by Admin → Customise Display.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import ProductCard from '../ProductCard';
import PromoPopup from './PromoPopup';
import {
  themeVars, PosterNav, BannerSlider, NoticeBar, OfferCards, TrustCards, ProductRail,
} from './PosterBlocks';
import { usePosterDisplay, useCategories } from './usePoster';
import { withDefaults, hasProducts } from '../../utils/display';
import { categoryPath } from '../../utils/urls';
import { productService } from '../../services/productService';
import { cloudinaryPad } from '../../utils/cloudinary';

const PAGE = 24;
const SORTS = [
  ['newest', 'Newest first'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['name', 'Name A–Z'],
];

/** Products of one home section (also used server-side via the same query string). */
export function sectionQuery(section, ownerId) {
  const limit = Math.max(1, Math.min(40, Number(section.limit) || 12));
  const cat = section.source === 'category' && section.categoryId ? section.categoryId : ownerId;
  const sort = section.source === 'price_low' ? 'price_asc' : section.sort || 'newest';
  const size = section.source === 'featured' ? 100 : limit;
  return `/products/search?categoryId=${cat}&size=${size}&sort=${sort}`;
}

/** Cache key of a section's products: changes when its product source changes. */
export const sectionKey = (s) => [s.id, s.source, s.categoryId || '', s.limit, s.sort || ''].join('|');

export function pickSectionProducts(section, list) {
  const limit = Math.max(1, Math.min(40, Number(section.limit) || 12));
  const items = section.source === 'featured' ? list.filter(p => p.featured) : list;
  return items.slice(0, limit);
}

export default function PosterStore({ category, initialDisplay, categories: initialCats, sectionProducts: initialSections, products: initialProducts, total: initialTotal }) {
  const displayLive = usePosterDisplay(initialDisplay, category.id);
  const display = displayLive || initialDisplay;
  const config = useMemo(() => withDefaults(display?.config, display?.categoryName), [display]);
  const categories = useCategories(initialCats);
  const isRoot = String(display?.categoryId) === String(category.id);
  const ownerId = display?.categoryId;

  const [sections, setSections] = useState(initialSections || {});
  const [products, setProducts] = useState(initialProducts || []);
  const [total, setTotal] = useState(initialTotal || 0);
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);

  const subcats = categories.filter(c => String(c.parentId || '') === String(category.id) && hasProducts(c));

  // Settings changed since the page was built: load the section products again
  const sectionsKey = (config.sections || []).filter(s => s.enabled !== false).map(sectionKey).join(',');
  useEffect(() => {
    if (!isRoot || !ownerId) return;
    const missing = (config.sections || []).filter(s => s.enabled !== false && !sections[sectionKey(s)]);
    if (missing.length === 0) return;
    Promise.all(missing.map(s => productService.raw(sectionQuery(s, ownerId))
      .then(r => [sectionKey(s), pickSectionProducts(s, r.data?.content || [])])
      .catch(() => [sectionKey(s), []])))
      .then(pairs => setSections(prev => ({ ...prev, ...Object.fromEntries(pairs) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionsKey, isRoot, ownerId]);

  // product grid: sort + load more
  const loadGrid = async (nextSort, nextPage) => {
    setLoading(true);
    try {
      const r = await productService.searchProducts({ categoryId: category.id, page: nextPage, size: PAGE, sort: nextSort });
      const list = r.data?.content || [];
      setProducts(prev => (nextPage === 0 ? list : [...prev, ...list]));
      setTotal(r.data?.totalElements || 0);
      setPage(nextPage);
    } catch {
      /* keep what we have */
    } finally {
      setLoading(false);
    }
  };

  const changeSort = (s) => { setSort(s); loadGrid(s, 0); };
  const showGrid = !isRoot || config.showAllGrid !== false;
  const visibleSections = isRoot ? (config.sections || []).filter(s => s.enabled !== false) : [];

  const viewAllFor = (s) => {
    if (s.viewAllLink) return s.viewAllLink;
    if (s.source === 'category' && s.categoryId) {
      const c = categories.find(x => String(x.id) === String(s.categoryId));
      return c ? categoryPath(c) : '#all';
    }
    return '#all';
  };

  const parent = categories.find(c => String(c.id) === String(category.parentId));

  return (
    <div className="ps" style={themeVars(config.theme)}>
      <PosterNav display={{ ...display, config }} categories={categories} />

      {isRoot && <BannerSlider banners={config.banners} />}
      <NoticeBar notice={config.notice} />

      {!isRoot && (
        <header className="ps-head">
          <nav className="ps-crumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link> / {parent && <><Link href={categoryPath(parent)}>{parent.name}</Link> / </>}<span>{category.name}</span>
          </nav>
          <h1>{category.name}</h1>
          {category.description && <p>{category.description}</p>}
        </header>
      )}
      {isRoot && (
        <h1 className="ps-h1">{category.name}{config.theme?.tagline ? <small>{config.theme.tagline}</small> : null}</h1>
      )}

      {(isRoot ? config.showSubcategoryTiles !== false : true) && subcats.length > 0 && (
        <div className="ps-tiles">
          {subcats.map(c => (
            <Link key={c.id} href={categoryPath(c)} className="ps-tile">
              <span className="ps-tile-img">
                {c.imageUrl ? <img src={cloudinaryPad(c.imageUrl, 200, 200)} alt="" loading="lazy" /> : <span>{c.icon || '🖼️'}</span>}
              </span>
              <span className="ps-tile-name">{c.name}</span>
            </Link>
          ))}
        </div>
      )}

      {isRoot && (
        <div className="ps-pad">
          <OfferCards config={config} />
        </div>
      )}

      {visibleSections.map(s => (
        <ProductRail key={s.id} section={s} products={sections[sectionKey(s)]} viewAllHref={viewAllFor(s)} />
      ))}

      {showGrid && (
        <section className="ps-grid" id="all">
          <div className="ps-grid-head">
            <h2>{isRoot ? `All ${category.name}` : `${total || products.length} designs`}</h2>
            <label className="ps-sort">
              <span>Sort</span>
              <select value={sort} onChange={e => changeSort(e.target.value)}>
                {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </div>
          {products.length > 0 ? (
            <div className="meesho-grid">
              {products.map(p => <ProductCard key={p.id} product={p} />)}
            </div>
          ) : (
            <p className="ps-empty">{loading ? 'Loading…' : 'New designs are on the way.'}</p>
          )}
          {products.length < total && (
            <div className="ps-more">
              <button type="button" onClick={() => loadGrid(sort, page + 1)} disabled={loading}>
                {loading ? 'Loading…' : `Load more (${total - products.length} left)`}
              </button>
            </div>
          )}
        </section>
      )}

      {!isRoot && (
        <div className="ps-pad">
          <OfferCards config={config} />
        </div>
      )}

      <TrustCards trust={config.trust} />
      <PromoPopup page="category" categoryId={category.id} />

      <style jsx>{`
        .ps { background: var(--pz-bg); color: var(--pz-text); padding-bottom: 24px; }
        .ps :global(.meesho-add-btn) { background: var(--pz-text); }
        .ps-h1 { font-family: var(--pz-head); text-align: center; font-size: 1.9rem; margin: 18px 12px 6px; color: var(--pz-text); }
        .ps-h1 small { display: block; font-family: system-ui, sans-serif; font-size: 0.85rem; font-weight: 500; color: #7a6f68; margin-top: 4px; letter-spacing: 0.04em; }
        .ps-head { max-width: 1280px; margin: 0 auto; padding: 14px 12px 4px; }
        .ps-crumbs { font-size: 0.8rem; color: #7a6f68; }
        .ps-crumbs :global(a) { color: var(--pz-accent); }
        .ps-head h1 { font-family: var(--pz-head); font-size: 1.8rem; margin: 6px 0 4px; }
        .ps-head p { color: #6b625c; margin: 0; font-size: 0.9rem; }
        .ps-pad { max-width: 1280px; margin: 0 auto; padding: 14px 12px 0; }
        .ps-tiles { display: flex; gap: 12px; overflow-x: auto; padding: 14px 12px 4px; max-width: 1280px; margin: 0 auto; scrollbar-width: none; }
        .ps-tiles::-webkit-scrollbar { display: none; }
        .ps-tiles :global(.ps-tile) { flex: 0 0 auto; width: 84px; text-align: center; text-decoration: none; color: var(--pz-text); }
        .ps-tile-img { display: grid; place-items: center; width: 72px; height: 72px; margin: 0 auto 6px; border-radius: 50%; overflow: hidden;
          background: #fff; border: 2px solid color-mix(in srgb, var(--pz-accent) 30%, #fff); font-size: 1.7rem; }
        .ps-tile-img img { width: 100%; height: 100%; object-fit: cover; }
        .ps-tile-name { font-size: 0.78rem; font-weight: 600; display: block; line-height: 1.2; }
        .ps-grid { max-width: 1280px; margin: 0 auto; padding: 22px 0 0; scroll-margin-top: 120px; }
        .ps-grid-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 12px 12px; flex-wrap: wrap; }
        .ps-grid-head h2 { font-family: var(--pz-head); font-size: 1.35rem; margin: 0; }
        .ps-sort { display: inline-flex; align-items: center; gap: 8px; font-size: 0.82rem; color: #6b625c; }
        .ps-sort select { height: 36px; border-radius: 10px; border: 1px solid rgba(0,0,0,0.15); padding: 0 10px; background: #fff; font-size: 0.85rem; }
        .ps-empty { text-align: center; color: #7a6f68; padding: 30px 12px; }
        .ps-more { text-align: center; padding: 18px 12px 0; }
        .ps-more button { padding: 12px 28px; border-radius: 999px; border: 1.5px solid var(--pz-text); background: transparent; font-weight: 700; cursor: pointer; color: var(--pz-text); }
        .ps-more button:disabled { opacity: 0.6; }
        @media (min-width: 768px) {
          .ps-h1 { font-size: 2.6rem; }
          .ps-tiles { justify-content: center; flex-wrap: wrap; }
        }
      `}</style>
    </div>
  );
}
