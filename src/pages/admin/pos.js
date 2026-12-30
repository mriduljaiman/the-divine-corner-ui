// ============ pages/admin/pos.js — counter billing ============
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  FiCamera, FiCameraOff, FiSearch, FiTrash2, FiMinus, FiPlus, FiEye, FiEyeOff, FiUser, FiPhone,
  FiCheckCircle, FiX, FiShoppingCart, FiAlertTriangle, FiFileText, FiEdit3, FiGift, FiBookOpen,
} from 'react-icons/fi';
import { adminLayout } from '../../components/admin/AdminLayout';
import BillShare from '../../components/admin/BillShare';
import Scanner from '../../components/admin/Scanner';
import { adminService } from '../../services/adminService';
import { showToast } from '../../utils/toast';
import { inr, normalizePhone, apiError, todayIso, phoneInput, PHONE_INPUT_PROPS, canPickContact, pickContact } from '../../utils/format';
import { invalidateDues } from '../../utils/dues';
import { extractCode, addToLines, billTotals, loadDraft, saveDraft, clearDraft, beep } from '../../utils/pos';
import { cloudinaryPad } from '../../utils/cloudinary';
import { pointsFor, pointsValue, pointsCovering, fmtPoints, getLoyaltyRules, getActiveGifts } from '../../utils/loyalty';
import { counterStock } from '../../utils/stock';


const METHODS = [['CASH', 'Cash'], ['UPI', 'UPI'], ['CARD', 'Card']];
const emptyCustomer = () => ({
  phone: '', name: '', notes: '', method: 'CASH', paid: '', fullPaid: true, dueDate: '', finalPrice: '', shortfall: '', billDate: '',
  usePoints: false, redeemPoints: '', gifts: [], useAdvance: false, extraTo: '',
});
const emptyManual = () => ({ name: '', qty: '1', price: '' });

export default function PosPage() {
  const router = useRouter();
  const [lines, setLines] = useState([]);
  const [customer, setCustomer] = useState(emptyCustomer());
  const [hydrated, setHydrated] = useState(false);
  const [camera, setCamera] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showCost, setShowCost] = useState(new Set());
  const [flash, setFlash] = useState(null);
  const [prevDue, setPrevDue] = useState(null);
  const [advance, setAdvance] = useState(0);            // customer's money lying with the shop
  const autoNameRef = useRef('');                       // name we filled in from the number (safe to replace)
  const [custQuery, setCustQuery] = useState(null);     // { field: 'name'|'phone', q } being typed → customer search
  const [custHits, setCustHits] = useState([]);         // billing + registered customers matching it
  const [contactsOk, setContactsOk] = useState(false);  // phone supports picking from its contact list
  const [saving, setSaving] = useState(false);
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState(null);
  const [manual, setManual] = useState(null);           // hand-typed item form
  const [loyaltyRules, setLoyaltyRules] = useState(null);
  const [points, setPoints] = useState(null);           // customer's loyalty account
  const [giftList, setGiftList] = useState([]);         // free gifts that can be taken for points
  const [editing, setEditing] = useState(null);         // saved bill being changed (?edit=<id>)
  const editOldRef = useRef({});                        // productId -> qty on the bill before editing

  const cacheRef = useRef(new Map());   // code -> product, avoids re-fetching on repeated scans
  const pendingRef = useRef(new Set()); // codes being looked up right now
  const inputRef = useRef(null);

  // the mobile Scan button opens the camera straight away
  useEffect(() => {
    if (router.query.scan === '1') setCamera(true);
  }, [router.query.scan]);

  // ---------- draft persistence (survives refresh / accidental navigation); edit mode loads the saved bill instead
  const editId = typeof router.query.edit === 'string' ? router.query.edit : null;
  useEffect(() => {
    if (!router.isReady) return;
    if (!editId) {
      const d = loadDraft();
      setLines(d.lines || []);
      setCustomer(c => ({ ...c, ...(d.customer || {}) }));
      setHydrated(true);
      return;
    }
    adminService.bill(editId).then(({ data: b }) => {
      if (b.voided) { showToast.error('A void bill cannot be edited'); router.replace(`/admin/bills/${b.id}`); return; }
      const old = {};
      const ls = b.items.map((i, idx) => {
        const before = Number(i.subtotal) + Number(i.pointsDiscount || 0);   // price before points were used
        // full price again (MRP or the higher typed price); the bargain comes back as "final price" below
        const unit = Math.round((Math.max(Number(i.mrp || 0) * i.quantity, before) / i.quantity) * 100) / 100;
        if (i.productId) old[i.productId] = (old[i.productId] || 0) + i.quantity;
        return i.productId
          ? { productId: i.productId, name: i.productName, sku: i.productSku, mrp: Number(i.mrp), cost: i.costPrice != null ? Number(i.costPrice) : null, stock: 9999, unitPrice: unit, qty: i.quantity }
          : { productId: `m-${idx}-${b.id.slice(0, 6)}`, manual: true, name: i.productName, sku: null, mrp: unit, cost: null, stock: 9999, unitPrice: unit, qty: i.quantity };
      });
      editOldRef.current = old;
      const fullTotal = Math.round(ls.reduce((t, l) => t + l.unitPrice * l.qty, 0) * 100) / 100;
      const beforePoints = Math.round((Number(b.total) + Number(b.loyaltyRedeemedValue || 0)) * 100) / 100;
      const methodOk = ['CASH', 'UPI', 'CARD'].includes(b.paymentMethod);
      const later = (b.payments || []).filter(x => x.paymentMethod !== 'WRITE_OFF').reduce((t, x) => t + Number(x.amount), 0);
      const writtenOff = Number(b.writtenOff || 0);
      const atBilling = b.paidAtBilling != null ? Number(b.paidAtBilling) : Number(b.amountPaid) - later;
      setLines(ls);
      setCustomer({
        ...emptyCustomer(),
        phone: b.customerPhone, name: b.customerName || '', notes: b.notes || '',
        method: methodOk ? b.paymentMethod : 'CASH',
        fullPaid: Number(b.amountDue) === 0,
        paid: Number(b.amountDue) === 0 ? '' : String(atBilling),
        shortfall: Number(b.amountDue) > 0 ? 'DUE' : '',
        dueDate: b.dueDate || '',
        usePoints: b.loyaltyPointsRedeemed > 0,
        gifts: b.loyaltyGiftIds || [],
        redeemPoints: b.loyaltyPointsRedeemed > 0 ? String(b.loyaltyPointsRedeemed) : '',
        finalPrice: fullTotal - beforePoints > 0.004 ? String(beforePoints) : '',
        billDate: (b.billDate || '').slice(0, 10),
      });
      setEditing({ ...b, already: Math.round((later + writtenOff) * 100) / 100 });
      setHydrated(true);
    }).catch(err => { showToast.error(apiError(err, 'Bill not found')); router.replace('/admin/bills'); });
  }, [router.isReady, editId]);
  useEffect(() => {
    if (hydrated && !editId) saveDraft({ lines, customer });
  }, [lines, customer, hydrated, editId]);

  // Latest lines, updated synchronously so back-to-back scans (before React re-renders) count correctly
  const linesRef = useRef(lines);
  useEffect(() => { linesRef.current = lines; }, [lines]);

  const addProduct = useCallback((product) => {
    if (product.active === false) {
      beep(false);
      showToast.error(`${product.name} is not active`);
      return;
    }
    const existing = linesRef.current.find(l => l.productId === product.id);
    // while editing, the qty already on the bill is still "ours" on top of the shelf stock
    const onBill = editOldRef.current[product.id] || 0;
    const available = counterStock(product) + onBill;
    if ((existing?.qty || 0) + 1 > available) {
      beep(false);
      showToast.error(`Only ${available} available for ${product.name}`);
      return;
    }
    let next = addToLines(linesRef.current, product);
    if (onBill) next = next.map(l => (l.productId === product.id ? { ...l, stock: available } : l));
    linesRef.current = next;
    setLines(next);
    beep(true);
    setFlash(product.id);
    setTimeout(() => setFlash(f => (f === product.id ? null : f)), 700);
  }, []);

  const addByCode = useCallback(async (raw) => {
    const code = extractCode(raw);
    if (!code) return;
    const cached = cacheRef.current.get(code.toUpperCase());
    if (cached) { addProduct(cached); return; }
    if (pendingRef.current.has(code)) return;
    pendingRef.current.add(code);
    try {
      const { data } = await adminService.lookup(code);
      cacheRef.current.set(code.toUpperCase(), data);
      addProduct(data);
    } catch (err) {
      beep(false);
      showToast.error(err.response?.status === 404 ? `No product for "${code}"` : apiError(err));
    } finally {
      pendingRef.current.delete(code);
    }
  }, [addProduct]);

  // ---------- USB / Bluetooth scanners type fast and press Enter; catch them anywhere on the page
  useEffect(() => {
    let buf = '';
    let last = 0;
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const now = Date.now();
      if (now - last > 60) buf = '';
      last = now;
      if (e.key === 'Enter') {
        if (buf.length >= 4) { e.preventDefault(); addByCode(buf); }
        buf = '';
      } else if (e.key.length === 1) {
        buf += e.key;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [addByCode]);

  // ---------- product search (debounced)
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setResults([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await adminService.searchProducts({ search: q, size: 8 });
        setResults(data.content || []);
      } catch { setResults([]); }
      finally { setSearching(false); }
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const submitQuery = async (e) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    const exact = results.find(r => r.barcode?.toUpperCase() === q.toUpperCase() || r.sku?.toUpperCase() === q.toUpperCase());
    if (exact) addProduct(exact);
    else if (results.length === 1) addProduct(results[0]);
    else await addByCode(q);
    setQuery('');
    setResults([]);
  };

  // ---------- previous due for the entered phone
  const phone = normalizePhone(customer.phone);
  useEffect(() => {
    setPrevDue(null);
    setAdvance(0);
    if (!phone) return;
    let alive = true;
    adminService.advanceBalance(phone).then(({ data }) => { if (alive) setAdvance(Number(data.advance || 0)); }).catch(() => {});
    adminService.customerBills(phone).then(({ data }) => {
      if (!alive) return;
      const due = data.filter(b => !b.voided).reduce((s, b) => s + Number(b.amountDue || 0), 0);
      setPrevDue({ due, bills: data.length });
    }).catch(() => {});
    // name is looked up on the server (bills, loyalty, registered customers, online orders), so it works on any device.
    // A name we filled earlier is replaced when the number changes; a name typed by hand is never touched.
    adminService.customerName(phone).then(({ data }) => {
      if (!alive) return;
      const name = data?.name || '';
      setCustomer(c => {
        const mine = !c.name.trim() || c.name === autoNameRef.current;
        if (!mine) return c;
        autoNameRef.current = name;
        return { ...c, name };
      });
    }).catch(() => {});
    return () => { alive = false; };
  }, [phone]);

  // ---------- customer search while typing a name (or part of a number): billing + registered customers, like '%q%'
  useEffect(() => {
    const q = (custQuery?.q || '').trim();
    if (q.length < 2 || (custQuery.field === 'phone' && (q.length < 3 || q.length >= 10))) { setCustHits([]); return; }
    let alive = true;
    const t = setTimeout(() => {
      adminService.searchCustomers(q, 8).then(({ data }) => { if (alive) setCustHits(data || []); }).catch(() => {});
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [custQuery]);

  const pickCustomer = (hit) => {
    autoNameRef.current = '';   // a picked name counts as typed: the number lookup won't replace it
    setCustomer(c => ({ ...c, phone: hit.phone, name: hit.name || c.name }));
    setCustQuery(null);
    setCustHits([]);
  };

  const custSuggestions = (field) => custQuery?.field === field && custHits.length > 0 && (
    <div className="pos-results pos-cust-results" role="listbox">
      {custHits.map(h => (
        <button key={h.phone} type="button" className="pos-result" role="option" aria-selected="false"
          onMouseDown={e => e.preventDefault()} onClick={() => pickCustomer(h)}>
          <FiUser />
          <span style={{ flex: 1, textAlign: 'left' }}><b>{h.name || '—'}</b> <span className="text-muted">· {h.phone}</span></span>
          <span className={`adm-badge ${h.source === 'REGISTERED' ? 'info' : 'success'}`}>
            {h.source === 'BOTH' ? 'Billing + Registered' : h.source === 'REGISTERED' ? 'Registered' : 'Billing'}
          </span>
        </button>
      ))}
    </div>
  );

  useEffect(() => { setContactsOk(canPickContact()); }, []);
  const fromContacts = async () => {
    try {
      const picked = await pickContact();
      if (!picked) return;
      if (!/^[6-9]\d{9}$/.test(picked.phone)) { showToast.error('That contact has no valid 10-digit mobile number'); return; }
      setCustomer(c => {
        const keepTyped = c.name.trim() && c.name !== autoNameRef.current;
        const name = keepTyped ? c.name : picked.name;
        autoNameRef.current = keepTyped ? autoNameRef.current : name;
        return { ...c, phone: picked.phone, name };
      });
    } catch {
      showToast.error('Could not open contacts');
    }
  };

  // ---------- loyalty points
  useEffect(() => {
    getLoyaltyRules().then(setLoyaltyRules).catch(() => {});
    getActiveGifts().then(setGiftList).catch(() => {});
  }, []);
  useEffect(() => {
    setPoints(null);
    if (!phone || !loyaltyRules?.enabled) return;
    let alive = true;
    adminService.loyaltyCustomer(phone).then(({ data }) => { if (alive) setPoints(data); }).catch(() => {});
    return () => { alive = false; };
  }, [phone, loyaltyRules?.enabled, done]);

  const totals = useMemo(() => billTotals(lines), [lines]);
  const r2 = (n) => Math.round(n * 100) / 100;
  // Bargain on the whole bill: "₹30 ka saman, ₹20 final" -> ₹10 discount, nothing due
  const finalNum = Number(customer.finalPrice);
  const finalSet = customer.finalPrice !== '' && finalNum > 0 && finalNum < totals.total;
  const priceDiscount = finalSet ? r2(totals.total - finalNum) : 0;
  const priced = r2(totals.total - priceDiscount);
  // Loyalty points come off after the bargain
  const loyaltyOn = !!loyaltyRules?.enabled;
  // editing on the same number: this bill's own points are undone first, so they count as available
  const samePhoneEdit = editing && phone === editing.customerPhone;
  const balance = Number(points?.balance || 0)
    + (samePhoneEdit ? Number(editing.loyaltyPointsRedeemed || 0) + Number(editing.loyaltyGiftPoints || 0) - Number(editing.loyaltyPointsEarned || 0) : 0);
  // free gifts chosen for this bill (paid with points, not money)
  const chosenGifts = (customer.gifts || []).map(id => giftList.find(g => g.id === id)).filter(Boolean);
  const giftPts = chosenGifts.reduce((t, g) => t + Number(g.pointsCost), 0);
  const canRedeem = loyaltyOn && balance > 0 && balance >= Number(loyaltyRules?.minRedeemPoints || 0);
  // money off with points only on bills of at least the admin's minimum (e.g. Rs 300); gifts are always allowed
  const minBill = Number(loyaltyRules?.redeemMinBill || 0);
  const billTooSmall = minBill > 0 && priced < minBill;
  const maxRedeem = canRedeem && !billTooSmall ? Math.max(0, Math.min(balance - giftPts, pointsCovering(priced, loyaltyRules))) : 0;
  const redeemPts = canRedeem && customer.usePoints
    ? Math.min(maxRedeem, Math.max(0, Math.floor(customer.redeemPoints === '' ? maxRedeem : Number(customer.redeemPoints) || 0)))
    : 0;
  const redeemValue = pointsValue(redeemPts, loyaltyRules);
  const afterPoints = r2(priced - redeemValue);
  // money settled on this bill after billing (dues received / written off) — only when editing
  const already = editing ? editing.already : 0;
  // customer's advance pays first, the rest comes as money now (an edited bill keeps the advance it already used)
  const advanceUsed = !editing && customer.useAdvance ? r2(Math.min(advance, afterPoints)) : 0;
  const settled = r2(already + advanceUsed);
  const toPay = Math.max(0, r2(afterPoints - settled));
  const paidNow = Math.max(Number(customer.paid || 0), 0);
  const received = customer.fullPaid ? afterPoints : Math.min(r2(paidNow + settled), afterPoints);
  // gave more than the bill (₹100 for ₹90): against the old due, kept as advance, or handed back
  const extra = !editing && !customer.fullPaid && lines.length > 0 ? Math.max(0, r2(paidNow - toPay)) : 0;
  const oldDue = Number(prevDue?.due || 0);
  const extraTo = customer.extraTo === 'OLD_DUE' && !(oldDue > 0) ? '' : customer.extraTo;
  const extraForDue = extraTo === 'OLD_DUE' ? r2(Math.min(extra, oldDue)) : 0;
  const extraForAdvance = extraTo === 'OLD_DUE' ? r2(extra - extraForDue) : extraTo === 'ADVANCE' ? extra : 0;
  const gap = r2(afterPoints - received);
  // When less money comes in, the cashier must say whether the rest is a bargain or udhaar
  const billDiscount = r2(priceDiscount + (gap > 0 && customer.shortfall === 'DISCOUNT' ? gap : 0));
  const payable = r2(totals.total - billDiscount - redeemValue);
  const willEarn = loyaltyOn ? pointsFor(payable, loyaltyRules) : 0;
  const due = gap > 0 && customer.shortfall === 'DUE' ? gap : 0;

  const updateLine = (id, patch) => setLines(prev => prev.map(l => (l.productId === id ? { ...l, ...patch } : l)));
  const removeLine = (id) => setLines(prev => prev.filter(l => l.productId !== id));
  const toggleCost = (id) => setShowCost(prev => {
    const n = new Set(prev);
    n.has(id) ? n.delete(id) : n.add(id);
    return n;
  });

  const errors = {
    phone: !phone ? 'Enter a valid 10-digit mobile number' : '',
    lines: lines.length === 0 ? 'Scan or add at least one product' : '',
    names: lines.some(l => l.manual && !String(l.name || '').trim()) ? 'Every typed item needs a name' : '',
    price: lines.some(l => !(Number(l.unitPrice) > 0)) ? 'Every item needs a price' : '',
    finalPrice: customer.finalPrice !== '' && !(finalNum > 0 && finalNum <= totals.total)
      ? `Final price must be between ₹1 and ${inr(totals.total)}` : '',
    paid: !customer.fullPaid && (customer.paid === '' || Number(customer.paid) < 0 || (editing && Number(customer.paid) > toPay))
      ? (editing ? `Received amount must be between ₹0 and ${inr(toPay)}` : 'Enter the amount received') : '',
    extra: extra > 0 && !extraTo ? `${inr(extra)} zyada mila — choose: ${oldDue > 0 ? 'purana udhaar, ' : ''}advance ya wapas` : '',
    already: already > 0 && afterPoints < already ? `${inr(already)} was already received later on this bill — total can't be less` : '',
    billDate: customer.billDate && customer.billDate > todayIso() ? 'Bill date cannot be in the future' : '',
    shortfall: gap > 0 && !customer.shortfall ? `₹${gap} kam mila — choose: bargain discount or udhaar (due)` : '',
  };
  const invalid = Object.values(errors).some(Boolean);

  const saveBill = async () => {
    setTouched(true);
    if (invalid) { showToast.error(Object.values(errors).find(Boolean)); return; }
    setSaving(true);
    try {
      const payload = {
        customerName: customer.name.trim() || null,
        customerPhone: phone,
        paymentMethod: customer.method,
        amountPaid: r2(Math.max(0, received - settled)),
        useAdvance: advanceUsed > 0 ? advanceUsed : null,
        extraAmount: extra > 0 && extraTo !== 'RETURN' ? extra : null,
        extraTo: extra > 0 && extraTo !== 'RETURN' ? extraTo : null,
        billDiscount: billDiscount > 0 ? billDiscount : null,
        redeemPoints: redeemPts > 0 ? redeemPts : null,
        giftIds: canRedeem && chosenGifts.length ? chosenGifts.map(g => g.id) : null,
        notes: customer.notes.trim() || null,
        dueDate: due > 0 && customer.dueDate ? customer.dueDate : null,
        billDate: customer.billDate || null,
        items: lines.map(l => (l.manual
          ? { productId: null, name: l.name.trim(), quantity: l.qty, unitPrice: Number(l.unitPrice) }
          : { productId: l.productId, quantity: l.qty, unitPrice: Number(l.unitPrice) })),
      };
      if (editing) {
        await adminService.updateBill(editing.id, payload);
        invalidateDues();
        showToast.success(`Bill ${editing.billNumber} updated`);
        router.replace(`/admin/bills/${editing.id}`);
        return;
      }
      const { data } = await adminService.createBill(payload);
      cacheRef.current.clear(); // stock changed
      clearDraft();
      setLines([]);
      setCustomer(emptyCustomer());
      setTouched(false);
      setShowCost(new Set());
      invalidateDues();
      setDone(data);
      beep(true);
    } catch (err) {
      showToast.error(apiError(err, 'Could not save the bill'));
    } finally {
      setSaving(false);
    }
  };

  // ---------- items that are not in the product list (typed by hand, no stock change)
  const addManual = (e) => {
    e.preventDefault();
    const name = manual.name.trim();
    const qty = Math.floor(Number(manual.qty));
    const price = Number(manual.price);
    if (!name) { showToast.error('Item name likho'); return; }
    if (!(qty >= 1)) { showToast.error('Qty kam se kam 1'); return; }
    if (!(price > 0)) { showToast.error('Price daalo'); return; }
    const line = {
      productId: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, manual: true,
      name, sku: null, mrp: price, cost: null, stock: 9999, unitPrice: price, qty,
    };
    setLines(prev => [line, ...prev]);
    setManual(emptyManual());
    beep(true);
  };

  const clearAll = () => {
    if (lines.length && !confirm('Clear this bill?')) return;
    setLines([]);
    setCustomer(emptyCustomer());
    setTouched(false);
  };

  return (
    <div className="pos">
      {/* ------------------------------------------------ left: scan + items */}
      <section className="pos-left">
        {editing && (
          <div className="pos-editing">
            <FiEdit3 /> <span>Editing bill <b>{editing.billNumber}</b> — items, price, points, payment, notes, mobile sab change kar sakte ho.</span>
            <Link href={`/admin/bills/${editing.id}`} className="adm-btn sm ghost">Cancel</Link>
          </div>
        )}
        <div className="adm-card pos-scan-card">
          <form onSubmit={submitQuery} className="pos-search">
            <div className="adm-input-group" style={{ flex: 1 }}>
              <FiSearch />
              <input
                ref={inputRef}
                className="adm-input"
                placeholder="Scan, type barcode / SKU, or search name…"
                value={query}
                onChange={e => setQuery(e.target.value)}
                autoComplete="off"
                aria-label="Scan or search product"
              />
            </div>
            <button type="button" className={`adm-btn ${camera ? 'primary' : ''}`} onClick={() => setCamera(c => !c)}>
              {camera ? <FiCameraOff /> : <FiCamera />} <span className="adm-hide-mobile">{camera ? 'Stop' : 'Camera'}</span>
            </button>
          </form>

          {(results.length > 0 || searching) && (
            <div className="pos-results">
              {searching && <div className="pos-result muted">Searching…</div>}
              {results.map(p => (
                <button key={p.id} type="button" className="pos-result" onClick={() => { addProduct(p); setQuery(''); setResults([]); inputRef.current?.focus(); }}>
                  {p.images?.[0] ? <img src={cloudinaryPad(p.images[0], 80, 80)} alt="" className="adm-thumb" /> : <span className="adm-thumb" />}
                  <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <span className="adm-truncate" style={{ display: 'block', fontWeight: 600 }}>{p.name}</span>
                    <span className="adm-card-sub">{p.sku} · {p.stockQuantity} in stock</span>
                  </span>
                  <b>{inr(p.discountPrice || p.price)}</b>
                </button>
              ))}
            </div>
          )}

          {camera && (
            <div style={{ marginTop: 12 }}>
              <Scanner onScan={addByCode} />
              <p className="adm-hint" style={{ marginTop: 6, textAlign: 'center' }}>
                Point the camera at the label&apos;s barcode — each scan adds 1 qty.
              </p>
            </div>
          )}
        </div>

        <div className="adm-card" style={{ marginTop: 16 }}>
          <div className="adm-card-head">
            <h2 className="adm-card-title"><FiShoppingCart style={{ verticalAlign: -2 }} /> Items ({totals.qty})</h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="adm-btn sm" onClick={() => setManual(m => (m ? null : emptyManual()))}>
                <FiEdit3 /> Type item
              </button>
              <button type="button" className="adm-btn sm ghost" onClick={() => setShowCost(s => (s.size === lines.length ? new Set() : new Set(lines.map(l => l.productId))))}
                disabled={!lines.length} title="Show / hide buying prices">
                {showCost.size && showCost.size === lines.length ? <FiEyeOff /> : <FiEye />} Cost
              </button>
              <button type="button" className="adm-btn sm danger" onClick={clearAll} disabled={!lines.length}>Clear</button>
            </div>
          </div>

          {manual && (
            <form className="pos-manual" onSubmit={addManual}>
              <div className="adm-card-sub" style={{ marginBottom: 8 }}>Item list me nahi hai? Naam, qty aur price likh ke add karo (stock change nahi hoga).</div>
              <div className="pos-manual-row">
                <input className="adm-input" placeholder="Item name" maxLength={200} autoFocus value={manual.name}
                  onChange={e => setManual(m => ({ ...m, name: e.target.value }))} aria-label="Item name" />
                <input className="adm-input" type="number" inputMode="numeric" min="1" step="1" placeholder="Qty" value={manual.qty}
                  onChange={e => setManual(m => ({ ...m, qty: e.target.value }))} aria-label="Quantity" style={{ width: 80 }} />
                <input className="adm-input" type="number" inputMode="decimal" min="0" step="0.01" placeholder="Price ₹ (each)" value={manual.price}
                  onChange={e => setManual(m => ({ ...m, price: e.target.value }))} aria-label="Price per unit" style={{ width: 130 }} />
                <button className="adm-btn primary"><FiPlus /> Add</button>
              </div>
            </form>
          )}

          {lines.length === 0 ? (
            <div className="adm-empty">
              <FiCamera />
              <h3>Scan a product to start the bill</h3>
              <p>Use the camera, a USB scanner, search above — or &quot;Type item&quot; for things not in the list.</p>
            </div>
          ) : (
            <div className="pos-lines">
              {lines.map(l => {
                const margin = l.cost != null ? Number(l.unitPrice || 0) - l.cost : null;
                const costOpen = showCost.has(l.productId);
                const bargained = Number(l.unitPrice) < l.mrp;
                return (
                  <div key={l.productId} className={`pos-line ${flash === l.productId ? 'flash' : ''}`}>
                    <div className="pos-line-main">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        {l.manual ? (
                          <input className={`adm-input pos-line-name-input ${touched && !l.name.trim() ? 'invalid' : ''}`} value={l.name}
                            maxLength={200} onChange={e => updateLine(l.productId, { name: e.target.value })} aria-label="Item name" />
                        ) : <div className="pos-line-name">{l.name}</div>}
                        <div className="adm-card-sub">
                          {l.manual ? <span className="adm-badge neutral">Typed item · no stock</span> : <>{l.sku} · MRP {inr(l.mrp)}{l.stock < 9999 ? ` · ${l.stock - l.qty} left` : ''}</>}
                        </div>
                      </div>
                      {!l.manual && (
                        <button type="button" className="adm-icon-btn" onClick={() => toggleCost(l.productId)}
                          aria-label="Show buying price" title="Show buying price">
                          {costOpen ? <FiEyeOff /> : <FiEye />}
                        </button>
                      )}
                      <button type="button" className="adm-icon-btn" onClick={() => removeLine(l.productId)} aria-label="Remove item">
                        <FiTrash2 />
                      </button>
                    </div>

                    {costOpen && (
                      <div className={`pos-cost ${margin != null && margin < 0 ? 'loss' : ''}`}>
                        {l.cost == null ? 'Buying price not set for this product' : (
                          <>Bought at <b>{inr(l.cost)}</b> · Margin <b>{inr(margin)}</b>/unit
                            {margin < 0 && <> <FiAlertTriangle /> selling below cost</>}</>
                        )}
                      </div>
                    )}

                    <div className="pos-line-controls">
                      <label className="pos-price">
                        <span>Price ₹</span>
                        <input
                          type="number" inputMode="decimal" min="0" step="0.01"
                          className={`adm-input ${touched && !(Number(l.unitPrice) > 0) ? 'invalid' : ''}`}
                          value={l.unitPrice}
                          onChange={e => updateLine(l.productId, l.manual ? { unitPrice: e.target.value, mrp: Number(e.target.value) || 0 } : { unitPrice: e.target.value })}
                          aria-label={`Selling price for ${l.name}`}
                        />
                      </label>
                      <div className="pos-qty">
                        <button type="button" onClick={() => updateLine(l.productId, { qty: Math.max(1, l.qty - 1) })} disabled={l.qty <= 1} aria-label="Decrease"><FiMinus /></button>
                        <span>{l.qty}</span>
                        <button type="button" onClick={() => updateLine(l.productId, { qty: Math.min(l.stock, l.qty + 1) })} disabled={l.qty >= l.stock} aria-label="Increase"><FiPlus /></button>
                      </div>
                      <div className="pos-line-total">
                        {bargained && <s className="text-muted">{inr(l.mrp * l.qty)}</s>}
                        <b>{inr(Number(l.unitPrice || 0) * l.qty)}</b>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ------------------------------------------------ right: customer + payment */}
      <aside className="pos-right">
        <div className="adm-card">
          <h2 className="adm-card-title" style={{ marginBottom: 14 }}>Customer</h2>
          <div className="adm-field">
            <label className="adm-label" htmlFor="pos-phone">Mobile number <span className="req">*</span></label>
            <div className="adm-input-group">
              <FiPhone />
              <input id="pos-phone" className={`adm-input ${touched && errors.phone ? 'invalid' : ''}`} {...PHONE_INPUT_PROPS} value={customer.phone}
                onChange={e => { const v = phoneInput(e.target.value); setCustomer(c => ({ ...c, phone: v })); setCustQuery({ field: 'phone', q: v }); }}
                onBlur={() => setCustQuery(null)} />
              {contactsOk && (
                <button type="button" className="adm-btn" style={{ marginLeft: 8, flexShrink: 0 }} onClick={fromContacts}
                  title="Pick from phone contacts" aria-label="Pick from phone contacts">
                  <FiBookOpen />
                </button>
              )}
            </div>
            {custSuggestions('phone')}
            {touched && errors.phone && <span className="adm-error-text">{errors.phone}</span>}
            {prevDue && prevDue.due > 0 && (
              <span className="adm-badge danger" style={{ alignSelf: 'flex-start' }}>Previous due {inr(prevDue.due)}</span>
            )}
            {prevDue && prevDue.bills > 0 && prevDue.due === 0 && (
              <span className="adm-badge success" style={{ alignSelf: 'flex-start' }}>Returning customer · {prevDue.bills} bills</span>
            )}
            {advance > 0 && (
              <span className="adm-badge success" style={{ alignSelf: 'flex-start' }}>Advance jama {inr(advance)}</span>
            )}
            {loyaltyOn && points && (
              <span className="adm-badge info" style={{ alignSelf: 'flex-start' }}>
                <FiGift style={{ verticalAlign: -2 }} /> {fmtPoints(points.balance)} points · worth {inr(points.balanceValue)}
              </span>
            )}
          </div>
          <div className="adm-field">
            <label className="adm-label" htmlFor="pos-name">Name</label>
            <div className="adm-input-group">
              <FiUser />
              <input id="pos-name" className="adm-input" placeholder="Type name to search customers" value={customer.name} autoComplete="off"
                onChange={e => { const v = e.target.value; setCustomer(c => ({ ...c, name: v })); setCustQuery({ field: 'name', q: v }); }}
                onBlur={() => setCustQuery(null)}
                onKeyDown={e => { if (e.key === 'Escape') setCustQuery(null); }} />
            </div>
            {custSuggestions('name')}
          </div>
        </div>

        <div className="adm-card">
          <h2 className="adm-card-title" style={{ marginBottom: 12 }}>Payment</h2>
          <div className="adm-row"><span className="text-muted">MRP total</span><span>{inr(totals.mrpTotal)}</span></div>
          {totals.savings > 0 && <div className="adm-row"><span className="text-muted">Bargain discount</span><span className="text-success">− {inr(totals.savings)}</span></div>}
          {showCost.size > 0 && totals.profit != null && (
            <div className="adm-row"><span className="text-muted">Profit on this bill</span>
              <span className={totals.profit < 0 ? 'text-danger' : 'text-success'}>{inr(totals.profit)}</span></div>
          )}
          <div className="adm-row"><span className="text-muted">Items total</span><span>{inr(totals.total)}</span></div>

          <div className="adm-field" style={{ marginTop: 8 }}>
            <label className="adm-label" htmlFor="pos-final">Final price after bargain (optional)</label>
            <input id="pos-final" className={`adm-input ${touched && errors.finalPrice ? 'invalid' : ''}`} type="number" inputMode="decimal"
              min="0" step="0.01" placeholder={`e.g. ${Math.max(1, Math.floor(totals.total * 0.9))}`} value={customer.finalPrice}
              onChange={e => setCustomer(c => ({ ...c, finalPrice: e.target.value }))} />
            {touched && errors.finalPrice && <span className="adm-error-text">{errors.finalPrice}</span>}
          </div>
          {billDiscount > 0 && (
            <div className="adm-row"><span className="text-muted">Bargain discount (not a due)</span><span className="text-success">− {inr(billDiscount)}</span></div>
          )}
          {canRedeem && lines.length > 0 && (
            <div className="pos-points">
              {billTooSmall && (
                <div className="adm-card-sub" style={{ marginBottom: 6 }}>Points bill me se minus sirf {inr(minBill)} ya usse upar ke bill pe honge.</div>
              )}
              <label className="pos-switch" style={billTooSmall ? { opacity: 0.5, pointerEvents: 'none' } : undefined}>
                <input type="checkbox" checked={customer.usePoints && !billTooSmall}
                  onChange={e => setCustomer(c => ({ ...c, usePoints: e.target.checked, redeemPoints: '' }))} />
                <span><FiGift style={{ verticalAlign: -2 }} /> Use {loyaltyRules.programName} ({fmtPoints(balance)} available)</span>
              </label>
              {customer.usePoints && !billTooSmall && (
                <div className="pos-points-row">
                  <input className="adm-input" type="number" inputMode="numeric" min="0" max={maxRedeem} step="1"
                    value={customer.redeemPoints === '' ? maxRedeem : customer.redeemPoints}
                    onChange={e => setCustomer(c => ({ ...c, redeemPoints: e.target.value }))} aria-label="Points to use" />
                  <span className="adm-card-sub">of max {fmtPoints(maxRedeem)} points</span>
                </div>
              )}
              {giftList.length > 0 && (
                <div className="pos-gifts">
                  <div className="adm-card-sub" style={{ margin: '10px 0 6px' }}>Ya points se free gift do (bill me minus nahi hoga):</div>
                  <div className="adm-chips">
                    {giftList.map(g => {
                      const on = (customer.gifts || []).includes(g.id);
                      const left = balance - redeemPts - giftPts;
                      const tooMuch = !on && Number(g.pointsCost) > left;
                      return (
                        <button key={g.id} type="button" className={`adm-chip ${on ? 'active' : ''}`} disabled={tooMuch}
                          title={tooMuch ? 'Points kam hai' : ''}
                          onClick={() => setCustomer(c => ({ ...c, gifts: on ? c.gifts.filter(x => x !== g.id) : [...(c.gifts || []), g.id] }))}>
                          {g.name} · {fmtPoints(g.pointsCost)} pts
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
          {giftPts > 0 && canRedeem && (
            <div className="adm-row"><span className="text-muted">Free gift: {chosenGifts.map(g => g.name).join(', ')}</span><span>{fmtPoints(giftPts)} pts</span></div>
          )}
          {loyaltyOn && points && balance > 0 && !canRedeem && (
            <div className="adm-hint" style={{ margin: '6px 0' }}>Points can be used from {fmtPoints(loyaltyRules.minRedeemPoints)} onwards.</div>
          )}
          {redeemValue > 0 && (
            <div className="adm-row"><span className="text-muted">Points used ({fmtPoints(redeemPts)})</span><span className="text-success">− {inr(redeemValue, { decimals: true })}</span></div>
          )}
          <div className="adm-row total"><span>Total</span><span>{inr(payable)}</span></div>
          {loyaltyOn && phone && willEarn > 0 && (
            <div className="adm-row"><span className="text-muted">Points to be earned</span><span className="text-success">+ {fmtPoints(willEarn)}</span></div>
          )}

          {!editing && advance > 0 && lines.length > 0 && (
            <label className="pos-switch" style={{ marginTop: 10 }}>
              <input type="checkbox" checked={!!customer.useAdvance}
                onChange={e => setCustomer(c => ({ ...c, useAdvance: e.target.checked }))} />
              <span>Advance use karo ({inr(advance)} jama hai)</span>
            </label>
          )}
          {advanceUsed > 0 && (
            <>
              <div className="adm-row"><span className="text-muted">From advance</span><span className="text-success">− {inr(advanceUsed)}</span></div>
              <div className="adm-row"><span className="text-muted">To pay now</span><b>{inr(toPay)}</b></div>
            </>
          )}

          <div className="adm-chips" style={{ margin: '12px 0' }}>
            {METHODS.map(([v, label]) => (
              <button key={v} type="button" className={`adm-chip ${customer.method === v ? 'active' : ''}`}
                onClick={() => setCustomer(c => ({ ...c, method: v }))}>{label}</button>
            ))}
          </div>

          <label className="pos-switch">
            <input type="checkbox" checked={customer.fullPaid}
              onChange={e => setCustomer(c => ({ ...c, fullPaid: e.target.checked, shortfall: '', extraTo: '', paid: e.target.checked ? '' : String(toPay) }))} />
            <span>Paid in full{!editing && <span className="adm-card-sub" style={{ display: 'block' }}>Kam ya zyada diya? Tick hatao aur amount likho</span>}</span>
          </label>

          {!customer.fullPaid && (
            <div className="adm-field" style={{ marginTop: 10 }}>
              <label className="adm-label" htmlFor="pos-paid">{editing ? 'Amount received at billing' : 'Amount received now'}</label>
              <input id="pos-paid" className={`adm-input ${touched && errors.paid ? 'invalid' : ''}`} type="number" inputMode="decimal"
                min="0" step="0.01" value={customer.paid} onChange={e => setCustomer(c => ({ ...c, paid: e.target.value }))} />
              {touched && errors.paid && <span className="adm-error-text">{errors.paid}</span>}
            </div>
          )}
          {already > 0 && (
            <div className="adm-row"><span className="text-muted">Received later on this bill</span><span>{inr(already)}</span></div>
          )}
          {touched && errors.already && <span className="adm-error-text">{errors.already}</span>}
          {extra > 0 && (
            <div className={`pos-gap ${touched && errors.extra ? 'invalid' : ''}`}>
              <div><b>{inr(extra)}</b> zyada mila — iska kya karna hai?</div>
              <div className="pos-gap-btns">
                {[
                  oldDue > 0 && ['OLD_DUE', `Purane udhaar me kaato (${inr(oldDue)})`],
                  ['ADVANCE', 'Advance jama rakho'],
                  ['RETURN', 'Wapas de diya'],
                ].filter(Boolean).map(([v, label]) => (
                  <button key={v} type="button" className={`adm-chip ${extraTo === v ? 'active' : ''}`}
                    onClick={() => setCustomer(c => ({ ...c, extraTo: v }))}>{label}</button>
                ))}
              </div>
              {extraForDue > 0 && (
                <div style={{ marginTop: 8 }}>Purana udhaar {inr(oldDue)} − {inr(extraForDue)} = <b>{inr(r2(oldDue - extraForDue))} baki</b></div>
              )}
              {extraForAdvance > 0 && (
                <div style={{ marginTop: 8 }}>{inr(extraForAdvance)} advance me jama hoga, agle bill me use kar sakte ho.</div>
              )}
            </div>
          )}
          {gap > 0 && (
            <div className={`pos-gap ${touched && errors.shortfall ? 'invalid' : ''}`}>
              <div><b>{inr(gap)}</b> kam mila — ye kya hai?</div>
              <div className="pos-gap-btns">
                <button type="button" className={`adm-chip ${customer.shortfall === 'DISCOUNT' ? 'active' : ''}`}
                  onClick={() => setCustomer(c => ({ ...c, shortfall: 'DISCOUNT' }))}>Bargain discount</button>
                <button type="button" className={`adm-chip ${customer.shortfall === 'DUE' ? 'active' : ''}`}
                  onClick={() => setCustomer(c => ({ ...c, shortfall: 'DUE' }))}>Udhaar (due)</button>
              </div>
            </div>
          )}
          {due > 0 && (
            <>
              <div className="pos-due"><span>Due (saved to customer)</span><b>{inr(due)}</b></div>
              <div className="adm-field" style={{ marginTop: 10 }}>
                <label className="adm-label" htmlFor="pos-due-date">Will pay by (reminder)</label>
                <input id="pos-due-date" className="adm-input" type="date" min={todayIso()} value={customer.dueDate || ''}
                  onChange={e => setCustomer(c => ({ ...c, dueDate: e.target.value }))} />
              </div>
            </>
          )}

          <div className="adm-field" style={{ marginTop: 12 }}>
            <label className="adm-label" htmlFor="pos-bill-date">Bill date</label>
            <input id="pos-bill-date" className={`adm-input ${touched && errors.billDate ? 'invalid' : ''}`} type="date" max={todayIso()}
              value={customer.billDate || todayIso()} onChange={e => setCustomer(c => ({ ...c, billDate: e.target.value }))} />
            {customer.billDate && customer.billDate < todayIso() && <span className="adm-card-sub">Purani date ka bill (back-dated entry)</span>}
            {touched && errors.billDate && <span className="adm-error-text">{errors.billDate}</span>}
          </div>

          <div className="adm-field" style={{ marginTop: 12 }}>
            <label className="adm-label" htmlFor="pos-notes">Notes</label>
            <textarea id="pos-notes" className="adm-textarea" rows={2} placeholder="e.g. will pay balance on Monday"
              value={customer.notes} onChange={e => setCustomer(c => ({ ...c, notes: e.target.value }))} />
          </div>

          <button type="button" className="adm-btn primary lg block" style={{ marginTop: 16 }} onClick={saveBill} disabled={saving}>
            <FiCheckCircle /> {saving ? 'Saving…' : `${editing ? 'Save changes' : 'Save bill'} · ${inr(payable)}`}
          </button>
          <Link href="/admin/bills" className="adm-btn ghost block sm" style={{ marginTop: 8 }}><FiFileText /> Previous bills</Link>
        </div>
      </aside>

      {/* sticky total bar for phones */}
      {lines.length > 0 && (
        <div className="pos-mobile-bar adm-no-print">
          <div>
            <div className="adm-card-sub">{totals.qty} items</div>
            <b style={{ fontSize: '1.1rem' }}>{inr(payable)}</b>
          </div>
          <button type="button" className="adm-btn primary" onClick={() => document.getElementById('pos-phone')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
            Checkout
          </button>
        </div>
      )}

      {done && (
        <div className="adm-modal-backdrop">
          <div className="adm-modal" role="dialog" aria-label="Bill saved">
            <div className="adm-modal-head adm-no-print">
              <h3><FiCheckCircle className="text-success" style={{ verticalAlign: -3 }} /> Bill saved</h3>
              <button className="adm-icon-btn" onClick={() => setDone(null)} aria-label="Close"><FiX /></button>
            </div>
            <div className="adm-modal-body">
              <BillShare bill={done} onBillChange={setDone}>
                <button type="button" className="adm-btn primary block" onClick={() => { setDone(null); inputRef.current?.focus(); }}>
                  New bill
                </button>
              </BillShare>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .pos { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 16px; align-items: start; }
        .pos-right { display: flex; flex-direction: column; gap: 16px; position: sticky; top: 80px; }
        .pos-right :global(.adm-card + .adm-card) { margin-top: 0; }
        .pos-search { display: flex; gap: 10px; }
        .pos-results {
          margin-top: 10px; border: 1px solid var(--adm-border); border-radius: 12px; overflow: hidden; max-height: 320px; overflow-y: auto;
        }
        .pos-result {
          width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: none; background: #fff;
          border-bottom: 1px solid #f0f2f7; cursor: pointer; font-size: 0.9rem;
        }
        .pos-result:hover { background: var(--adm-primary-soft); }
        .pos-result.muted { color: var(--adm-muted); cursor: default; }
        .pos-cust-results { margin-top: 6px; max-height: 260px; }
        .pos-lines { display: flex; flex-direction: column; gap: 10px; }
        .pos-line {
          border: 1px solid var(--adm-border); border-radius: 12px; padding: 12px; background: #fff;
          transition: background 0.4s, border-color 0.4s;
        }
        .pos-line.flash { background: #f0fdf4; border-color: #86efac; }
        .pos-line-main { display: flex; align-items: center; gap: 8px; }
        .pos-line-name { font-weight: 700; font-size: 0.95rem; }
        .pos-cost {
          margin-top: 8px; padding: 8px 10px; border-radius: 9px; background: var(--adm-accent-soft); color: #92400e; font-size: 0.82rem;
        }
        .pos-cost.loss { background: var(--adm-danger-soft); color: var(--adm-danger); }
        .pos-line-controls { display: flex; align-items: center; gap: 12px; margin-top: 10px; flex-wrap: wrap; }
        .pos-price { display: flex; align-items: center; gap: 8px; font-size: 0.8rem; color: var(--adm-text-2); font-weight: 600; }
        .pos-price :global(.adm-input) { width: 110px; height: 38px; }
        .pos-qty { display: inline-flex; align-items: center; border: 1.5px solid var(--adm-border); border-radius: 10px; overflow: hidden; }
        .pos-qty button { width: 36px; height: 36px; border: none; background: var(--adm-surface-2); cursor: pointer; display: grid; place-items: center; }
        .pos-qty button:disabled { opacity: 0.4; cursor: not-allowed; }
        .pos-qty span { min-width: 38px; text-align: center; font-weight: 700; }
        .pos-line-total { margin-left: auto; text-align: right; display: flex; flex-direction: column; font-size: 1rem; }
        .pos-line-total s { font-size: 0.78rem; }
        .pos-switch { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 0.9rem; cursor: pointer; }
        .pos-switch input { width: 18px; height: 18px; accent-color: var(--adm-primary); }
        .pos-gap { margin-top: 12px; padding: 12px; border-radius: 10px; background: var(--adm-accent-soft); border: 1.5px solid #fde68a; font-size: 0.9rem; }
        .pos-gap.invalid { border-color: var(--adm-danger); }
        .pos-gap-btns { display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
        .pos-due {
          display: flex; justify-content: space-between; margin-top: 12px; padding: 10px 12px; border-radius: 10px;
          background: var(--adm-danger-soft); color: var(--adm-danger); font-size: 0.9rem;
        }
        .pos-manual { margin-bottom: 12px; padding: 12px; border: 1.5px dashed var(--adm-border); border-radius: 12px; background: var(--adm-surface-2); }
        .pos-manual-row { display: flex; gap: 8px; flex-wrap: wrap; }
        .pos-manual-row > :global(.adm-input:first-child) { flex: 1; min-width: 160px; }
        :global(.pos-line-name-input) { height: 36px; font-weight: 700; margin-bottom: 4px; }
        .pos-points { margin: 10px 0; padding: 10px 12px; border-radius: 10px; background: var(--adm-primary-soft); }
        .pos-points-row { display: flex; align-items: center; gap: 10px; margin-top: 8px; }
        .pos-points-row :global(.adm-input) { width: 120px; height: 38px; }
        .pos-editing {
          display: flex; align-items: center; gap: 10px; margin-bottom: 12px; padding: 10px 12px; border-radius: 12px;
          background: var(--adm-accent-soft); border: 1.5px solid #fde68a; font-size: 0.9rem;
        }
        .pos-editing span { flex: 1; }
        .pos-mobile-bar { display: none; }
        @media (max-width: 1023px) {
          .pos { grid-template-columns: 1fr; }
          .pos-right { position: static; }
          .pos-mobile-bar {
            display: flex; justify-content: space-between; align-items: center; gap: 12px;
            position: fixed; left: 12px; right: 12px; bottom: calc(var(--adm-bottom-h) + 12px + env(safe-area-inset-bottom));
            background: #fff; border: 1px solid var(--adm-border); border-radius: 14px; padding: 10px 12px; box-shadow: var(--adm-shadow-lg); z-index: 45;
          }
        }
      `}</style>
    </div>
  );
}

PosPage.getLayout = adminLayout('New Bill');
