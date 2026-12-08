// Customise Display: settings per category (Admin → Customise Display) for the poster store.
// The backend keeps one JSON document per category; it also covers every sub category below it.
import api from '../services/api';

/** Wall template layouts the storefront knows how to draw (components/poster/PosterScene). */
export const LAYOUTS = [
  { value: 'hang', label: 'Hang on wall', multi: false, hint: 'One framed poster hanging from a nail' },
  { value: 'frames', label: 'Frames on wall (gallery)', multi: true, hint: 'Several frames arranged on the wall' },
  { value: 'stick', label: 'Stick on wall (tape)', multi: true, hint: 'Posters taped on the wall, no frame' },
  { value: 'table', label: 'Stand on table', multi: false, hint: 'A frame standing on a table' },
  { value: 'shelf', label: 'Lean on shelf', multi: true, hint: 'Frames leaning on a floating shelf' },
];
export const layoutInfo = (value) => LAYOUTS.find(l => l.value === value) || LAYOUTS[0];

export const FRAME_STYLES = [
  { value: 'black', label: 'Black' },
  { value: 'white', label: 'White' },
  { value: 'wood', label: 'Wood' },
  { value: 'gold', label: 'Gold' },
  { value: 'none', label: 'No frame' },
];

/** Paper sizes with real dimensions in inches (used by the size chart). */
export const PAPER_SIZES = {
  A2: { w: 16.5, h: 23.4 },
  A3: { w: 11.7, h: 16.5 },
  A4: { w: 8.3, h: 11.7 },
  A5: { w: 5.8, h: 8.3 },
  A6: { w: 4.1, h: 5.8 },
  '12x18': { w: 12, h: 18 },
  '8x12': { w: 8, h: 12 },
};

export const POPUP_PAGES = [
  { value: 'category', label: 'Is category ka page (aur sub categories)' },
  { value: 'product', label: 'Is category ke product page (poster pe click karne ke baad)' },
  { value: 'home', label: 'Website ka Home page' },
  { value: 'search', label: 'Search / All products page' },
  { value: 'cart', label: 'Cart page' },
];

export const tierLabel = (t) => `Buy ${t.buy} Get ${t.get} Free`;
export const tierNeed = (t) => Number(t.buy) + Number(t.get);

let uid = 0;
export const newId = (p = 'id') => `${p}-${Date.now().toString(36)}-${(uid++).toString(36)}`;

/** Starting point when a category gets Customise Display for the first time (poster store). */
export function defaultDisplay(categoryName = 'Posters') {
  const word = categoryName.toLowerCase();
  return {
    theme: {
      accent: '#7a2e3a',
      accent2: '#2f6f6a',
      pageBg: '#fbf7f2',
      text: '#1f1a17',
      headingFont: 'serif',
      tagline: 'Walls that tell your story',
    },
    marquee: {
      enabled: true,
      items: ['BUY 1 GET 1 FREE', 'BUY 6 GET 3 FREE', 'BUY 10 GET 20 FREE', 'BUY 20 GET 45 FREE', 'FREE DELIVERY ABOVE ₹500'],
      speed: 25,
      bg: '#1f1a17',
      color: '#fdf3e7',
      separator: '✦',
      link: '',
      onProductPages: true,
    },
    nav: {
      enabled: true,
      autoSubcategories: true,
      items: [],
    },
    banners: {
      enabled: true,
      autoplaySeconds: 5,
      slides: [
        {
          id: newId('slide'),
          title: 'Your space. Your vibe.',
          subtitle: 'Premium 300 GSM matte posters, printed for you and delivered to your door.',
          buttonText: `Shop ${categoryName}`,
          link: '#all',
          image: '',
          mobileImage: '',
          bg: '#7a2e3a',
          textColor: '#fff7ee',
        },
        {
          id: newId('slide'),
          title: 'Shop more. Save more.',
          subtitle: 'Buy 1 Get 1 · Buy 6 Get 3 · Buy 10 Get 20 · Buy 20 Get 45 — applied automatically in cart.',
          buttonText: 'See offers',
          link: '#offers',
          image: '',
          mobileImage: '',
          bg: '#2f6f6a',
          textColor: '#f4fbf9',
        },
      ],
    },
    notice: {
      enabled: true,
      text: 'Offers apply automatically in the cart · Cash on Delivery available · Free delivery above ₹500',
      bg: '#f3e6d6',
      color: '#5a3b26',
    },
    sections: [
      {
        id: newId('sec'),
        enabled: true,
        heading: 'New arrivals',
        subheading: 'Hurry, fresh prints are here',
        headingImage: '',
        source: 'newest',
        categoryId: '',
        limit: 12,
        style: 'slider',
        viewAllText: 'View all',
        viewAllLink: '',
      },
    ],
    showSubcategoryTiles: true,
    showAllGrid: true,
    offers: {
      enabled: true,
      itemWord: word,
      categoryIds: [],
      excludeCategoryIds: [],
      tiers: [
        { buy: 1, get: 1, repeat: false, enabled: true },
        { buy: 6, get: 3, repeat: false, enabled: true },
        { buy: 10, get: 20, repeat: false, enabled: true },
        { buy: 20, get: 45, repeat: false, enabled: true },
      ],
    },
    offerCards: {
      enabled: true,
      auto: true,
      heading: `Offers on ${categoryName}`,
      footnote: 'Discount is applied automatically in the cart. The cheapest pieces become free.',
      cards: [],
    },
    popup: {
      enabled: true,
      pages: ['category', 'product'],
      delaySeconds: 4,
      frequency: 'session',
      title: 'Buy more, pay less!',
      text: 'Mix any designs — the offer applies automatically in your cart.',
      image: '',
      showTiers: true,
      buttonText: 'Start shopping',
      buttonLink: '',
    },
    templates: [
      { key: 'hang-wall', name: 'Hang on wall', layout: 'hang', frames: 1, frameStyle: 'black', mat: true, wall: '#ece3d8', decor: true, wallImage: '', artMode: 'cycle', enabled: true },
      { key: 'frames-2', name: '2 Frames on wall', layout: 'frames', frames: 2, frameStyle: 'wood', mat: true, wall: '#dfe7e4', decor: true, wallImage: '', artMode: 'cycle', enabled: true },
      { key: 'frames-3', name: '3 Frames on wall', layout: 'frames', frames: 3, frameStyle: 'black', mat: false, wall: '#efe4d6', decor: true, wallImage: '', artMode: 'cycle', enabled: true },
      { key: 'stick-wall', name: 'Stick on wall', layout: 'stick', frames: 1, frameStyle: 'none', mat: false, wall: '#f2ede4', decor: true, wallImage: '', artMode: 'cycle', enabled: true },
      { key: 'table-stand', name: 'Stand on table', layout: 'table', frames: 1, frameStyle: 'white', mat: true, wall: '#e8e1ea', decor: true, wallImage: '', artMode: 'cycle', enabled: true },
      { key: 'shelf-lean', name: 'Lean on shelf', layout: 'shelf', frames: 2, frameStyle: 'black', mat: true, wall: '#e6ece6', decor: true, wallImage: '', artMode: 'cycle', enabled: true },
    ],
    defaultTemplate: '',
    // admin only: poster photo for the template previews when the category has no products yet
    previewImage: '',
    // new product form: sizes and prices filled in for this category (admin can change them)
    newProduct: {
      sizePrices: [
        { size: 'A4', price: 69, mrp: 149 },
        { size: 'A6', price: 45, mrp: '' },
      ],
    },
    // product page: "View on your wall" with the phone camera
    // poster prints are made on demand: no stock count, a cap per order (server applies the same rule)
    stock: { track: !/poster/i.test(categoryName || ''), maxPerOrder: 30 },
    liveView: {
      enabled: true,
      wallText: 'View on your wall',
      tableText: 'View on your table',
      tableHint: 'No table in view. Move closer to a table and point your camera at it.',
    },
    sizeChart: {
      enabled: true,
      image: '',
      sizes: ['A3', 'A4', 'A5', 'A6'],
      note: 'Frame not included unless the template says so. Sizes are approximate.',
    },
    productNote: {
      enabled: true,
      title: 'Print details',
      text: 'Paper: 300 GSM premium paper\nFinish: Anti-glare matte print\nFrame: Not included\nMade to order — ships in 2–4 working days',
    },
    trust: {
      enabled: true,
      items: [
        { icon: '🖼️', title: '300 GSM paper', text: 'Thick, premium paper that stays flat' },
        { icon: '🎨', title: 'Sharp, rich colours', text: 'Matte finish with no glare' },
        { icon: '🚚', title: 'Delivered to your door', text: 'Cash on Delivery available' },
      ],
    },
    productPage: {
      preselectFirstSize: true,
      showRelated: true,
      relatedHeading: 'You may also like',
    },
  };
}

/** Fill in keys added in later versions so old settings never crash the storefront. */
export function withDefaults(config, categoryName) {
  const base = defaultDisplay(categoryName);
  if (!config || typeof config !== 'object') return base;
  const out = { ...base, ...config };
  for (const k of ['theme', 'marquee', 'nav', 'banners', 'notice', 'offers', 'offerCards', 'popup', 'sizeChart', 'productNote', 'trust', 'productPage', 'newProduct', 'liveView', 'stock']) {
    out[k] = { ...base[k], ...(config[k] || {}) };
  }
  if (!Array.isArray(out.sections)) out.sections = [];
  if (!Array.isArray(out.templates)) out.templates = [];
  return out;
}

// ---------------------------------------------------------------- storefront reads

let displaysCache = null;
let displaysAt = 0;

/**
 * All enabled settings with the category ids they cover. Cached for a minute in the browser.
 * Returns null when the API can't be reached (callers then keep what the server rendered).
 */
export async function loadDisplays({ fresh = false } = {}) {
  if (!fresh && displaysCache && Date.now() - displaysAt < 60_000) return displaysCache;
  try {
    const { data } = await api.get('/categories/displays');
    displaysCache = Array.isArray(data) ? data : [];
    displaysAt = Date.now();
  } catch {
    return displaysCache;
  }
  return displaysCache;
}

export const forgetDisplays = () => { displaysCache = null; };

/** The settings covering a category (the nearest one if settings are nested). */
export function displayFor(displays, categoryId) {
  if (!categoryId || !Array.isArray(displays)) return null;
  const hits = displays.filter(d => (d.treeIds || []).map(String).includes(String(categoryId)));
  if (hits.length === 0) return null;
  return hits.sort((a, b) => (a.treeIds?.length || 0) - (b.treeIds?.length || 0))[0];
}

/** Sub categories without any product stay out of menus and tiles (older API: no count → shown). */
export const hasProducts = (c) => c?.productCount == null || Number(c.productCount) > 0;

/** Only site links and https links are rendered (settings are typed by hand). */
export function safeHref(href) {
  const h = String(href || '').trim();
  if (!h) return '';
  if (h.startsWith('/') || h.startsWith('#')) return h;
  if (/^https:\/\//i.test(h)) return h;
  return '';
}

/** Offer cards: auto-built from the tiers, or the admin's own cards. */
export function offerCardList(config) {
  const oc = config?.offerCards || {};
  if (!oc.auto && Array.isArray(oc.cards) && oc.cards.length > 0) return oc.cards;
  const word = (config?.offers?.itemWord || 'items').trim();
  return (config?.offers?.tiers || [])
    .filter(t => t.enabled !== false && t.buy > 0 && t.get > 0)
    .map(t => ({ icon: '🎁', title: tierLabel(t), subtitle: `Add ${tierNeed(t)} ${word} to your cart` }));
}

/** Stable short hash so a changed popup is shown again to people who closed the old one. */
export function hashOf(obj) {
  const s = JSON.stringify(obj || {});
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
