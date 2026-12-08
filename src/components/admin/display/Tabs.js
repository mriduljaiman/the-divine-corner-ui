// Tabs of the Customise Display editor (pages/admin/display/[categoryId].js).
import { Field, Text, Num, Select, Toggle, Color, ImageField, ListEditor, Grid, Section } from './Bits';
import PosterScene from '../../poster/PosterScene';
import SizeChart from '../../poster/SizeChart';
import { OfferBar, PosterNav, BannerSlider, OfferCards, NoticeBar, themeVars } from '../../poster/PosterBlocks';
import {
  LAYOUTS, FRAME_STYLES, POPUP_PAGES, newId, tierLabel, tierNeed, layoutInfo, offerCardList,
} from '../../../utils/display';

const slugKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'template';

function Preview({ cfg, children, label = 'Preview' }) {
  return (
    <div className="dx-prev" style={themeVars(cfg.theme)}>
      <span className="dx-prev-tag">{label}</span>
      {children}
      <style jsx>{`
        .dx-prev { position: relative; border: 2px dashed var(--adm-border); border-radius: 14px; overflow: hidden; background: var(--pz-bg); padding-top: 22px; }
        .dx-prev-tag { position: absolute; top: 0; left: 0; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
          background: var(--adm-border); color: var(--adm-text-2); padding: 3px 10px; border-bottom-right-radius: 10px; z-index: 5; }
      `}</style>
    </div>
  );
}

// ------------------------------------------------------------ theme

export function ThemeTab({ cfg, patch, enabled, setEnabled, ownerName }) {
  const t = cfg.theme;
  const set = (p) => patch('theme', p);
  return (
    <>
      <Section title="Customise Display ON / OFF" sub={`OFF karne pe ${ownerName} normal category page jaisa dikhega aur offers band ho jayenge.`}>
        <Toggle label="Poster store design ON" hint="Running bar, nav, banners, sections, popup, wall templates aur Buy X Get Y offers" checked={enabled} onChange={setEnabled} />
      </Section>
      <Section title="Colours & font" sub="Poore poster store ka look">
        <Grid min={180}>
          <Color label="Main colour (buttons, headings)" value={t.accent} onChange={v => set({ accent: v })} />
          <Color label="Second colour (lines, notes)" value={t.accent2} onChange={v => set({ accent2: v })} />
          <Color label="Page background" value={t.pageBg} onChange={v => set({ pageBg: v })} />
          <Color label="Text colour" value={t.text} onChange={v => set({ text: v })} />
        </Grid>
        <Grid>
          <Select label="Heading font" value={t.headingFont} onChange={v => set({ headingFont: v })}
            options={[{ value: 'serif', label: 'Classic serif' }, { value: 'sans', label: 'Clean sans' }, { value: 'rounded', label: 'Rounded' }, { value: 'mono', label: 'Typewriter' }]} />
          <Text label="Tagline (under the page title)" value={t.tagline} onChange={v => set({ tagline: v })} maxLength={120} />
        </Grid>
        <Preview cfg={cfg}>
          <div style={{ padding: 20, textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--pz-head)', fontSize: '1.8rem', color: 'var(--pz-text)' }}>{ownerName}</div>
            <div style={{ color: '#7a6f68', fontSize: '0.85rem' }}>{t.tagline}</div>
            <span style={{ display: 'inline-block', marginTop: 12, padding: '10px 22px', borderRadius: 999, background: 'var(--pz-accent)', color: '#fff', fontWeight: 700 }}>Add to cart</span>
          </div>
        </Preview>
      </Section>
    </>
  );
}

// ------------------------------------------------------------ running bar + notice

export function BarTab({ cfg, patch }) {
  const m = cfg.marquee;
  const set = (p) => patch('marquee', p);
  const n = cfg.notice;
  return (
    <>
      <Section title="Running offer bar (marquee)" sub="Site header ke upar chalti patti — sirf is category ke pages pe">
        <Toggle label="Running bar dikhao" checked={m.enabled} onChange={v => set({ enabled: v })} />
        <Toggle label="Product pages pe bhi dikhao" checked={m.onProductPages !== false} onChange={v => set({ onProductPages: v })} />
        <Field label="Lines (ek ke baad ek chalengi)">
          <ListEditor items={(m.items || []).map((text, i) => ({ id: `l${i}`, text }))}
            onChange={list => set({ items: list.map(x => x.text) })}
            makeNew={() => ({ id: newId('l'), text: '' })} addLabel="Add line" max={20}
            title={(x) => x.text || 'New line'}
            render={(x, up) => <Text label="Text" value={x.text} onChange={v => up({ text: v })} maxLength={80} placeholder="e.g. BUY 1 GET 1 FREE" />} />
        </Field>
        <Grid min={170}>
          <Num label="Speed (seconds per round)" hint="Kam = tez" value={m.speed} min={5} max={120} onChange={v => set({ speed: v })} />
          <Text label="Separator" value={m.separator} onChange={v => set({ separator: v })} maxLength={4} />
          <Color label="Background" value={m.bg} onChange={v => set({ bg: v })} />
          <Color label="Text colour" value={m.color} onChange={v => set({ color: v })} />
        </Grid>
        <Text label="Click karne pe kahan jaye (optional)" hint="/category/posters, #offers ya https:// link" value={m.link} onChange={v => set({ link: v })} />
        <Preview cfg={cfg}><OfferBar marquee={{ ...m, enabled: true }} /></Preview>
      </Section>
      <Section title="Notice strip" sub="Banner ke neeche ek line ki patti (e.g. delivery / COD info)">
        <Toggle label="Notice dikhao" checked={n.enabled} onChange={v => patch('notice', { enabled: v })} />
        <Text label="Text" value={n.text} onChange={v => patch('notice', { text: v })} maxLength={200} />
        <Grid min={170}>
          <Color label="Background" value={n.bg} onChange={v => patch('notice', { bg: v })} />
          <Color label="Text colour" value={n.color} onChange={v => patch('notice', { color: v })} />
        </Grid>
        <Preview cfg={cfg}><NoticeBar notice={{ ...n, enabled: true }} /></Preview>
      </Section>
    </>
  );
}

// ------------------------------------------------------------ nav

export function NavTab({ cfg, patch, display, categories }) {
  const nav = cfg.nav;
  const set = (p) => patch('nav', p);
  return (
    <Section title="Nav bar (poster menu)" sub="Site header ke neeche poster ka menu. Sub categories apne aap aa sakti hain.">
      <Toggle label="Nav bar dikhao" checked={nav.enabled} onChange={v => set({ enabled: v })} />
      <Toggle label="Sub categories apne aap menu me daalo" hint="Admin → Categories me 'Sub category' banao; unke andar ki sub categories dropdown banengi" checked={nav.autoSubcategories !== false} onChange={v => set({ autoSubcategories: v })} />
      <Field label="Apne links (sub categories se pehle dikhenge)">
        <ListEditor items={nav.items} onChange={items => set({ items })} max={20}
          makeNew={() => ({ id: newId('nav'), label: '', href: '', children: [] })} addLabel="Add menu link"
          title={(x) => x.label || 'New link'}
          render={(x, up) => (
            <>
              <Text label="Label" value={x.label} onChange={v => up({ label: v })} maxLength={40} placeholder="e.g. Combo packs" />
              <Text label="Link" value={x.href} onChange={v => up({ href: v })} placeholder="/category/... or /products/..." />
              <div style={{ gridColumn: '1 / -1' }}>
                <Field label="Dropdown links (optional)">
                  <ListEditor items={x.children || []} onChange={children => up({ children })} max={30}
                    makeNew={() => ({ id: newId('sub'), label: '', href: '' })} addLabel="Add dropdown link"
                    title={(c) => c.label || 'New'}
                    render={(c, upc) => (
                      <>
                        <Text label="Label" value={c.label} onChange={v => upc({ label: v })} maxLength={40} />
                        <Text label="Link" value={c.href} onChange={v => upc({ href: v })} />
                      </>
                    )} />
                </Field>
              </div>
            </>
          )} />
      </Field>
      <Preview cfg={cfg}><PosterNav display={{ ...display, config: { ...cfg, nav: { ...nav, enabled: true } } }} categories={categories} /></Preview>
    </Section>
  );
}

// ------------------------------------------------------------ banners

export function BannersTab({ cfg, patch }) {
  const b = cfg.banners;
  const set = (p) => patch('banners', p);
  return (
    <Section title="Banners (slider)" sub="Category page ke top pe. Photo na ho to text + colour wala banner banega.">
      <Toggle label="Banners dikhao" checked={b.enabled} onChange={v => set({ enabled: v })} />
      <Num label="Har banner kitne second" value={b.autoplaySeconds} min={2} max={30} onChange={v => set({ autoplaySeconds: v })} />
      <ListEditor items={b.slides} onChange={slides => set({ slides })} max={10} canCopy
        makeNew={(from) => ({ ...(from || { title: 'New banner', subtitle: '', buttonText: 'Shop now', link: '', image: '', mobileImage: '', bg: '#7a2e3a', textColor: '#ffffff' }), id: newId('slide') })}
        addLabel="Add banner" title={(s, i) => s.title || `Banner ${i + 1}`}
        render={(s, up) => (
          <>
            <ImageField label="Photo (desktop)" hint="Wide, e.g. 1600×600. Khali = text banner" value={s.image} onChange={v => up({ image: v })} />
            <ImageField label="Photo (mobile, optional)" hint="e.g. 800×800" value={s.mobileImage} onChange={v => up({ mobileImage: v })} />
            <Text label="Title" value={s.title} onChange={v => up({ title: v })} maxLength={80} />
            <Text label="Sub title" value={s.subtitle} onChange={v => up({ subtitle: v })} maxLength={200} area rows={2} />
            <Text label="Button text" value={s.buttonText} onChange={v => up({ buttonText: v })} maxLength={30} />
            <Text label="Link" hint="/category/..., #offers, #all" value={s.link} onChange={v => up({ link: v })} />
            <Color label="Background" value={s.bg} onChange={v => up({ bg: v })} />
            <Color label="Text colour" value={s.textColor} onChange={v => up({ textColor: v })} />
          </>
        )} />
      <Preview cfg={cfg}><BannerSlider banners={{ ...b, enabled: true }} /></Preview>
    </Section>
  );
}

// ------------------------------------------------------------ home sections

const SOURCES = [
  { value: 'newest', label: 'Newest (poori category)' },
  { value: 'category', label: 'Ek sub category se' },
  { value: 'featured', label: 'Featured products' },
  { value: 'price_low', label: 'Sabse saste' },
];

export function HomeTab({ cfg, patch, setTop, subcats }) {
  return (
    <>
      <Section title="Page layout">
        <Toggle label="Sub category tiles (gol photos) dikhao" checked={cfg.showSubcategoryTiles !== false} onChange={v => setTop('showSubcategoryTiles', v)} />
        <Toggle label="Neeche 'All posters' grid (sort + load more) dikhao" checked={cfg.showAllGrid !== false} onChange={v => setTop('showAllGrid', v)} />
      </Section>
      <Section title="Home sections" sub="Har section: heading (text ya photo) → product slider → View all. Upar-neeche karke order badlo.">
        <ListEditor items={cfg.sections} onChange={v => setTop('sections', v)} max={20} canCopy
          makeNew={(from) => ({ ...(from || { enabled: true, heading: 'New section', subheading: '', headingImage: '', source: 'newest', categoryId: '', limit: 12, style: 'slider', viewAllText: 'View all', viewAllLink: '' }), id: newId('sec') })}
          addLabel="Add section" title={(s) => `${s.enabled === false ? '(off) ' : ''}${s.heading || 'Section'}`}
          render={(s, up) => (
            <>
              <div style={{ gridColumn: '1 / -1' }}><Toggle label="Section ON" checked={s.enabled !== false} onChange={v => up({ enabled: v })} /></div>
              <Text label="Heading" value={s.heading} onChange={v => up({ heading: v })} maxLength={80} placeholder="e.g. ANIME — latest prints" />
              <Text label="Small line under heading" value={s.subheading} onChange={v => up({ subheading: v })} maxLength={120} />
              <ImageField label="Heading photo (optional)" hint="Photo ho to text heading ki jagah dikhegi" value={s.headingImage} onChange={v => up({ headingImage: v })} />
              <Select label="Products kahan se" value={s.source} onChange={v => up({ source: v })} options={SOURCES} />
              {s.source === 'category' && (
                <Select label="Sub category" value={s.categoryId} onChange={v => up({ categoryId: v })}
                  options={[{ value: '', label: '— choose —' }, ...subcats.map(c => ({ value: c.id, label: `${'— '.repeat(c.depth)}${c.name}` }))]} />
              )}
              {s.source !== 'price_low' && (
                <Select label="Order" value={s.sort || 'newest'} onChange={v => up({ sort: v })}
                  options={[{ value: 'newest', label: 'Newest' }, { value: 'price_asc', label: 'Price low → high' }, { value: 'price_desc', label: 'Price high → low' }, { value: 'name', label: 'Name A–Z' }]} />
              )}
              <Num label="Kitne products" value={s.limit} min={1} max={40} onChange={v => up({ limit: v })} />
              <Select label="Style" value={s.style} onChange={v => up({ style: v })} options={[{ value: 'slider', label: 'Slider (side scroll)' }, { value: 'grid', label: 'Grid' }]} />
              <Text label="View all button text" value={s.viewAllText} onChange={v => up({ viewAllText: v })} maxLength={30} />
              <Text label="View all link (optional)" hint="Khali = sub category page / neeche ka grid" value={s.viewAllLink} onChange={v => up({ viewAllLink: v })} />
            </>
          )} />
      </Section>
    </>
  );
}

// ------------------------------------------------------------ offers

export function OffersTab({ cfg, patch, subcats }) {
  const o = cfg.offers;
  const set = (p) => patch('offers', p);
  const oc = cfg.offerCards;
  const toggleId = (field, id) => {
    const cur = o[field] || [];
    set({ [field]: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] });
  };
  const tiers = (o.tiers || []).map((t, i) => ({ ...t, id: t.id || `t${i}` }));
  return (
    <>
      <Section title="Buy X Get Y offers" sub="Cart me apne aap lagta hai. Cart jis sabse bade offer ke layak ho wahi lagega; sabse saste pieces free honge.">
        <Toggle label="Offers ON" checked={o.enabled} onChange={v => set({ enabled: v })} />
        <Text label="Item ka naam (cart message me)" hint={'"Add 1 more poster to get 1 FREE"'} value={o.itemWord} onChange={v => set({ itemWord: v })} maxLength={20} />
        <ListEditor items={tiers} onChange={list => set({ tiers: list.map(({ id, ...t }) => t) })} max={10}
          makeNew={() => ({ buy: 1, get: 1, repeat: false, enabled: true })} addLabel="Add offer"
          title={(t) => `${t.enabled === false ? '(off) ' : ''}${tierLabel(t)} — cart me ${tierNeed(t)} chahiye`}
          render={(t, up) => (
            <>
              <Num label="Buy (kitne kharido)" value={t.buy} min={1} max={1000} onChange={v => up({ buy: v })} />
              <Num label="Get FREE (kitne free)" value={t.get} min={1} max={1000} onChange={v => up({ get: v })} />
              <Toggle label="Offer ON" checked={t.enabled !== false} onChange={v => up({ enabled: v })} />
              <Toggle label="Baar baar lage" hint="e.g. 4 posters pe Buy 1 Get 1 do baar = 2 free. Off = order me ek baar" checked={!!t.repeat} onChange={v => up({ repeat: v })} />
            </>
          )} />
        {subcats.length > 0 && (
          <>
            <Field label="Sirf in sub categories pe (kuch na chuno = poori category pe)">
              <div className="adm-chips">
                {subcats.map(c => (
                  <button key={c.id} type="button" className={`adm-chip ${(o.categoryIds || []).includes(c.id) ? 'active' : ''}`} onClick={() => toggleId('categoryIds', c.id)}>{c.name}</button>
                ))}
              </div>
            </Field>
            <Field label="In sub categories pe offer NAHI (e.g. Bookmarks, Frames)">
              <div className="adm-chips">
                {subcats.map(c => (
                  <button key={c.id} type="button" className={`adm-chip ${(o.excludeCategoryIds || []).includes(c.id) ? 'active' : ''}`} onClick={() => toggleId('excludeCategoryIds', c.id)}>{c.name}</button>
                ))}
              </div>
            </Field>
          </>
        )}
        <p className="adm-hint">Dhyan do: running bar, banners aur popup ka text bhi inhi offers se match karo. Free delivery ₹500 (offer ke baad wale amount) pe lagti hai.</p>
      </Section>
      <Section title={'"Offers" cards'} sub="Category page aur har product page pe Add to cart ke upar">
        <Toggle label="Offer cards dikhao" checked={oc.enabled} onChange={v => patch('offerCards', { enabled: v })} />
        <Toggle label="Cards offers se apne aap banao" hint="Off = neeche apne cards likho" checked={oc.auto !== false} onChange={v => patch('offerCards', { auto: v })} />
        <Grid>
          <Text label="Heading" value={oc.heading} onChange={v => patch('offerCards', { heading: v })} maxLength={80} />
          <Text label="Footnote" value={oc.footnote} onChange={v => patch('offerCards', { footnote: v })} maxLength={200} />
        </Grid>
        {oc.auto === false && (
          <ListEditor items={oc.cards || []} onChange={cards => patch('offerCards', { cards })} max={10}
            makeNew={() => ({ id: newId('card'), icon: '🎁', title: '', subtitle: '' })} addLabel="Add card"
            title={(c) => c.title || 'Card'}
            render={(c, up) => (
              <>
                <Text label="Icon (emoji)" value={c.icon} onChange={v => up({ icon: v })} maxLength={4} />
                <Text label="Title" value={c.title} onChange={v => up({ title: v })} maxLength={60} />
                <Text label="Small text" value={c.subtitle} onChange={v => up({ subtitle: v })} maxLength={100} />
              </>
            )} />
        )}
        <Preview cfg={cfg}>
          <div style={{ padding: 14 }}>
            <OfferCards config={{ ...cfg, offerCards: { ...oc, enabled: true }, offers: { ...o, enabled: true } }} />
            {offerCardList(cfg).length === 0 && <p className="adm-hint">Koi offer ON nahi hai.</p>}
          </div>
        </Preview>
      </Section>
    </>
  );
}

// ------------------------------------------------------------ popup

export function PopupTab({ cfg, patch }) {
  const p = cfg.popup;
  const set = (x) => patch('popup', x);
  const pages = p.pages || [];
  return (
    <Section title="Offer popup" sub="Page khulne ke kuch second baad dikhta hai">
      <Toggle label="Popup ON" checked={p.enabled} onChange={v => set({ enabled: v })} />
      <Field label="Kin pages pe dikhe">
        {POPUP_PAGES.map(pg => (
          <Toggle key={pg.value} label={pg.label} checked={pages.includes(pg.value)}
            onChange={v => set({ pages: v ? [...pages, pg.value] : pages.filter(x => x !== pg.value) })} />
        ))}
      </Field>
      <Grid min={200}>
        <Num label="Page khulne ke kitne second baad" value={p.delaySeconds} min={0} max={600} onChange={v => set({ delaySeconds: v })} />
        <Select label="Kitni baar dikhe" value={p.frequency} onChange={v => set({ frequency: v })}
          options={[{ value: 'session', label: 'Ek visit me ek baar' }, { value: 'day', label: 'Din me ek baar' }, { value: 'once', label: 'Sirf pehli baar (kabhi dobara nahi)' }, { value: 'always', label: 'Har baar page khulne pe' }]} />
      </Grid>
      <p className="adm-hint">Popup ka text badaloge to jinhone purana band kiya tha unhe naya phir dikhega.</p>
      <Grid>
        <Text label="Title" value={p.title} onChange={v => set({ title: v })} maxLength={80} />
        <Text label="Text" value={p.text} onChange={v => set({ text: v })} maxLength={240} area rows={2} />
        <ImageField label="Photo (optional)" value={p.image} onChange={v => set({ image: v })} />
        <div><Toggle label="Offers (Buy X Get Y) list dikhao" checked={p.showTiers !== false} onChange={v => set({ showTiers: v })} /></div>
        <Text label="Button text" value={p.buttonText} onChange={v => set({ buttonText: v })} maxLength={30} />
        <Text label="Button link" hint="Khali = is category ka page" value={p.buttonLink} onChange={v => set({ buttonLink: v })} />
      </Grid>
      <Preview cfg={cfg}>
        <div style={{ padding: 16, display: 'grid', placeItems: 'center' }}>
          <div style={{ width: 'min(360px, 100%)', background: 'var(--pz-bg)', borderRadius: 18, boxShadow: '0 12px 30px rgba(0,0,0,0.18)', overflow: 'hidden', textAlign: 'center' }}>
            {p.image && <img src={p.image} alt="" style={{ width: '100%', maxHeight: 160, objectFit: 'cover', display: 'block' }} />}
            <div style={{ padding: 18 }}>
              <div style={{ fontFamily: 'var(--pz-head)', fontSize: '1.4rem', color: 'var(--pz-accent)', fontWeight: 700 }}>{p.title}</div>
              <p style={{ color: '#5f5650', fontSize: '0.88rem' }}>{p.text}</p>
              {p.showTiers !== false && cfg.offers.enabled && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 12 }}>
                  {(cfg.offers.tiers || []).filter(t => t.enabled !== false).map((t, i) => (
                    <div key={i} style={{ background: '#fff', borderRadius: 10, padding: 8, fontSize: '0.75rem', fontWeight: 700, color: 'var(--pz-accent)' }}>{tierLabel(t)}</div>
                  ))}
                </div>
              )}
              {p.buttonText && <span style={{ display: 'inline-block', padding: '10px 22px', borderRadius: 999, background: 'var(--pz-accent)', color: '#fff', fontWeight: 700 }}>{p.buttonText}</span>}
            </div>
          </div>
        </div>
      </Preview>
    </Section>
  );
}

// ------------------------------------------------------------ wall templates

export function TemplatesTab({ cfg, setTop, sampleImages }) {
  const list = cfg.templates || [];
  // previews: photos of a real product of this category, else the admin's preview photo
  const previewImages = sampleImages?.length ? sampleImages : (cfg.previewImage ? [cfg.previewImage] : []);
  const np = cfg.newProduct || { sizePrices: [] };
  const setNp = (sizePrices) => setTop('newProduct', { ...np, sizePrices });
  const keys = new Set(list.map(t => t.key));
  const uniqueKey = (base) => {
    let k = slugKey(base);
    for (let i = 2; keys.has(k); i++) k = `${slugKey(base).slice(0, 36)}-${i}`;
    return k;
  };
  return (
    <>
    <Section title="Wall templates" sub="Poster deewar pe kaisa dikhe. Har product me (Products → Edit → Wall look) ek template chuno; jinka template nahi hai unki photo seedhi dikhegi.">
      {!sampleImages?.length && (
        <div className="adm-hint" style={{ background: '#fff8e6', border: '1px solid #f3d48a', borderRadius: 10, padding: '10px 12px', color: '#6b4e00' }}>
          Is category me abhi koi product (photo ke saath) nahi hai, isliye frames khaali dikh rahe hain.
          Neeche &quot;Preview ke liye poster photo&quot; me ek poster daalo — sirf yahan preview ke liye. Customer ko har product ki apni photo frame me dikhegi.
        </div>
      )}
      {!sampleImages?.length && (
        <ImageField label="Preview ke liye poster photo (sirf admin)" hint="Website pe nahi dikhegi" value={cfg.previewImage || ''} onChange={v => setTop('previewImage', v)} />
      )}
      <ListEditor items={list} onChange={v => setTop('templates', v)} max={30} canCopy
        makeNew={(from) => {
          const base = from || { name: 'New template', layout: 'hang', frames: 1, frameStyle: 'black', mat: true, wall: '#ece3d8', decor: true, wallImage: '', artMode: 'cycle', enabled: true };
          return { ...base, id: newId('tpl'), name: from ? `${from.name} copy` : base.name, key: uniqueKey(from ? `${from.key}-copy` : base.name) };
        }}
        addLabel="Add template" title={(t) => `${t.enabled === false ? '(off) ' : ''}${t.name || t.key}  ·  ${t.key}`}
        render={(t, up) => (
          <>
            <div style={{ gridRow: 'span 6' }}>
              <PosterScene look={t} images={previewImages} ratio={0.75} quality="card" />
              <p className="adm-hint" style={{ marginTop: 6 }}>{sampleImages?.length ? 'Preview — is category ke ek product ki photos se' : 'Preview — upar wali preview photo se'}</p>
            </div>
            <Text label="Name (admin me dikhega)" value={t.name} onChange={v => up({ name: v })} maxLength={40} />
            <Text label="Key" hint="Products isse jude hain — badloge to un products pe phir se chunna padega" value={t.key}
              onChange={v => up({ key: v.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) })} maxLength={40} />
            <Select label="Layout" value={t.layout} onChange={v => up({ layout: v, frames: layoutInfo(v).multi ? Math.max(2, t.frames || 2) : 1 })}
              options={LAYOUTS.map(l => ({ value: l.value, label: l.label }))} />
            {layoutInfo(t.layout).multi && (
              <Num label="Kitne frames (default)" hint="Product me badal sakte ho" value={t.frames} min={1} max={12} onChange={v => up({ frames: v })} />
            )}
            <Select label="Frame" value={t.frameStyle} onChange={v => up({ frameStyle: v })} options={FRAME_STYLES} />
            <Toggle label="White border (mount) frame ke andar" checked={!!t.mat} onChange={v => up({ mat: v })} />
            <Color label="Wall colour" value={t.wall} onChange={v => up({ wall: v })} />
            <Color label="Sofa / decor colour" value={t.decorColor || '#8d6e5a'} onChange={v => up({ decorColor: v })} />
            <Toggle label="Furniture / decor dikhao" hint="Console, sofa, desk, plant…" checked={t.decor !== false} onChange={v => up({ decor: v })} />
            <ImageField label="Deewar / kamre ki photo — background (optional)" hint="Ye poster NAHI hai. Sirf khaali deewar ya kamre ki photo daalo — wall colour ki jagah lagegi aur poster uske upar frame me. Poster ki photo product me upload hoti hai." value={t.wallImage} onChange={v => up({ wallImage: v })} />
            <Select label="Frames me photos" value={t.artMode || 'cycle'} onChange={v => up({ artMode: v })}
              options={[{ value: 'cycle', label: 'Har frame me agli photo' }, { value: 'same', label: 'Sab frames me pehli photo' }]} />
            <Num label="Art ki chaudai % (optional)" hint="Khali = automatic" value={t.artWidth ?? ''} min={10} max={95} onChange={v => up({ artWidth: v === '' ? undefined : v })} />
            <Num label="Upar se doori % (optional)" hint="Room photo pe set karne ke liye" value={t.artTop ?? ''} min={0} max={80} onChange={v => up({ artTop: v === '' ? undefined : v })} />
            <Toggle label="Template ON" checked={t.enabled !== false} onChange={v => up({ enabled: v })} />
          </>
        )} />
      <Select label="Naye products ke liye default template (optional)" hint="Product form me pehle se chuna milega"
        value={cfg.defaultTemplate || ''} onChange={v => setTop('defaultTemplate', v)}
        options={[{ value: '', label: '— Plain photo —' }, ...list.map(t => ({ value: t.key, label: t.name || t.key }))]} />
      {!keys.size && <p className="adm-hint">Koi template nahi hai — &quot;Add template&quot; dabao.</p>}
    </Section>
    <Section title="Naye product ke default sizes & price" sub="Products → Add Product me is category ko chunte hi ye sizes aur price pehle se bhare milenge (product me badal sakte ho).">
      <ListEditor items={np.sizePrices || []} onChange={setNp} max={10}
        makeNew={() => ({ size: '', price: '', mrp: '' })} addLabel="Add size"
        title={(x) => `${x.size || 'Size'}${x.price ? `  ·  ₹${x.price}` : ''}${x.mrp ? ` (MRP ₹${x.mrp})` : ''}`}
        render={(x, up) => (
          <>
            <Text label="Size" hint="A4, A6, 12x18…" value={x.size} onChange={v => up({ size: v.toUpperCase().slice(0, 12) })} maxLength={12} />
            <Num label="Price ₹" value={x.price} min={1} max={100000} onChange={v => up({ price: v })} />
            <Num label="MRP ₹ (optional, kata hua)" value={x.mrp ?? ''} min={0} max={100000} onChange={v => up({ mrp: v })} />
          </>
        )} />
    </Section>
    </>
  );
}

// ------------------------------------------------------------ product page

export function ProductTab({ cfg, patch }) {
  const st = cfg.stock || { track: false, maxPerOrder: 30 };
  const sc = cfg.sizeChart;
  const pn = cfg.productNote;
  const tr = cfg.trust;
  const pp = cfg.productPage;
  const lv = cfg.liveView || {};
  return (
    <>
      <Section title="Stock" sub="Poster print order aane pe chhapte ho to stock count mat karo: product kabhi 'Out of stock' nahi hoga, aur customer ek order me tay quantity tak le sakta hai. Ye is category aur iski sab sub categories pe lagta hai.">
        <Toggle label="Stock count karo" hint={st.track ? 'ON: har product ka stock ghatega, 0 pe Out of stock' : 'OFF: made to order — stock disable'} checked={!!st.track} onChange={v => patch('stock', { track: v })} />
        {!st.track && <Num label="Ek order me ek product ki max quantity" hint="Har size alag line — e.g. 30" value={st.maxPerOrder} min={1} max={1000} onChange={v => patch('stock', { maxPerOrder: v === '' ? '' : Math.max(1, Math.min(1000, v)) })} />}
      </Section>
      <Section title="View on your wall (camera)" sub="Product page pe button: customer apne phone ke camera se poster apni deewar (ya table template ho to apni table) pe dekh sakta hai. Camera ki photo kahin upload nahi hoti.">
        <Toggle label="Button dikhao" checked={lv.enabled !== false} onChange={v => patch('liveView', { enabled: v })} />
        <Text label="Button text (deewar wale templates)" value={lv.wallText} onChange={v => patch('liveView', { wallText: v })} maxLength={40} />
        <Text label="Button text (Stand on table template)" value={lv.tableText} onChange={v => patch('liveView', { tableText: v })} maxLength={40} />
        <Text label="Table nahi mili to ye message" value={lv.tableHint} onChange={v => patch('liveView', { tableHint: v })} maxLength={120} />
      </Section>
      <Section title="Product page">
        <Toggle label="Pehla size apne aap select ho" hint="Customer ko turant us size ka price dikhe" checked={pp.preselectFirstSize !== false} onChange={v => patch('productPage', { preselectFirstSize: v })} />
        <Toggle label="'You may also like' products dikhao" checked={pp.showRelated !== false} onChange={v => patch('productPage', { showRelated: v })} />
        <Text label="Us section ki heading" value={pp.relatedHeading} onChange={v => patch('productPage', { relatedHeading: v })} maxLength={60} />
      </Section>
      <Section title="Size chart" sub="Product photos ke baad ek aur slide">
        <Toggle label="Size chart dikhao" checked={sc.enabled} onChange={v => patch('sizeChart', { enabled: v })} />
        <ImageField label="Apni size chart photo (optional)" hint="Khali = product ke sizes se apne aap banega (A3/A4/A5/A6 asli naap me)" value={sc.image} onChange={v => patch('sizeChart', { image: v })} />
        <Text label="Neeche ki line" value={sc.note} onChange={v => patch('sizeChart', { note: v })} maxLength={160} />
        <div style={{ maxWidth: 320 }}><Preview cfg={cfg}><SizeChart chart={sc} sizes={['A3', 'A4', 'A5', 'A6']} ratio={1} /></Preview></div>
      </Section>
      <Section title="Print details note" sub="Har product page pe description se pehle (paper, finish, frame…)">
        <Toggle label="Note dikhao" checked={pn.enabled} onChange={v => patch('productNote', { enabled: v })} />
        <Text label="Heading" value={pn.title} onChange={v => patch('productNote', { title: v })} maxLength={60} />
        <Text label="Text (har line alag)" value={pn.text} onChange={v => patch('productNote', { text: v })} maxLength={1000} area rows={5} />
      </Section>
      <Section title="Trust cards" sub="Category aur product pages ke neeche">
        <Toggle label="Trust cards dikhao" checked={tr.enabled} onChange={v => patch('trust', { enabled: v })} />
        <ListEditor items={tr.items} onChange={items => patch('trust', { items })} max={6}
          makeNew={() => ({ id: newId('tr'), icon: '✔️', title: '', text: '' })} addLabel="Add card"
          title={(x) => `${x.icon || ''} ${x.title || 'Card'}`}
          render={(x, up) => (
            <>
              <Text label="Icon (emoji)" value={x.icon} onChange={v => up({ icon: v })} maxLength={4} />
              <Text label="Title" value={x.title} onChange={v => up({ title: v })} maxLength={50} />
              <Text label="Text" value={x.text} onChange={v => up({ text: v })} maxLength={120} />
            </>
          )} />
      </Section>
    </>
  );
}
