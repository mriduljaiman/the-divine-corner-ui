// ============ pages/admin/loyalty.js — TDC loyalty points: rules + customer balances ============
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FiGift, FiSearch, FiSave, FiX, FiPlus, FiMinus, FiTrash2 } from 'react-icons/fi';
import { adminLayout } from '../../components/admin/AdminLayout';
import { adminService } from '../../services/adminService';
import { showToast } from '../../utils/toast';
import { inr, fmtDate, normalizePhone, apiError, phoneInput, PHONE_INPUT_PROPS } from '../../utils/format';
import { pointsFor, pointsValue, fmtPoints, TX_LABEL, forgetLoyaltyCache, redeemLine } from '../../utils/loyalty';

const toForm = (s) => ({
  enabled: !!s.enabled,
  programName: s.programName || 'TDC Loyalty Points',
  earnPercent: String(Number(s.earnPercent)),
  pointsPerRupee: String(Number(s.pointsPerRupee)),
  minRedeemPoints: String(s.minRedeemPoints || 0),
  redeemMinBill: String(Number(s.redeemMinBill || 0)),
  earnOnPos: s.earnOnPos !== false,
  earnOnOnline: !!s.earnOnOnline,
  earnOnManual: !!s.earnOnManual,
});

const CHANNELS = [
  ['earnOnPos', 'Counter bills (New Bill / POS)', 'Points as soon as the bill is saved'],
  ['earnOnOnline', 'Website orders', 'Points when the order is marked Delivered'],
  ['earnOnManual', 'Offline / manual entries (Dues)', 'Old notebook udhaar and other hand-written entries'],
];

export default function LoyaltyPage() {
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState('');
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);       // account being viewed
  const [adjust, setAdjust] = useState(null);   // { phone, name, sign, points, note }
  const [busy, setBusy] = useState(false);      // blocks double taps on save buttons
  const [gifts, setGifts] = useState(null);
  const [newGift, setNewGift] = useState({ name: '', pointsCost: '' });
  const [giftFor, setGiftFor] = useState('');   // gift id chosen in the customer popup

  const loadGifts = () => adminService.loyaltyGifts()
    .then(({ data }) => setGifts(data))
    .catch(err => { setGifts([]); showToast.error(apiError(err)); });
  useEffect(() => { loadGifts(); }, []);

  const addGift = async (e) => {
    e.preventDefault();
    const name = newGift.name.trim();
    const cost = Math.floor(Number(newGift.pointsCost));
    if (!name) { showToast.error('Gift ka naam likho'); return; }
    if (!(cost >= 1)) { showToast.error('Kitne points me milega, likho'); return; }
    if (busy) return;
    setBusy(true);
    try {
      await adminService.addLoyaltyGift({ name, pointsCost: cost, active: true });
      setNewGift({ name: '', pointsCost: '' });
      forgetLoyaltyCache();
      showToast.success(`${name} added`);
      loadGifts();
    } catch (err) {
      showToast.error(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const updateGift = async (g, patch) => {
    try {
      await adminService.updateLoyaltyGift(g.id, { name: g.name, pointsCost: g.pointsCost, active: g.active, ...patch });
      forgetLoyaltyCache();
      loadGifts();
    } catch (err) {
      showToast.error(apiError(err));
    }
  };

  const removeGift = async (g) => {
    if (!confirm(`Remove ${g.name} from the gift list?`)) return;
    try {
      await adminService.deleteLoyaltyGift(g.id);
      forgetLoyaltyCache();
      loadGifts();
    } catch (err) {
      showToast.error(apiError(err));
    }
  };

  const giveGift = async () => {
    const g = (gifts || []).find(x => x.id === giftFor);
    if (!g || busy) return;
    if (!confirm(`${g.name} dena hai? ${fmtPoints(g.pointsCost)} points katenge.`)) return;
    setBusy(true);
    try {
      const { data } = await adminService.giveLoyaltyGift(open.customerPhone, { giftId: g.id, customerName: open.customerName || null });
      showToast.success(`${g.name} given · ${fmtPoints(g.pointsCost)} points used`);
      setOpen(data);
      setGiftFor('');
      loadList();
      loadSettings();
    } catch (err) {
      showToast.error(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  const loadSettings = () => adminService.loyaltySettings()
    .then(({ data }) => { setSettings(data); setForm(toForm(data)); })
    .catch(err => showToast.error(apiError(err)));
  useEffect(() => { loadSettings(); }, []);

  const loadList = () => adminService.loyaltyCustomers({ q: q.trim(), size: 50 })
    .then(({ data }) => setList(data.content || []))
    .catch(err => { setList([]); showToast.error(apiError(err)); });
  useEffect(() => {
    const t = setTimeout(loadList, 250);
    return () => clearTimeout(t);
  }, [q]);

  const preview = form && {
    enabled: true,
    earnPercent: Number(form.earnPercent) || 0,
    pointsPerRupee: Number(form.pointsPerRupee) || 1,
  };
  const examplePts = preview ? pointsFor(1000, preview) : 0;

  const saveSettings = async (e) => {
    e.preventDefault();
    const pct = Number(form.earnPercent);
    const ppr = Number(form.pointsPerRupee);
    if (!(pct >= 0 && pct <= 100)) { showToast.error('Earn % must be between 0 and 100'); return; }
    if (!(ppr > 0)) { showToast.error('Points per ₹1 must be more than 0'); return; }
    setSaving(true);
    try {
      const { data } = await adminService.saveLoyaltySettings({
        enabled: form.earnOnPos || form.earnOnOnline || form.earnOnManual,
        programName: form.programName.trim(),
        earnPercent: pct,
        pointsPerRupee: ppr,
        minRedeemPoints: Math.max(0, Math.floor(Number(form.minRedeemPoints) || 0)),
        earnOnPos: form.earnOnPos,
        earnOnOnline: form.earnOnOnline,
        earnOnManual: form.earnOnManual,
        redeemMinBill: Math.max(0, Number(form.redeemMinBill) || 0),
      });
      forgetLoyaltyCache();
      setSettings(data);
      setForm(toForm(data));
      showToast.success('Loyalty settings saved');
    } catch (err) {
      showToast.error(apiError(err));
    } finally {
      setSaving(false);
    }
  };

  const view = async (phone) => {
    try {
      const { data } = await adminService.loyaltyCustomer(phone);
      setOpen(data);
    } catch (err) {
      showToast.error(apiError(err));
    }
  };

  const lookupPhone = (e) => {
    e.preventDefault();
    const p = normalizePhone(q);
    if (p) view(p);
  };

  const saveAdjust = async (e) => {
    e.preventDefault();
    const phone = normalizePhone(adjust.phone);
    const pts = Math.floor(Number(adjust.points));
    if (!phone) { showToast.error('Enter a valid 10-digit mobile number'); return; }
    if (!(pts > 0)) { showToast.error('Enter points'); return; }
    if (adjust.note.trim().length < 2) { showToast.error('Write a reason'); return; }
    if (busy) return;
    setBusy(true);
    try {
      const { data } = await adminService.adjustLoyalty(phone, {
        points: adjust.sign * pts,
        customerName: adjust.name?.trim() || null,
        note: adjust.note.trim(),
      });
      showToast.success(`${adjust.sign > 0 ? 'Added' : 'Removed'} ${fmtPoints(pts)} points`);
      setAdjust(null);
      setOpen(data);
      loadList();
      loadSettings();
    } catch (err) {
      showToast.error(apiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1><FiGift style={{ verticalAlign: -3 }} /> {settings?.programName || 'Loyalty Points'}</h1>
          <p>
            {settings ? (
              <>{settings.enabled ? <span className="adm-badge success">ON</span> : <span className="adm-badge danger">OFF</span>}
                {' '}{fmtPoints(settings.customers)} customers · {fmtPoints(settings.outstandingPoints)} points unused (worth {inr(settings.outstandingValue)})</>
            ) : 'Loading…'}
          </p>
        </div>
        <div className="adm-actions">
          <button className="adm-btn" onClick={() => setAdjust({ phone: '', name: '', sign: 1, points: '', note: '' })}>
            <FiPlus /> Add / remove points
          </button>
        </div>
      </div>

      <div className="adm-grid adm-grid-main">
        <section>
          <form className="adm-card" onSubmit={lookupPhone}>
            <div className="adm-input-group">
              <FiSearch />
              <input className="adm-input" placeholder="Search by mobile number or name…" value={q} onChange={e => setQ(e.target.value)} />
            </div>
          </form>

          <div style={{ marginTop: 16 }}>
            {!list ? <div className="adm-skel" style={{ height: 240 }} /> : list.length === 0 ? (
              <div className="adm-card adm-empty">
                <FiGift />
                <h3>{q ? 'No customer found' : 'No points given yet'}</h3>
                <p>Points are added automatically when a bill is saved from New Bill (POS).</p>
                {normalizePhone(q) && <button className="adm-btn" onClick={() => view(normalizePhone(q))}>Open {normalizePhone(q)}</button>}
              </div>
            ) : (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>Customer</th><th className="num">Balance</th><th className="num">Worth</th><th className="num adm-hide-mobile">Earned</th><th className="num adm-hide-mobile">Used</th><th className="adm-hide-mobile">Last activity</th></tr></thead>
                  <tbody>
                    {list.map(a => (
                      <tr key={a.customerPhone} onClick={() => view(a.customerPhone)} style={{ cursor: 'pointer' }}>
                        <td><b>{a.customerName || '—'}</b><div className="adm-card-sub">{a.customerPhone}</div></td>
                        <td className="num"><b className={a.balance < 0 ? 'text-danger' : ''}>{fmtPoints(a.balance)}</b></td>
                        <td className="num">{inr(a.balanceValue)}</td>
                        <td className="num adm-hide-mobile">{fmtPoints(a.totalEarned)}</td>
                        <td className="num adm-hide-mobile">{fmtPoints(a.totalRedeemed)}</td>
                        <td className="adm-hide-mobile">{fmtDate(a.lastActivity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section>
          {!form ? <div className="adm-skel" style={{ height: 320 }} /> : (
            <form className="adm-card" onSubmit={saveSettings}>
              <h2 className="adm-card-title" style={{ marginBottom: 14 }}>Program settings</h2>

              <div className="adm-field">
                <label className="adm-label" htmlFor="lp-name">Program name</label>
                <input id="lp-name" className="adm-input" maxLength={60} value={form.programName}
                  onChange={e => setForm(f => ({ ...f, programName: e.target.value }))} />
              </div>
              <div className="adm-field">
                <label className="adm-label" htmlFor="lp-pct">Points on every purchase (% of bill)</label>
                <input id="lp-pct" className="adm-input" type="number" inputMode="decimal" min="0" max="100" step="0.01"
                  value={form.earnPercent} onChange={e => setForm(f => ({ ...f, earnPercent: e.target.value }))} />
              </div>
              <div className="adm-field">
                <label className="adm-label" htmlFor="lp-ppr">₹1 = how many points</label>
                <input id="lp-ppr" className="adm-input" type="number" inputMode="decimal" min="0.01" step="0.01"
                  value={form.pointsPerRupee} onChange={e => setForm(f => ({ ...f, pointsPerRupee: e.target.value }))} />
                <span className="adm-hint">Same rate for earning and using: 1 point = {inr(pointsValue(1, preview) || 0, { decimals: true })}</span>
              </div>
              <div className="adm-field">
                <label className="adm-label" htmlFor="lp-minbill">Points kitne rupaye ke bill se upar minus honge (₹)</label>
                <input id="lp-minbill" className="adm-input" type="number" inputMode="decimal" min="0" step="1"
                  value={form.redeemMinBill} onChange={e => setForm(f => ({ ...f, redeemMinBill: e.target.value }))} />
                <span className="adm-hint">Har customer message me likha jayega: &quot;{redeemLine({ redeemMinBill: Number(form.redeemMinBill) || 0 })}&quot; · 0 = kisi bhi bill pe</span>
              </div>
              <div className="adm-field">
                <label className="adm-label" htmlFor="lp-min">Minimum points before they can be used</label>
                <input id="lp-min" className="adm-input" type="number" inputMode="numeric" min="0" step="1"
                  value={form.minRedeemPoints} onChange={e => setForm(f => ({ ...f, minRedeemPoints: e.target.value }))} />
              </div>

              <div className="adm-field">
                <span className="adm-label">Points kahan milenge (jo tick hai wahan points chalenge)</span>
                {CHANNELS.map(([key, label, hint]) => (
                  <label key={key} className="lp-check">
                    <input type="checkbox" checked={form[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.checked }))} />
                    <span><b>{label}</b><span className="adm-card-sub" style={{ display: 'block' }}>{hint}</span></span>
                  </label>
                ))}
                {!form.earnOnPos && !form.earnOnOnline && !form.earnOnManual && (
                  <span className="adm-error-text">Kuch bhi tick nahi hai — loyalty points band rahenge.</span>
                )}
              </div>

              <div className="lp-example">
                <b>Example:</b> customer buys for {inr(1000)} → gets <b>{fmtPoints(examplePts)} points</b> (worth {inr(pointsValue(examplePts, preview))}).
                Next time, those points can be taken off their bill, and the new bill earns {form.earnPercent || 0}% again.
              </div>

              <button className="adm-btn primary block" style={{ marginTop: 14 }} disabled={saving}>
                <FiSave /> {saving ? 'Saving…' : 'Save settings'}
              </button>
              {settings?.updatedAt && <p className="adm-hint" style={{ marginTop: 8 }}>Last changed {fmtDate(settings.updatedAt, true)}</p>}
            </form>
          )}

          <div className="adm-card" style={{ marginTop: 16 }}>
            <h2 className="adm-card-title" style={{ marginBottom: 4 }}>Free gifts for points</h2>
            <p className="adm-card-sub" style={{ marginBottom: 12 }}>
              Jo customer bill me points minus nahi karwana chahta, wo points se ye gift le sakta hai.
            </p>
            <form className="lp-gift-add" onSubmit={addGift}>
              <input className="adm-input" placeholder="New gift, e.g. Wall hook" maxLength={100} value={newGift.name}
                onChange={e => setNewGift(g => ({ ...g, name: e.target.value }))} aria-label="Gift name" />
              <input className="adm-input" type="number" inputMode="numeric" min="1" step="1" placeholder="Points" value={newGift.pointsCost}
                onChange={e => setNewGift(g => ({ ...g, pointsCost: e.target.value }))} aria-label="Points needed" style={{ width: 90 }} />
              <button className="adm-btn primary" disabled={busy}><FiPlus /> Add</button>
            </form>
            {!gifts ? <div className="adm-skel" style={{ height: 80, marginTop: 10 }} /> : gifts.length === 0 ? (
              <p className="adm-card-sub" style={{ marginTop: 10 }}>No gifts yet — add wall hooks, whistle… above.</p>
            ) : (
              <div className="lp-gifts">
                {gifts.map(g => (
                  <div key={g.id} className={`lp-gift ${g.active ? '' : 'off'}`}>
                    <span className="lp-gift-name">{g.name}</span>
                    <input className="adm-input" type="number" min="1" step="1" defaultValue={g.pointsCost} aria-label={`Points for ${g.name}`}
                      onBlur={e => { const v = Math.floor(Number(e.target.value)); if (v >= 1 && v !== g.pointsCost) updateGift(g, { pointsCost: v }); }} />
                    <span className="adm-card-sub">pts</span>
                    <label className="lp-gift-on" title="Show at the counter">
                      <input type="checkbox" checked={g.active} onChange={e => updateGift(g, { active: e.target.checked })} /> On
                    </label>
                    <button type="button" className="adm-icon-btn" onClick={() => removeGift(g)} aria-label={`Remove ${g.name}`}><FiTrash2 /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {open && (
        <div className="adm-modal-backdrop" onClick={() => setOpen(null)}>
          <div className="adm-modal" role="dialog" aria-label="Customer points" onClick={e => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>{open.customerName || open.customerPhone}</h3>
              <button className="adm-icon-btn" onClick={() => setOpen(null)} aria-label="Close"><FiX /></button>
            </div>
            <div className="adm-modal-body">
              <div className="lp-balance">
                <div><span className="adm-card-sub">Balance</span><b>{fmtPoints(open.balance)} pts</b><span>{inr(open.balanceValue)}</span></div>
                <div><span className="adm-card-sub">Earned</span><b>{fmtPoints(open.totalEarned)}</b></div>
                <div><span className="adm-card-sub">Used</span><b>{fmtPoints(open.totalRedeemed)}</b></div>
              </div>
              <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
                <button className="adm-btn sm" onClick={() => setAdjust({ phone: open.customerPhone, name: open.customerName || '', sign: 1, points: '', note: '' })}><FiPlus /> Add</button>
                <button className="adm-btn sm" onClick={() => setAdjust({ phone: open.customerPhone, name: open.customerName || '', sign: -1, points: '', note: '' })}><FiMinus /> Remove</button>
                <Link className="adm-btn sm ghost" href={`/admin/dues/${open.customerPhone}`}>Khata</Link>
              </div>
              {(gifts || []).some(g => g.active) && (
                <div className="lp-give">
                  <FiGift />
                  <select className="adm-input" value={giftFor} onChange={e => setGiftFor(e.target.value)} aria-label="Choose a gift">
                    <option value="">Free gift do…</option>
                    {gifts.filter(g => g.active).map(g => (
                      <option key={g.id} value={g.id} disabled={g.pointsCost > open.balance}>
                        {g.name} — {fmtPoints(g.pointsCost)} pts{g.pointsCost > open.balance ? ' (points kam hai)' : ''}
                      </option>
                    ))}
                  </select>
                  <button className="adm-btn sm primary" disabled={!giftFor || busy} onClick={giveGift}>Give</button>
                </div>
              )}
              {open.transactions.length === 0 ? <p className="adm-card-sub">No points activity yet.</p> : (
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>Date</th><th>What</th><th className="num">Points</th><th className="num">Balance</th></tr></thead>
                    <tbody>
                      {open.transactions.map(t => (
                        <tr key={t.id}>
                          <td>{fmtDate(t.createdAt, true)}</td>
                          <td>
                            {TX_LABEL[t.type] || t.type}
                            {t.billNumber && <> · {t.billId ? <Link href={`/admin/bills/${t.billId}`}>{t.billNumber}</Link>
                              : t.orderId ? <Link href={`/admin/orders/${t.orderId}`}>{t.billNumber}</Link> : t.billNumber}</>}
                            {t.amount != null && <div className="adm-card-sub">{t.type === 'EARN' ? `on ${inr(t.amount)}` : t.type === 'REDEEM' ? `${inr(t.amount)} off` : ''}</div>}
                            {t.note && (t.type !== 'EARN' || t.orderId) && <div className="adm-card-sub">{t.note}</div>}
                          </td>
                          <td className={`num ${t.points < 0 ? 'text-danger' : 'text-success'}`}><b>{t.points > 0 ? '+' : ''}{fmtPoints(t.points)}</b></td>
                          <td className="num">{fmtPoints(t.balanceAfter)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {adjust && (
        <div className="adm-modal-backdrop" onClick={() => setAdjust(null)}>
          <form className="adm-modal" onClick={e => e.stopPropagation()} onSubmit={saveAdjust}>
            <div className="adm-modal-head">
              <h3>{adjust.sign > 0 ? 'Add points' : 'Remove points'}</h3>
              <button type="button" className="adm-icon-btn" onClick={() => setAdjust(null)} aria-label="Close"><FiX /></button>
            </div>
            <div className="adm-modal-body">
              <div className="adm-chips" style={{ marginBottom: 12 }}>
                <button type="button" className={`adm-chip ${adjust.sign > 0 ? 'active' : ''}`} onClick={() => setAdjust(a => ({ ...a, sign: 1 }))}>Add</button>
                <button type="button" className={`adm-chip ${adjust.sign < 0 ? 'active' : ''}`} onClick={() => setAdjust(a => ({ ...a, sign: -1 }))}>Remove</button>
              </div>
              <div className="adm-field">
                <label className="adm-label">Mobile number <span className="req">*</span></label>
                <input className="adm-input" {...PHONE_INPUT_PROPS} value={adjust.phone}
                  onChange={e => setAdjust(a => ({ ...a, phone: phoneInput(e.target.value) }))} />
              </div>
              <div className="adm-field">
                <label className="adm-label">Name</label>
                <input className="adm-input" value={adjust.name} placeholder="Optional"
                  onChange={e => setAdjust(a => ({ ...a, name: e.target.value }))} />
              </div>
              <div className="adm-field">
                <label className="adm-label">Points <span className="req">*</span></label>
                <input className="adm-input" type="number" inputMode="numeric" min="1" step="1" value={adjust.points}
                  onChange={e => setAdjust(a => ({ ...a, points: e.target.value }))} />
              </div>
              <div className="adm-field">
                <label className="adm-label">Reason <span className="req">*</span></label>
                <input className="adm-input" maxLength={300} placeholder="e.g. opening balance from old register" value={adjust.note}
                  onChange={e => setAdjust(a => ({ ...a, note: e.target.value }))} />
              </div>
              <button className="adm-btn primary block" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        </div>
      )}

      <style jsx>{`
        .lp-switch { display: flex; align-items: center; gap: 10px; font-weight: 700; margin-bottom: 14px; cursor: pointer; }
        .lp-switch input { width: 18px; height: 18px; accent-color: var(--adm-primary); }
        .lp-gift-add { display: flex; gap: 8px; flex-wrap: wrap; }
        .lp-gift-add > :global(.adm-input:first-child) { flex: 1; min-width: 150px; }
        .lp-gifts { display: flex; flex-direction: column; gap: 6px; margin-top: 12px; }
        .lp-gift { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border: 1px solid var(--adm-border); border-radius: 10px; }
        .lp-gift.off { opacity: 0.55; }
        .lp-gift-name { flex: 1; font-weight: 600; min-width: 0; }
        .lp-gift :global(.adm-input) { width: 76px; height: 34px; }
        .lp-gift-on { display: flex; align-items: center; gap: 4px; font-size: 0.82rem; cursor: pointer; }
        .lp-give { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; padding: 8px 10px; border-radius: 10px; background: var(--adm-primary-soft); }
        .lp-give :global(select) { flex: 1; height: 36px; }
        .lp-check { display: flex; align-items: flex-start; gap: 10px; padding: 6px 0; cursor: pointer; font-size: 0.9rem; }
        .lp-check input { width: 17px; height: 17px; margin-top: 2px; accent-color: var(--adm-primary); }
        .lp-example { margin-top: 4px; padding: 10px 12px; border-radius: 10px; background: var(--adm-primary-soft); font-size: 0.86rem; line-height: 1.5; }
        .lp-balance { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
        .lp-balance div { display: flex; flex-direction: column; padding: 10px; border: 1px solid var(--adm-border); border-radius: 10px; }
        .lp-balance b { font-size: 1.1rem; }
      `}</style>
    </>
  );
}

LoyaltyPage.getLayout = adminLayout('Loyalty Points');
