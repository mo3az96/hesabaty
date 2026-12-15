import { API } from './api.js';
import { signOut } from './auth.js';

/* ================= إعدادات ================= */
const APP_VERSION = '3.0';
const SH = { tx: 'الحركات', fixed: 'الثوابت', people: 'الأشخاص', sav: 'المدخرات', assets: 'الأصول', house: 'البيت', contrib: 'المساهمين', weeks: 'أسابيع البيت', snaps: 'لقطات سنوية', settings: 'الإعدادات' };
const HOUSE_FIXED = 'مصاريف البيت'; // بند الثوابت المربوط بمساهمتك في البيت
const TITLES = { add: 'إضافة', search: 'بحث', db: 'السجل', sav: 'المدخرات', zakat: 'الزكاة', rep: 'التقارير' };

/* ================= أدوات ================= */
const $ = id => document.getElementById(id);
const S = { tx: [], fixed: [], people: [], savings: [], assets: [], house: [], contrib: [], weeks: [], snaps: [], settings: {}, zakat: {} };
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const fmt = n => nf.format(Math.round((Number(n) || 0) * 100) / 100);
const money = n => fmt(n) + ' ج.م';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const stamp = () => { const d = new Date(); return ymd(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const parseD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const curMonth = () => today().slice(0, 7);
const toNum = v => { const n = Number(String(v == null ? '' : v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,،\s]/g, '').replace('٫', '.')); return isFinite(n) ? n : 0; };
const str = v => v == null ? '' : String(v);
const monthName = key => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' }); };
const monthShort = key => { const [y, m] = key.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('ar-EG-u-nu-latn', { month: 'long' }); };
const addMonths = (key, n) => { const [y, m] = key.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const dayName = ds => parseD(ds).toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = ds => parseD(ds).toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'short', day: 'numeric', month: 'short' });
const norm = s => String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();
const uid = p => p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
const clean = v => (typeof v === 'string' && /^[=+@]/.test(v)) ? "'" + v : v; // متخليش النص يتقري كمعادلة
const cleanRow = r => r.map(clean);

const pending = new Set();
function run(name, ...args) {
  if (typeof API[name] !== 'function') return Promise.reject(new Error('الدالة ' + name + ' مش موجودة'));
  pending.add(name);
  return API[name](...args).finally(() => pending.delete(name));
}
let toastT;
function toast(msg, err) {
  const t = $('toast'); t.textContent = msg; t.className = 'toast on' + (err ? ' err' : '');
  clearTimeout(toastT); toastT = setTimeout(() => t.className = 'toast', 2800);
}
async function busy(btn, fn) {
  const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin" style="width:20px;height:20px;border-width:3px"></span>';
  try { return await fn(); } catch (e) { toast(e.message || 'حصلت مشكلة، جرّب تاني', true); }
  finally { btn.disabled = false; btn.innerHTML = old; }
}
function segInit(id, onChange) {
  const el = $(id);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    onChange && onChange(b.dataset.v);
  });
}
const segVal = id => ($(id).querySelector('button.on') || {}).dataset.v;
function segSet(id, v) { $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === v)); }
function confirmBtn(btn, label, fn) {
  let sure = false;
  btn.onclick = () => { if (!sure) { sure = true; btn.textContent = label || 'متأكد؟ دوس تاني'; return; } busy(btn, fn); };
}

/* ================= Bottom sheet ================= */
function openSheet(html) { $('sheetBody').innerHTML = html; $('ov').classList.add('on'); $('sheet').classList.add('on'); $('sheet').scrollTop = 0; }
function closeSheet() { $('ov').classList.remove('on'); $('sheet').classList.remove('on'); }
$('ov').onclick = closeSheet;

/* ================= Autocomplete ================= */
function attachAC(input, box, source, onPick) {
  let items = [];
  const render = () => {
    const q = norm(input.value);
    items = source(q);
    if (!items.length || (items.length === 1 && norm(items[0].label) === q)) { box.classList.remove('on'); return; }
    box.innerHTML = items.map((it, i) => `<div data-i="${i}"><span>${esc(it.label)}</span><small>${esc(it.sub || '')}</small></div>`).join('');
    box.classList.add('on');
  };
  input.addEventListener('input', render);
  input.addEventListener('focus', render);
  input.addEventListener('blur', () => setTimeout(() => box.classList.remove('on'), 180));
  box.addEventListener('mousedown', e => e.preventDefault());
  box.addEventListener('click', e => {
    const d = e.target.closest('[data-i]'); if (!d) return;
    const it = items[+d.dataset.i]; input.value = it.label; box.classList.remove('on'); onPick && onPick(it);
  });
}
function makeIndex(list, extra) {
  const m = new Map();
  list.forEach(t => {
    const k = t.desc; if (!k) return;
    const o = m.get(k) || { label: k, count: 0, date: '' };
    o.count++;
    if (t.date >= o.date) { o.date = t.date; o.amount = t.amount; o.person = t.person || t.who; o.type = t.type; }
    m.set(k, o);
  });
  (extra || []).forEach(x => { if (!m.has(x.label)) m.set(x.label, x); });
  return [...m.values()];
}
function rank(all, q) {
  if (!q) return all.sort((a, b) => b.count - a.count).slice(0, 6).map(x => ({ ...x, sub: x.amount ? fmt(x.amount) : '' }));
  return all.map(x => { const n = norm(x.label); return { x, s: n.startsWith(q) ? 2 : n.includes(q) ? 1 : 0 }; })
    .filter(o => o.s).sort((a, b) => b.s - a.s || b.x.count - a.x.count).slice(0, 7)
    .map(o => ({ ...o.x, sub: o.x.amount ? fmt(o.x.amount) : '' }));
}
const descSource = q => rank(makeIndex(S.tx, S.fixed.map(f => ({ label: f.name, count: 0, date: '', amount: f.amount, person: f.person, type: 'مصروف' }))), q);
const houseSource = q => rank(makeIndex(S.house.filter(h => h.kind === 'مصروف')), q);
function placeSource(q) {
  const m = new Map();
  S.savings.forEach(s => s.place && m.set(s.place, (m.get(s.place) || 0) + 1));
  S.assets.forEach(a => a.place && m.set(a.place, (m.get(a.place) || 0) + 1));
  return [...m.entries()].filter(([p]) => !q || norm(p).includes(q)).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([p]) => ({ label: p }));
}

/* ================= لصالح (chips) ================= */
function peopleChips(container, selected, onSelect, allowAdd = true, extraNames) {
  const names = () => [...new Set([...(extraNames ? extraNames() : []), ...S.people])];
  const draw = sel => {
    container.innerHTML = names().map(p => `<button type="button" class="chip ${p === sel ? 'on' : ''}" data-p="${esc(p)}">${esc(p)}</button>`).join('')
      + (allowAdd ? '<button type="button" class="chip add" data-add="1">+ اسم جديد</button>' : '');
    container.dataset.sel = sel || '';
  };
  draw(selected);
  container.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.add) {
      openSheet(`<h3>اسم جديد</h3><div class="f"><input class="in" id="npName" placeholder="اكتب الاسم"></div><button class="btn" id="npOk">إضافة</button>`);
      setTimeout(() => $('npName').focus(), 250);
      $('npOk').onclick = () => busy($('npOk'), async () => {
        const name = $('npName').value.trim(); if (!name) throw new Error('اكتب الاسم');
        await addPerson(name); closeSheet(); draw(name); onSelect && onSelect(name); toast('اتضاف ' + name);
      });
      return;
    }
    const p = b.dataset.p, sel = container.dataset.sel === p ? '' : p;
    draw(sel); onSelect && onSelect(sel);
  };
  return { get: () => container.dataset.sel || '', set: draw };
}
async function addPerson(name) {
  if (!name || S.people.some(p => p.toLowerCase() === name.toLowerCase())) return;
  await run('appendRows', SH.people, [[clean(name)]]);
  S.people.push(name); refreshPersonFilter();
}

/* ================= تحميل البيانات ================= */
const mapTx = r => ({ id: str(r[0]), date: str(r[1]), type: str(r[2]), cat: str(r[3]) || 'عادي', desc: str(r[4]), amount: toNum(r[5]), person: str(r[6]), notes: str(r[7]) });
const txRow = t => cleanRow([t.id, t.date, t.type, t.cat, t.desc, t.amount, t.person, t.notes]);
const mapSav = r => ({ id: str(r[0]), date: str(r[1]), type: str(r[2]), action: str(r[3]), qty: toNum(r[4]), karat: r[5] === '' ? '' : toNum(r[5]), place: str(r[6]), desc: str(r[7]), image: str(r[8]), notes: str(r[9]), cost: toNum(r[10]), group: str(r[11]) });
const savRow = s => cleanRow([s.id, s.date, s.type, s.action, s.qty, s.karat, s.place, s.desc, s.image, s.notes, s.cost || '', s.group || '']);
const mapAsset = r => ({ id: str(r[0]), name: str(r[1]), type: str(r[2]) || 'أرض', share: Math.round(toNum(r[3]) * 10000) / 100, value: toNum(r[4]), zakatValue: toNum(r[5]), place: str(r[6]), image: str(r[7]), updated: str(r[8]), notes: str(r[9]), currency: str(r[10]) || 'جنيه' });
const assetRow = a => cleanRow([a.id, a.name, a.type, a.share ? a.share / 100 : '', a.value, a.zakatValue, a.place, a.image, today(), a.notes, a.currency]);
const mapHouse = r => ({ id: str(r[0]), date: str(r[1]), kind: str(r[2]), desc: str(r[3]), amount: toNum(r[4]), who: str(r[5]), notes: str(r[6]) });
const houseRow = h => cleanRow([h.id, h.date, h.kind, h.desc, h.amount, h.who, h.notes]);

const CACHE_KEY = 'hesabaty_cache_v1';
function apply(d, z) {
  const rows = n => (d[n] && d[n].rows) || [];
  S.tx = rows(SH.tx).filter(r => r[0] !== '').map(mapTx);
  S.fixed = rows(SH.fixed).filter(r => r[0] !== '').map(r => ({ name: str(r[0]), amount: toNum(r[1]), person: str(r[2]), active: str(r[3]) !== 'لا', notes: str(r[4]) }));
  S.people = rows(SH.people).map(r => str(r[0])).filter(Boolean);
  S.savings = rows(SH.sav).filter(r => r[0] !== '').map(mapSav);
  S.assets = rows(SH.assets).filter(r => r[0] !== '').map(mapAsset);
  S.house = rows(SH.house).filter(r => r[0] !== '').map(mapHouse);
  S.contrib = rows(SH.contrib).filter(r => r[0] !== '').map(r => ({ name: str(r[0]), amount: toNum(r[1]), me: str(r[2]) === 'نعم', notes: str(r[3]) }));
  S.weeks = rows(SH.weeks).filter(r => r[0] !== '').map(r => ({ start: str(r[0]), notes: str(r[1]) }));
  S.snaps = rows(SH.snaps).filter(r => r[0] !== '').map(r => ({ year: str(r[0]), item: str(r[1]), value: toNum(r[2]), notes: str(r[3]) }));
  const st = rows(SH.settings);
  const sv = i => (st[i] || [])[1];
  S.settings = { usd: toNum(sv(0)), gold24: toNum(sv(1)), nisabGrams: toNum(sv(3)) || 85, rate: toNum(sv(4)) || 0.025, updated: str(sv(6)), houseWeekly: toNum(sv(7)) || 3000 };
  S.zakat = z;
  txPeople = txPeople || peopleChips($('txPeople'), '');
  hPeople = hPeople || peopleChips($('hPeople'), '', null, true, () => S.contrib.filter(c => !c.me).map(c => c.name));
  txPeople.set(txPeople.get()); hPeople.set(hPeople.get());
  refreshPersonFilter();
  // متعملش render لو المستخدم فاتح نافذة تعديل، عشان متلخبطش اللي بيكتبه
  if (!$('sheet').classList.contains('on')) renderAll();
}
function loadCache() {
  try { const c = JSON.parse(localStorage.getItem(CACHE_KEY)); if (c && c.d && c.z) { apply(c.d, c.z); return true; } } catch (e) { }
  return false;
}
async function load(silent) {
  const slow = setTimeout(() => window.bootMsg && bootMsg('Google لسه مردش بعد 25 ثانية. اتأكد من النت · v' + APP_VERSION), 25000);
  try {
    const [d, z] = await Promise.all([run('readSheets', Object.values(SH)), readZakat()]);
    apply(d, z);
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ d, z, t: Date.now() })); } catch (e) { }
    $('loader').classList.add('off');
    if (silent) toast('اتحدّث ✓');
  } catch (e) {
    if ($('loader').classList.contains('off')) toast('مش قادر أحدّث البيانات: ' + e.message, true);
    else if (window.bootMsg) bootMsg('⚠️ مش قادر أحمّل البيانات: ' + e.message + ' · v' + APP_VERSION);
  }
  finally { clearTimeout(slow); }
}
async function readZakat() {
  const [v, log] = await run('readRanges', ["'الزكاة'!B3:B13", "'الزكاة'!A18:E400"]);
  const x = v.map(r => r[0]);
  return {
    egp: toNum(x[0]), usd: toNum(x[1]), usdValue: toNum(x[2]), goldGrams24: toNum(x[3]), goldValue: toNum(x[4]),
    assets: toNum(x[5]), debts: toNum(x[6]), base: toNum(x[7]), nisab: toNum(x[8]), status: str(x[9]), amount: toNum(x[10]),
    log: log.filter(r => r[0] !== '').map(r => ({ year: str(r[0]), date: str(r[1]), base: toNum(r[2]), amount: toNum(r[3]), notes: str(r[4]) }))
  };
}
async function refreshZakat() { try { S.zakat = await readZakat(); if (currentTab === 'zakat') renderZakat(); } catch (e) { } }

/* ================= التنقل ================= */
let currentTab = 'add', addMode = 'tx';
function showTab(t) {
  currentTab = t;
  document.querySelectorAll('section.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + t));
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  $('pageTitle').textContent = TITLES[t];
  window.scrollTo(0, 0);
  renderTab(t);
}
$('nav').onclick = e => { const b = e.target.closest('button'); if (b) showTab(b.dataset.tab); };
function renderTab(t) { ({ add: renderAdd, search: renderSearch, db: renderDb, sav: renderSav, zakat: renderZakat, rep: renderRep })[t](); }
function renderAll() { renderTab(currentTab); }

/* ================= 1) الإضافة ================= */
let txPeople, hPeople;
function monthTotals(key) {
  let inc = 0, exp = 0, fixed = 0;
  S.tx.forEach(t => { if (!t.date.startsWith(key)) return; if (t.type === 'دخل') inc += t.amount; else { exp += t.amount; if (t.cat === 'ثابت') fixed += t.amount; } });
  return { inc, exp, fixed, net: inc - exp };
}
function renderAdd() {
  const cm = curMonth(), m = monthTotals(cm);
  $('curMonthName').textContent = monthName(cm);
  $('mIn').textContent = fmt(m.inc); $('mEx').textContent = fmt(m.exp); $('mNet').textContent = fmt(m.net);
  $('pageSub').textContent = dayName(today());
  $('monthCard').classList.toggle('hidden', addMode === 'house');
  if (addMode === 'tx') renderFixed();
  if (addMode === 'house') renderHouse();
}
function setTxType(v) { const b = $('txSave'); b.className = 'btn ' + (v === 'دخل' ? 'in' : 'ex'); b.textContent = v === 'دخل' ? 'سجّل الدخل' : 'سجّل المصروف'; }
segInit('txType', setTxType);
segInit('addMode', v => {
  addMode = v;
  $('modeTx').classList.toggle('hidden', v !== 'tx'); $('modeSav').classList.toggle('hidden', v !== 'sav'); $('modeHouse').classList.toggle('hidden', v !== 'house');
  renderAdd();
});
attachAC($('txDesc'), $('txDescAc'), descSource, it => {
  if (!$('txAmount').value && it.amount) $('txAmount').value = it.amount;
  if (!txPeople.get() && it.person) txPeople.set(it.person);
  if (it.type) { segSet('txType', it.type); setTxType(it.type); }
  $('txAmount').focus();
});

async function addTx(o) {
  const t = { id: uid('T'), cat: 'عادي', person: '', notes: '', date: today(), ...o };
  await run('appendRows', SH.tx, [[...txRow(t), stamp()]]);
  if (t.person) await addPerson(t.person);
  S.tx.push(t); return t;
}
$('txSave').onclick = () => busy($('txSave'), async () => {
  const o = { type: segVal('txType'), desc: $('txDesc').value.trim(), amount: toNum($('txAmount').value), person: txPeople.get(), date: $('txDate').value || today(), notes: $('txNotes').value.trim() };
  if (!o.desc) { $('txDesc').focus(); throw new Error('اكتب البيان'); }
  if (!o.amount) { $('txAmount').focus(); throw new Error('اكتب المبلغ'); }
  if (o.type === 'مصروف' && S.fixed.some(f => f.name === o.desc)) o.cat = 'ثابت';
  const t = await addTx(o);
  if (t.cat === 'ثابت' && t.desc === HOUSE_FIXED) await linkMyContribution(t.amount, t.date);
  $('txDesc').value = ''; $('txAmount').value = ''; $('txNotes').value = ''; $('txDate').value = today(); txPeople.set('');
  toast('✓ اتسجّل ' + t.desc + ' — ' + money(t.amount));
  renderAdd();
});

/* --- الثوابت --- */
const fixedPaid = (name, key) => S.tx.find(t => t.cat === 'ثابت' && t.desc === name && t.date.startsWith(key));
function renderFixed() {
  const cm = curMonth(), items = S.fixed.filter(f => f.active);
  let paidN = 0, leftSum = 0;
  $('fixedList').innerHTML = items.length ? items.map((f, i) => {
    const p = fixedPaid(f.name, cm);
    if (p) paidN++; else leftSum += f.amount;
    return `<div class="fx-row ${p ? 'paid' : ''}" data-i="${i}"><div class="fx-check">${p ? '✓' : ''}</div>
      <div class="mid" style="flex:1;min-width:0"><div class="t">${esc(f.name)}</div><div class="muted">${p ? 'اتدفع ' + esc(p.date) : (f.person ? esc(f.person) : 'لسه')}</div></div>
      <div class="amt" style="font-weight:800;direction:ltr">${fmt(p ? p.amount : f.amount)}</div></div>`;
  }).join('') : '<div class="empty">مفيش ثوابت، دوس تعديل وضيف</div>';
  $('fixedInfo').textContent = items.length ? `اتدفع ${paidN} من ${items.length} · فاضل ${money(leftSum)}` : '';
  $('fixedBar').style.width = items.length ? (paidN / items.length * 100) + '%' : '0';
  $('fixedList').onclick = e => {
    const r = e.target.closest('.fx-row'); if (!r) return;
    const f = items[+r.dataset.i], p = fixedPaid(f.name, cm);
    p ? openTxEdit(p) : openFixedConfirm(f);
  };
}
function openFixedConfirm(f) {
  const linked = f.name === HOUSE_FIXED && S.contrib.some(c => c.me);
  openSheet(`<h3>تأكيد: ${esc(f.name)}</h3>
    <div class="f"><label>المبلغ (ج.م)</label><input class="in amount" id="fcAmt" inputmode="decimal" value="${f.amount}"></div>
    ${f.notes ? `<div class="muted" style="margin:-6px 0 10px">${esc(f.notes)}</div>` : ''}
    ${linked ? '<div class="muted" style="margin:-6px 0 10px">🏠 هيتسجل كمان كمساهمتك في صندوق البيت</div>' : ''}
    <div class="f"><label>لصالح</label><div class="chips" id="fcPeople"></div></div>
    <div class="f"><label>التاريخ</label><input class="in" type="date" id="fcDate" value="${today()}"></div>
    <button class="btn ex" id="fcOk">اتدفع ✓</button>`);
  const pp = peopleChips($('fcPeople'), f.person, null, false);
  $('fcOk').onclick = () => busy($('fcOk'), async () => {
    const amt = toNum($('fcAmt').value); if (!amt) throw new Error('اكتب المبلغ');
    const t = await addTx({ type: 'مصروف', cat: 'ثابت', desc: f.name, amount: amt, person: pp.get(), date: $('fcDate').value || today() });
    if (linked) await linkMyContribution(amt, t.date);
    closeSheet(); toast('✓ ' + f.name); renderAdd();
  });
}
$('fixedEditBtn').onclick = () => {
  const rows = S.fixed.map(f => ({ ...f }));
  const draw = () => {
    $('fxRows').innerHTML = rows.map((f, i) => `
      <div class="fx-edit"><input class="in" data-k="name" data-i="${i}" value="${esc(f.name)}" placeholder="البند">
      <input class="in" data-k="amount" data-i="${i}" value="${f.amount || ''}" inputmode="decimal" placeholder="المبلغ" style="direction:ltr;text-align:center">
      <button class="x" data-del="${i}">×</button></div>
      <div class="fx-edit-sub"><select class="in" data-k="person" data-i="${i}"><option value="">لصالح (اختياري)</option>${S.people.map(p => `<option ${p === f.person ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
      <label class="sw"><input type="checkbox" data-k="active" data-i="${i}" ${f.active ? 'checked' : ''}> مفعّل</label></div>`).join('');
  };
  openSheet(`<h3>تعديل الثوابت</h3><div id="fxRows"></div><button class="btn ghost" id="fxAdd" style="margin-bottom:10px">+ بند جديد</button><button class="btn" id="fxSave">حفظ</button>`);
  draw();
  $('fxRows').oninput = $('fxRows').onchange = e => { const el = e.target, i = el.dataset.i, k = el.dataset.k; if (k == null) return; rows[i][k] = k === 'active' ? el.checked : k === 'amount' ? toNum(el.value) : el.value; };
  $('fxRows').onclick = e => { const d = e.target.dataset.del; if (d != null) { rows.splice(+d, 1); draw(); } };
  $('fxAdd').onclick = () => { rows.push({ name: '', amount: 0, person: '', active: true, notes: '' }); draw(); const ins = $('fxRows').querySelectorAll('[data-k=name]'); ins[ins.length - 1].focus(); };
  $('fxSave').onclick = () => busy($('fxSave'), async () => {
    const clean_ = rows.filter(f => f.name.trim()).map(f => ({ ...f, name: f.name.trim() }));
    await run('replaceRows', SH.fixed, clean_.map(f => cleanRow([f.name, f.amount, f.person, f.active ? 'نعم' : 'لا', f.notes || ''])), 5);
    S.fixed = clean_; closeSheet(); toast('اتحفظت الثوابت'); renderAdd();
  });
};

/* --- تعديل / حذف حركة --- */
function openTxEdit(t) {
  openSheet(`<h3>تعديل الحركة</h3>
    <div class="seg type" id="eType"><button data-v="مصروف">مصروف</button><button data-v="دخل">دخل</button></div>
    <div class="f"><label>البيان</label><input class="in" id="eDesc" value="${esc(t.desc)}" autocomplete="off"><div class="ac" id="eDescAc"></div></div>
    <div class="f"><label>المبلغ (ج.م)</label><input class="in amount" id="eAmt" inputmode="decimal" value="${t.amount}"></div>
    <div class="f"><label>لصالح</label><div class="chips" id="ePeople"></div></div>
    <div class="grid2"><div class="f"><label>التاريخ</label><input class="in" type="date" id="eDate" value="${t.date}"></div>
    <div class="f"><label>التصنيف</label><select class="in" id="eCat"><option ${t.cat === 'عادي' ? 'selected' : ''}>عادي</option><option ${t.cat === 'ثابت' ? 'selected' : ''}>ثابت</option></select></div></div>
    <div class="f"><label>ملاحظات</label><input class="in" id="eNotes" value="${esc(t.notes)}"></div>
    <div class="row"><button class="btn" id="eSave">حفظ</button><button class="btn danger" id="eDel">حذف</button></div>`);
  segInit('eType'); segSet('eType', t.type);
  attachAC($('eDesc'), $('eDescAc'), descSource);
  const pp = peopleChips($('ePeople'), t.person, null, false);
  $('eSave').onclick = () => busy($('eSave'), async () => {
    const o = { ...t, type: segVal('eType'), cat: $('eCat').value, desc: $('eDesc').value.trim(), amount: toNum($('eAmt').value), person: pp.get(), date: $('eDate').value, notes: $('eNotes').value.trim() };
    if (!o.desc || !o.amount) throw new Error('البيان والمبلغ مطلوبين');
    await run('updateRow', SH.tx, t.id, txRow(o));
    S.tx[S.tx.findIndex(x => x.id === t.id)] = o; closeSheet(); toast('اتعدّلت'); renderAll();
  });
  confirmBtn($('eDel'), null, async () => { await run('deleteRow', SH.tx, t.id); S.tx = S.tx.filter(x => x.id !== t.id); closeSheet(); toast('اتمسحت'); renderAll(); });
}
function txItem(t, showDate) {
  const cls = t.type === 'دخل' ? 'in' : t.cat === 'ثابت' ? 'fx' : 'ex';
  return `<div class="item" data-id="${esc(t.id)}"><div class="dot ${cls}">${esc((t.desc || '؟').charAt(0))}</div>
    <div class="mid"><div class="t">${esc(t.desc)}</div>
      <div class="s">${showDate ? `<span>${esc(t.date)}</span>` : ''}${t.person ? `<span class="tag p">${esc(t.person)}</span>` : ''}${t.cat === 'ثابت' ? '<span class="tag">ثابت</span>' : ''}${t.notes ? `<span>${esc(t.notes)}</span>` : ''}</div></div>
    <div class="amt ${t.type === 'دخل' ? 'c-in' : 'c-ex'}">${t.type === 'دخل' ? '+' : '−'}${fmt(t.amount)}</div></div>`;
}
function houseItem(h, showDate) {
  const c = h.kind === 'مساهمة';
  return `<div class="item" data-hid="${esc(h.id)}"><div class="dot ${c ? 'in' : 'home'}">${c ? '+' : esc((h.desc || '؟').charAt(0))}</div>
    <div class="mid"><div class="t">${esc(h.desc)}</div>
      <div class="s">${showDate ? `<span>${esc(h.date)}</span>` : ''}<span class="tag">🏠 البيت</span>${h.who ? `<span class="tag p">${esc(h.who)}</span>` : ''}${h.notes ? `<span>${esc(h.notes)}</span>` : ''}</div></div>
    <div class="amt ${c ? 'c-in' : 'c-ex'}">${c ? '+' : '−'}${fmt(h.amount)}</div></div>`;
}
function bindList(el) {
  el.onclick = e => {
    const i = e.target.closest('.item'); if (!i) return;
    if (i.dataset.id) { const t = S.tx.find(x => x.id === i.dataset.id); t && openTxEdit(t); }
    if (i.dataset.hid) { const h = S.house.find(x => x.id === i.dataset.hid); h && openHouseEdit(h); }
  };
}
const sortByDate = l => l.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
const sumHtml = (inc, exp, l1 = 'دخل', l2 = 'مصروف') => `<div><span>${l1}</span><b class="c-in">${fmt(inc)}</b></div><div><span>${l2}</span><b class="c-ex">${fmt(exp)}</b></div><div><span>الصافي</span><b class="c-p">${fmt(inc - exp)}</b></div>`;

/* ================= البيت ================= */
function anchors() { return S.weeks.map(w => w.start).filter(Boolean).sort(); }
function weekOf(dateStr) {
  const an = anchors();
  let a = an.filter(x => x <= dateStr).pop();
  if (!a) a = dateStr.slice(0, 8) + '01';
  const diff = Math.round((parseD(dateStr) - parseD(a)) / 864e5);
  const start = addDays(a, Math.floor(diff / 7) * 7);
  let end = addDays(start, 6);
  const nextA = an.find(x => x > start);
  if (nextA && nextA <= end) end = addDays(nextA, -1);
  return { start, end, anchor: a };
}
let houseWeek = null;
const houseIn = (from, to) => S.house.filter(h => h.date >= from && h.date <= to);
function fundBalance() { return S.house.reduce((s, h) => s + (h.kind === 'مساهمة' ? h.amount : -h.amount), 0); }
function renderHouse() {
  if (!houseWeek) houseWeek = weekOf(today());
  const w = houseWeek, budget = S.settings.houseWeekly || 3000;
  const exp = sortByDate(houseIn(w.start, w.end).filter(h => h.kind === 'مصروف'));
  const spent = exp.reduce((s, h) => s + h.amount, 0), left = budget - spent;
  $('wkLbl').textContent = `${shortDay(w.start)} ← ${shortDay(w.end)}` + (w.start <= today() && today() <= w.end ? ' · الأسبوع ده' : '');
  $('wkLeft').textContent = money(left);
  $('weekCard').classList.toggle('over', left < 0);
  $('wkBar').style.width = Math.min(100, spent / budget * 100) + '%';
  $('wkBudget').textContent = fmt(budget); $('wkSpent').textContent = fmt(spent); $('fundBal').textContent = fmt(fundBalance());
  $('wkCount').textContent = exp.length ? exp.length + ' مصروف' : '';
  $('wkList').innerHTML = exp.length ? exp.map(h => houseItem(h, true)).join('') : '<div class="empty">لسه مفيش مصاريف في الأسبوع ده</div>';
  bindList($('wkList'));
  // المساهمات
  const mk = w.start.slice(0, 7);
  $('ctMonth').textContent = monthShort(mk);
  let got = 0, exp_ = 0, paidN = 0;
  $('ctList').innerHTML = S.contrib.length ? S.contrib.map((c, i) => {
    const p = contribPaid(c.name, mk); exp_ += c.amount;
    if (p) { got += p.amount; paidN++; }
    return `<div class="fx-row ${p ? 'paid' : ''}" data-i="${i}"><div class="fx-check">${p ? '✓' : ''}</div>
      <div style="flex:1;min-width:0"><div class="t" style="font-weight:700">${esc(c.name)}${c.me ? ' <span class="tag p">أنا</span>' : ''}</div><div class="muted">${p ? 'وصلت ' + esc(p.date) : 'لسه'}</div></div>
      <div style="font-weight:800;direction:ltr">${fmt(p ? p.amount : c.amount)}</div></div>`;
  }).join('') : '<div class="empty">دوس تعديل وضيف المساهمين</div>';
  $('ctInfo').textContent = S.contrib.length ? `وصل ${money(got)} من ${money(exp_)}` : '';
  $('ctBar').style.width = S.contrib.length ? (paidN / S.contrib.length * 100) + '%' : '0';
  $('ctList').onclick = e => {
    const r = e.target.closest('.fx-row'); if (!r) return;
    const c = S.contrib[+r.dataset.i], p = contribPaid(c.name, mk);
    p ? openHouseEdit(p) : openContribConfirm(c, mk);
  };
  const a = w.anchor;
  $('wkAnchorInfo').textContent = S.weeks.length ? `الأسابيع ماشية من يوم ${dayName(a)}، كل 7 أيام أسبوع جديد.` : 'لسه محددتش، فالأسبوع بيبدأ من أول الشهر.';
}
const contribPaid = (name, mk) => S.house.find(h => h.kind === 'مساهمة' && h.who === name && h.date.startsWith(mk));
async function addHouse(o) {
  const h = { id: uid('H'), who: '', notes: '', date: today(), ...o };
  await run('appendRows', SH.house, [[...houseRow(h), stamp()]]);
  S.house.push(h); return h;
}
async function linkMyContribution(amount, date) {
  const me = S.contrib.find(c => c.me); if (!me) return;
  if (contribPaid(me.name, date.slice(0, 7))) return;
  await addHouse({ kind: 'مساهمة', desc: 'مساهمة ' + me.name, amount, who: me.name, date });
}
function openContribConfirm(c, mk) {
  const fx = c.me && S.fixed.find(f => f.name === HOUSE_FIXED);
  const defDate = mk === curMonth() ? today() : mk + '-01';
  openSheet(`<h3>وصلت مساهمة ${esc(c.name)}</h3>
    <div class="f"><label>المبلغ (ج.م)</label><input class="in amount" id="ccAmt" inputmode="decimal" value="${c.amount}"></div>
    <div class="f"><label>التاريخ</label><input class="in" type="date" id="ccDate" value="${defDate}"></div>
    ${fx ? '<div class="muted" style="margin:-4px 0 10px">💸 هيتسجل كمان "مصاريف البيت" في ثوابتك لو لسه متسجلش</div>' : ''}
    <button class="btn in" id="ccOk">وصلت ✓</button>`);
  $('ccOk').onclick = () => busy($('ccOk'), async () => {
    const amt = toNum($('ccAmt').value); if (!amt) throw new Error('اكتب المبلغ');
    const date = $('ccDate').value || today();
    await addHouse({ kind: 'مساهمة', desc: 'مساهمة ' + c.name, amount: amt, who: c.name, date });
    if (fx && !fixedPaid(HOUSE_FIXED, date.slice(0, 7))) await addTx({ type: 'مصروف', cat: 'ثابت', desc: HOUSE_FIXED, amount: amt, person: fx.person, date });
    closeSheet(); toast('✓ مساهمة ' + c.name); renderAdd();
  });
}
attachAC($('hDesc'), $('hDescAc'), houseSource, it => { if (!$('hAmount').value && it.amount) $('hAmount').value = it.amount; $('hAmount').focus(); });
$('hSave').onclick = () => busy($('hSave'), async () => {
  const o = { kind: 'مصروف', desc: $('hDesc').value.trim(), amount: toNum($('hAmount').value), who: hPeople.get(), date: $('hDate').value || today(), notes: $('hNotes').value.trim() };
  if (!o.desc) { $('hDesc').focus(); throw new Error('اكتب البيان'); }
  if (!o.amount) { $('hAmount').focus(); throw new Error('اكتب المبلغ'); }
  const h = await addHouse(o);
  $('hDesc').value = ''; $('hAmount').value = ''; $('hNotes').value = ''; $('hDate').value = today(); hPeople.set('');
  houseWeek = weekOf(h.date);
  toast('✓ ' + h.desc + ' — ' + money(h.amount)); renderHouse();
});
$('wkPrev').onclick = () => { houseWeek = weekOf(addDays(houseWeek.start, -1)); renderHouse(); };
$('wkNext').onclick = () => { houseWeek = weekOf(addDays(houseWeek.end, 1)); renderHouse(); };
function openHouseEdit(h) {
  const isC = h.kind === 'مساهمة';
  openSheet(`<h3>${isC ? 'مساهمة' : 'مصروف البيت'}</h3>
    <div class="f"><label>البيان</label><input class="in" id="heDesc" value="${esc(h.desc)}" autocomplete="off"><div class="ac" id="heDescAc"></div></div>
    <div class="f"><label>المبلغ (ج.م)</label><input class="in amount" id="heAmt" inputmode="decimal" value="${h.amount}"></div>
    ${isC ? '' : '<div class="f"><label>لصالح</label><div class="chips" id="hePeople"></div></div>'}
    <div class="f"><label>التاريخ</label><input class="in" type="date" id="heDate" value="${h.date}"></div>
    <div class="f"><label>ملاحظات</label><input class="in" id="heNotes" value="${esc(h.notes)}"></div>
    <div class="row"><button class="btn" id="heSave">حفظ</button><button class="btn danger" id="heDel">حذف</button></div>`);
  if (!isC) attachAC($('heDesc'), $('heDescAc'), houseSource);
  const pp = isC ? null : peopleChips($('hePeople'), h.who, null, false, () => S.contrib.filter(c => !c.me).map(c => c.name));
  $('heSave').onclick = () => busy($('heSave'), async () => {
    const o = { ...h, desc: $('heDesc').value.trim(), amount: toNum($('heAmt').value), who: pp ? pp.get() : h.who, date: $('heDate').value, notes: $('heNotes').value.trim() };
    if (!o.desc || !o.amount) throw new Error('البيان والمبلغ مطلوبين');
    await run('updateRow', SH.house, h.id, houseRow(o));
    S.house[S.house.findIndex(x => x.id === h.id)] = o; closeSheet(); toast('اتعدّل'); renderAll();
  });
  confirmBtn($('heDel'), null, async () => { await run('deleteRow', SH.house, h.id); S.house = S.house.filter(x => x.id !== h.id); closeSheet(); toast('اتمسح'); renderAll(); });
}
$('ctEditBtn').onclick = () => {
  const rows = S.contrib.map(c => ({ ...c }));
  const draw = () => {
    $('ctRows').innerHTML = rows.map((c, i) => `
      <div class="fx-edit"><input class="in" data-k="name" data-i="${i}" value="${esc(c.name)}" placeholder="الاسم">
      <input class="in" data-k="amount" data-i="${i}" value="${c.amount || ''}" inputmode="decimal" placeholder="المبلغ" style="direction:ltr;text-align:center">
      <button class="x" data-del="${i}">×</button></div>
      <div class="fx-edit-sub"><span class="muted">مساهمة شهرية</span><label class="sw"><input type="radio" name="ctMe" data-k="me" data-i="${i}" ${c.me ? 'checked' : ''}> ده أنا</label></div>`).join('');
  };
  openSheet(`<h3>المساهمين في البيت</h3><div id="ctRows"></div>
    <div class="f"><label>ميزانية الأسبوع (ج.م)</label><input class="in" id="ctWeekly" inputmode="decimal" value="${S.settings.houseWeekly}"></div>
    <button class="btn ghost" id="ctAdd" style="margin-bottom:10px">+ مساهم جديد</button><button class="btn" id="ctSave">حفظ</button>`);
  draw();
  $('ctRows').oninput = $('ctRows').onchange = e => {
    const el = e.target, i = +el.dataset.i, k = el.dataset.k; if (k == null) return;
    if (k === 'me') rows.forEach((r, j) => r.me = j === i); else rows[i][k] = k === 'amount' ? toNum(el.value) : el.value;
  };
  $('ctRows').onclick = e => { const d = e.target.dataset.del; if (d != null) { rows.splice(+d, 1); draw(); } };
  $('ctAdd').onclick = () => { rows.push({ name: '', amount: 0, me: false, notes: '' }); draw(); };
  $('ctSave').onclick = () => busy($('ctSave'), async () => {
    const list = rows.filter(c => c.name.trim()).map(c => ({ ...c, name: c.name.trim() }));
    const weekly = toNum($('ctWeekly').value) || 3000;
    await Promise.all([
      run('replaceRows', SH.contrib, list.map(c => cleanRow([c.name, c.amount, c.me ? 'نعم' : 'لا', c.notes || ''])), 4),
      run('setRange', "'الإعدادات'!B9", [[weekly]])
    ]);
    S.contrib = list; S.settings.houseWeekly = weekly; closeSheet(); toast('اتحفظ'); renderHouse();
  });
};
$('wkAnchorBtn').onclick = () => {
  openSheet(`<h3>بداية الأسبوع</h3>
    <div class="muted" style="margin-bottom:10px">اختار أول يوم في أول أسبوع (مثلاً لو الشهر بدأ يوم تلات، اختار أول تلات). كل 7 أيام بعده هيبقى أسبوع جديد لحد ما تغيّره تاني.</div>
    <div class="f"><label>التاريخ</label><input class="in" type="date" id="anDate" value="${houseWeek ? houseWeek.start : today()}"></div>
    <div class="muted" id="anDay" style="margin:-4px 0 12px"></div>
    <button class="btn" id="anOk">حفظ</button>`);
  const showDay = () => $('anDay').textContent = $('anDate').value ? 'يوم ' + dayName($('anDate').value) : '';
  $('anDate').oninput = showDay; showDay();
  $('anOk').onclick = () => busy($('anOk'), async () => {
    const d = $('anDate').value; if (!d) throw new Error('اختار تاريخ');
    if (!S.weeks.some(w => w.start === d)) { await run('appendRows', SH.weeks, [[d, 'بداية أسبوع يوم ' + parseD(d).toLocaleDateString('ar-EG', { weekday: 'long' })]]); S.weeks.push({ start: d, notes: '' }); }
    houseWeek = weekOf(d); closeSheet(); toast('اتظبط ✓'); renderHouse();
  });
};

/* ================= فورم المدخرات ================= */
let savImage = null, pieces = [{ qty: '', karat: 24, desc: '' }];
const QTY_LBL = { 'جنيه': 'المبلغ (ج.م)', 'دولار': 'عدد الدولارات' };
function savFormSync() {
  const type = segVal('savType'), act = segVal('savAction'), gold = type === 'دهب';
  $('savQtyF').classList.toggle('hidden', gold); $('savGoldF').classList.toggle('hidden', !gold); $('savDescF').classList.toggle('hidden', gold);
  $('savCostF').classList.toggle('hidden', act === 'سحب');
  if (!gold) $('savQtyLbl').textContent = QTY_LBL[type];
  $('savSave').className = 'btn' + (act === 'سحب' ? ' ex' : ''); $('savSave').textContent = act === 'سحب' ? 'سجّل السحب' : (gold ? 'احفظ الشراء' : 'احفظ في المدخرات');
  drawPieces();
}
function drawPieces() {
  $('savPieces').innerHTML = pieces.map((p, i) => `<div class="piece">
    <input class="in" data-k="qty" data-i="${i}" inputmode="decimal" placeholder="جرام" value="${p.qty}" style="direction:ltr;text-align:center">
    <select class="in" data-k="karat" data-i="${i}">${[24, 21, 18].map(k => `<option value="${k}" ${+p.karat === k ? 'selected' : ''}>عيار ${k}</option>`).join('')}</select>
    <input class="in" data-k="desc" data-i="${i}" placeholder="سبيكة / جنيه / خاتم" value="${esc(p.desc)}">
    ${pieces.length > 1 ? `<button class="x" data-del="${i}">×</button>` : '<span></span>'}</div>`).join('');
  costHint();
}
function costHint() {
  const g24 = pieces.reduce((s, p) => s + toNum(p.qty) * (+p.karat) / 24, 0), cost = toNum($('savCost').value);
  $('savCostHint').textContent = g24 && cost ? `يعني ${money(cost / g24)} للجرام عيار 24` : '';
}
$('savPieces').oninput = $('savPieces').onchange = e => { const el = e.target, k = el.dataset.k; if (!k) return; pieces[+el.dataset.i][k] = el.value; costHint(); };
$('savPieces').onclick = e => { const d = e.target.dataset.del; if (d != null) { pieces.splice(+d, 1); drawPieces(); } };
$('savAddPiece').onclick = () => { pieces.push({ qty: '', karat: 24, desc: '' }); drawPieces(); };
$('savCost').oninput = costHint;
segInit('savType', savFormSync); segInit('savAction', savFormSync);
attachAC($('savPlace'), $('savPlaceAc'), placeSource);

function compressImage(file, max = 1400, q = 0.8) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const d = c.toDataURL('image/jpeg', q); res({ data: d.split(',')[1], mime: 'image/jpeg', preview: d });
    };
    img.onerror = () => rej(new Error('مش قادر أقرا الصورة'));
    img.src = url;
  });
}
function bindPhoto(input, prev, set) {
  input.onchange = async () => {
    const f = input.files[0]; if (!f) return;
    try { const r = await compressImage(f); set(r); prev.src = r.preview; prev.style.display = 'block'; } catch (e) { toast(e.message, true); }
  };
}
bindPhoto($('savPhoto'), $('savPhotoPrev'), r => savImage = r);

$('savSave').onclick = () => busy($('savSave'), async () => {
  const type = segVal('savType'), action = segVal('savAction'), sign = action === 'سحب' ? -1 : 1;
  const base = { date: $('savDate').value || today(), type, action, place: $('savPlace').value.trim(), notes: $('savNotes').value.trim(), image: '' };
  let rows;
  if (type === 'دهب') {
    const ps = pieces.filter(p => toNum(p.qty));
    if (!ps.length) throw new Error('اكتب وزن القطعة');
    const group = action === 'إضافة' ? uid('G') : '', cost = action === 'إضافة' ? toNum($('savCost').value) : 0;
    rows = ps.map((p, i) => ({ ...base, id: uid('S') + i, qty: sign * toNum(p.qty), karat: +p.karat, desc: p.desc.trim(), cost: i === 0 ? cost : 0, group }));
  } else {
    const qty = toNum($('savQty').value); if (!qty) { $('savQty').focus(); throw new Error('اكتب المبلغ'); }
    rows = [{ ...base, id: uid('S'), qty: sign * qty, karat: '', desc: $('savDesc').value.trim(), cost: 0, group: '' }];
  }
  if (savImage) { const link = await run('uploadImage', { data: savImage.data, mime: savImage.mime }, type + ' ' + base.place); rows[0].image = link; }
  await run('appendRows', SH.sav, rows.map(savRow));
  S.savings.push(...rows);
  $('savQty').value = ''; $('savDesc').value = ''; $('savNotes').value = ''; $('savCost').value = ''; $('savPhoto').value = ''; $('savPhotoPrev').style.display = 'none'; savImage = null;
  pieces = [{ qty: '', karat: 24, desc: '' }]; drawPieces();
  toast('✓ اتحفظ في المدخرات'); refreshZakat();
});

/* ================= 2) البحث ================= */
function refreshPersonFilter() {
  const v = $('qPerson').value;
  const names = [...new Set([...S.people, ...S.contrib.filter(c => !c.me).map(c => c.name)])];
  $('qPerson').innerHTML = '<option value="">الكل</option><option value="__none">بدون</option>' + names.map(p => `<option ${p === v ? 'selected' : ''}>${esc(p)}</option>`).join('');
}
function syncQType() {
  const house = segVal('qScope') === 'house', v = $('qType').value;
  $('qType').innerHTML = '<option value="">الكل</option>' + (house ? '<option>مصروف</option><option>مساهمة</option>' : '<option>مصروف</option><option>دخل</option><option value="ثابت">ثوابت</option>');
  $('qType').value = [...$('qType').options].some(o => o.value === v) ? v : '';
}
segInit('qScope', () => { syncQType(); renderSearch(); });
syncQType();
let qT;
['qText', 'qFrom', 'qTo', 'qMin', 'qMax', 'qType', 'qPerson'].forEach(id => $(id).addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(renderSearch, 150); }));
$('qClear').onclick = () => { ['qText', 'qFrom', 'qTo', 'qMin', 'qMax', 'qType', 'qPerson'].forEach(id => $(id).value = ''); renderSearch(); };
function renderSearch() {
  const house = segVal('qScope') === 'house', list = house ? S.house : S.tx;
  $('pageSub').textContent = 'في ' + list.length + (house ? ' حركة للبيت' : ' حركة');
  const q = norm($('qText').value), from = $('qFrom').value, to = $('qTo').value, mn = $('qMin').value, mx = $('qMax').value, ty = $('qType').value, pe = $('qPerson').value;
  if (!(q || from || to || mn || mx || ty || pe)) { $('qList').innerHTML = '<div class="empty">اكتب كلمة أو اختار فلتر عشان تبدأ</div>'; $('qCount').textContent = ''; $('qSum').innerHTML = ''; return; }
  const who = x => house ? x.who : x.person;
  const typeOk = x => !ty || (house ? x.kind === ty : (ty === 'ثابت' ? x.cat === 'ثابت' : x.type === ty));
  const res = sortByDate(list.filter(x =>
    (!q || norm(x.desc).includes(q) || norm(x.notes).includes(q) || norm(who(x)).includes(q)) &&
    (!from || x.date >= from) && (!to || x.date <= to) && (!mn || x.amount >= toNum(mn)) && (!mx || x.amount <= toNum(mx)) &&
    typeOk(x) && (!pe || (pe === '__none' ? !who(x) : who(x) === pe))));
  let inc = 0, exp = 0; res.forEach(x => (house ? x.kind === 'مساهمة' : x.type === 'دخل') ? inc += x.amount : exp += x.amount);
  $('qCount').textContent = res.length + ' نتيجة';
  $('qSum').innerHTML = res.length ? sumHtml(inc, exp, house ? 'مساهمات' : 'دخل') : '';
  $('qList').innerHTML = res.length ? res.slice(0, 300).map(x => house ? houseItem(x, true) : txItem(x, true)).join('') : '<div class="empty">مفيش نتايج</div>';
  bindList($('qList'));
}

/* ================= 3) السجل ================= */
let dbMonth = curMonth();
$('dbPrev').onclick = () => { dbMonth = addMonths(dbMonth, -1); renderDb(); };
$('dbNext').onclick = () => { dbMonth = addMonths(dbMonth, 1); renderDb(); };
segInit('dbFilter', () => renderDb());
function renderDb() {
  $('pageSub').textContent = 'كل اللي اتسجّل';
  $('dbMonthLbl').textContent = monthName(dbMonth);
  const f = segVal('dbFilter'), house = f === 'house';
  if (house) {
    const hs = S.house.filter(h => h.date.startsWith(dbMonth));
    const c = hs.filter(h => h.kind === 'مساهمة').reduce((s, h) => s + h.amount, 0), e = hs.filter(h => h.kind === 'مصروف').reduce((s, h) => s + h.amount, 0);
    $('dbSum').innerHTML = sumHtml(c, e, 'مساهمات', 'مصاريف البيت');
  } else { const m = monthTotals(dbMonth); $('dbSum').innerHTML = sumHtml(m.inc, m.exp); }
  const list = house ? sortByDate(S.house.filter(h => h.date.startsWith(dbMonth)))
    : sortByDate(S.tx.filter(t => t.date.startsWith(dbMonth) && (!f || (f === 'ثابت' ? t.cat === 'ثابت' : t.type === f))));
  if (!list.length) { $('dbList').innerHTML = '<div class="empty">مفيش حركات في الشهر ده</div>'; return; }
  const groups = {}; list.forEach(t => (groups[t.date] = groups[t.date] || []).push(t));
  $('dbList').innerHTML = Object.keys(groups).map(d => {
    const ex = groups[d].filter(t => house ? t.kind === 'مصروف' : t.type !== 'دخل').reduce((s, t) => s + t.amount, 0);
    return `<div class="day"><span>${dayName(d)}</span><span style="direction:ltr">${ex ? '−' + fmt(ex) : ''}</span></div><div class="list">${groups[d].map(t => house ? houseItem(t) : txItem(t)).join('')}</div>`;
  }).join('');
  bindList($('dbList'));
}

/* ================= 4) المدخرات ================= */
let calcPrices = null; // أسعار الحاسبة (ممكن تتغير من غير حفظ)
function netWorth(p) {
  p = p || { usd: S.settings.usd, gold24: S.settings.gold24 };
  const t = { egp: 0, usd: 0, gold: {}, g24: 0 };
  S.savings.forEach(s => {
    if (s.type === 'جنيه') t.egp += s.qty; else if (s.type === 'دولار') t.usd += s.qty;
    else if (s.type === 'دهب') { const k = +s.karat || 21; t.gold[k] = (t.gold[k] || 0) + s.qty; t.g24 += s.qty * k / 24; }
  });
  const conv = a => a.currency === 'دولار' ? a.value * (p.usd || 0) : a.value;
  t.usdVal = t.usd * (p.usd || 0); t.goldVal = t.g24 * (p.gold24 || 0);
  t.land = S.assets.filter(a => a.type === 'أرض').reduce((s, a) => s + conv(a), 0);
  t.biz = S.assets.filter(a => a.type === 'بيزنس').reduce((s, a) => s + conv(a), 0);
  t.loans = S.assets.filter(a => a.type === 'سلفة').reduce((s, a) => s + conv(a), 0);
  t.total = t.egp + t.usdVal + t.goldVal + t.land + t.biz + t.loans;
  t.p = p; return t;
}
const goldTxt = g => Object.keys(g).sort((a, b) => b - a).filter(k => Math.abs(g[k]) > 1e-4).map(k => `${fmt(g[k])} جم عيار ${k}`).join(' · ') || '0 جم';
function renderCalc() {
  const p = calcPrices || { usd: S.settings.usd, gold24: S.settings.gold24 }, t = netWorth(p);
  $('nwTotal').textContent = money(t.total);
  const missing = !p.usd || !p.gold24;
  $('nwNote').textContent = missing ? 'اكتب سعر الدولار والدهب تحت عشان الإجمالي يبقى كامل' : (calcPrices ? 'بالأسعار اللي كتبتها (لسه متحفظتش)' : (S.settings.updated ? 'بأسعار ' + S.settings.updated : ''));
  $('nwGold21').textContent = p.gold24 ? `جرام عيار 21 = ${money(p.gold24 * 21 / 24)} · عيار 18 = ${money(p.gold24 * 18 / 24)}` : '';
  $('nwBreak').innerHTML = [
    ['💵 كاش جنيه', money(t.egp)],
    ['💲 دولار', `$${fmt(t.usd)}${p.usd ? ' = ' + money(t.usdVal) : ''}`],
    ['🥇 دهب', `${goldTxt(t.gold)}${p.gold24 ? ' = ' + money(t.goldVal) : ''}`],
    ['🏞️ أرض', money(t.land)], ['💼 بيزنس', money(t.biz)], ['🤝 سلف ليك', money(t.loans)]
  ].map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('');
  $('nwSave').classList.toggle('hidden', !calcPrices);
}
['nwUsd', 'nwGold'].forEach(id => $(id).addEventListener('input', () => {
  calcPrices = { usd: toNum($('nwUsd').value), gold24: toNum($('nwGold').value) };
  renderCalc(); renderGold();
}));
async function savePrices(usd, gold24, debts) {
  // سعر الدولار في B2 بقى معادلة GOOGLEFINANCE، فبنحفظ الدهب بس عشان منمسحش المعادلة
  const calls = [run('setRange', "'الإعدادات'!B3", [[gold24]]), run('setRange', "'الإعدادات'!B8", [[today()]])];
  // B9 في الزكاة بقى معادلة من قايمة الديون
  await Promise.all(calls);
  S.settings.usd = usd; S.settings.gold24 = gold24; S.settings.updated = today();
  S.zakat = await readZakat();
}
$('nwSave').onclick = () => busy($('nwSave'), async () => { await savePrices(calcPrices.usd, calcPrices.gold24); calcPrices = null; toast('اتحفظت الأسعار ✓'); renderSav(); });

function goldGroups() {
  const g = new Map();
  S.savings.filter(s => s.type === 'دهب').forEach(s => { const k = s.group || s.id; if (!g.has(k)) g.set(k, []); g.get(k).push(s); });
  return [...g.values()].map(rows => {
    const g24 = rows.reduce((s, r) => s + r.qty * (+r.karat || 21) / 24, 0), cost = rows.reduce((s, r) => s + (r.cost || 0), 0);
    return { rows, date: rows[0].date, g24, cost, sell: rows[0].qty < 0 };
  }).sort((a, b) => b.date.localeCompare(a.date));
}
function renderGold() {
  const p = calcPrices || { gold24: S.settings.gold24 }, gp = p.gold24 || 0;
  const gs = goldGroups();
  if (!gs.length) { $('goldList').innerHTML = '<div class="empty">لسه مفيش دهب</div>'; return; }
  let tc = 0, tv = 0, tcCovered = 0;
  const html = gs.map(g => {
    const val = g.g24 * gp, diff = val - g.cost;
    if (!g.sell) { tv += val; if (g.cost) { tc += g.cost; tcCovered += val; } }
    const pcs = g.rows.map(r => `${esc(r.desc || 'قطعة')} ${fmt(Math.abs(r.qty))} جم (${r.karat})`).join(' · ');
    return `<div class="purchase" data-id="${esc(g.rows[0].id)}"><div class="h"><span>${g.sell ? '↩️ بيع' : '🥇 شراء'} ${esc(g.date)}</span><span class="muted">${fmt(Math.abs(g.g24))} جم مكافئ 24</span></div>
      <div class="pcs">${pcs}${g.rows[0].place ? ' · 📍 ' + esc(g.rows[0].place) : ''}</div>
      ${g.sell ? '' : `<div class="nums"><div><span>اشتريته بـ</span><b>${g.cost ? fmt(g.cost) : '—'}</b></div><div><span>قيمته النهارده</span><b>${gp ? fmt(val) : '—'}</b></div>
      <div><span>${diff >= 0 ? 'مكسب' : 'خسارة'}</span><b class="${diff >= 0 ? 'c-in' : 'c-ex'}">${gp && g.cost ? (diff >= 0 ? '+' : '−') + fmt(Math.abs(diff)) : '—'}</b></div></div>
      ${g.cost && g.g24 ? `<div class="muted" style="margin-top:6px">جرام 24 كان بـ ${fmt(g.cost / g.g24)}</div>` : ''}`}</div>`;
  }).join('');
  const tdiff = tcCovered - tc;
  $('goldList').innerHTML = html + (gp && tc ? `<div class="kv total"><span>الإجمالي: اشتريت بـ ${fmt(tc)}</span><b class="${tdiff >= 0 ? 'c-in' : 'c-ex'}">${tdiff >= 0 ? '+' : '−'}${fmt(Math.abs(tdiff))}</b></div>` : '');
  $('goldList').onclick = e => { const c = e.target.closest('.purchase'); if (c) openSaving(S.savings.find(x => x.id === c.dataset.id)); };
}
function renderSav() {
  $('pageSub').textContent = 'فلوسك فين';
  if (document.activeElement !== $('nwUsd') && document.activeElement !== $('nwGold')) {
    const p = calcPrices || S.settings; $('nwUsd').value = p.usd || ''; $('nwGold').value = p.gold24 || '';
  }
  renderCalc(); renderGold();
  const byPlace = {};
  S.savings.forEach(s => { const p = s.place || 'بدون مكان', k = s.type === 'دهب' ? 'دهب ' + (s.karat || 21) : s.type; byPlace[p] = byPlace[p] || {}; byPlace[p][k] = (byPlace[p][k] || 0) + s.qty; });
  const unit = k => k === 'جنيه' ? 'ج.م' : k === 'دولار' ? '$' : 'جم';
  const places = Object.keys(byPlace).filter(p => Object.values(byPlace[p]).some(v => Math.abs(v) > 1e-4));
  $('savByPlace').innerHTML = places.length ? places.map(p => `<div class="kv"><span>${esc(p)}</span><b style="direction:rtl;text-align:left">${Object.entries(byPlace[p]).filter(([, v]) => Math.abs(v) > 1e-4).map(([k, v]) => `${fmt(v)} ${unit(k)}${k.startsWith('دهب') ? ' (' + k.split(' ')[1] + ')' : ''}`).join(' · ')}</b></div>`).join('') : '<div class="empty">لسه مفيش مدخرات</div>';
  const assetCard = a => `<div class="asset" data-id="${esc(a.id)}"><div class="h"><span>${a.type === 'أرض' ? '🏞️' : a.type === 'بيزنس' ? '💼' : '🤝'} ${esc(a.name)}</span><span style="direction:ltr">${a.currency === 'دولار' ? '$' : ''}${fmt(a.value)}</span></div>
    <div class="muted">${a.share ? 'نسبتي ' + fmt(a.share) + '% · ' : ''}${a.notes ? esc(a.notes) + ' · ' : ''}${a.place ? esc(a.place) + ' · ' : ''}خاضع للزكاة: ${fmt(a.zakatValue)}${a.image ? ' · 📷' : ''}</div></div>`;
  const la = S.assets.filter(a => a.type !== 'سلفة'), lo = S.assets.filter(a => a.type === 'سلفة');
  $('assetList').innerHTML = la.length ? la.map(assetCard).join('') : '<div class="empty">ضيف الأرض والبيزنس من الزرار اللي فوق</div>';
  $('loanList').innerHTML = lo.length ? lo.map(assetCard).join('') : '<div class="empty">مفيش سلف</div>';
  [$('assetList'), $('loanList')].forEach(el => el.onclick = e => { const c = e.target.closest('.asset'); if (c) openAsset(S.assets.find(a => a.id === c.dataset.id)); });
  const list = S.savings.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const cls = { 'جنيه': 'egp', 'دولار': 'usd', 'دهب': 'gold' }, sym = { 'جنيه': 'ج', 'دولار': '$', 'دهب': 'ذ' };
  $('savList').innerHTML = list.length ? list.map(s => `<div class="item" data-id="${esc(s.id)}">
      <div class="dot ${cls[s.type] || 'egp'}">${sym[s.type] || '•'}</div>
      <div class="mid"><div class="t">${esc(s.desc || s.type)}${s.karat ? ' · عيار ' + s.karat : ''}</div><div class="s"><span>${esc(s.date)}</span>${s.place ? `<span class="tag p">${esc(s.place)}</span>` : ''}${s.image ? '<span>📷</span>' : ''}</div></div>
      <div class="amt ${s.qty < 0 ? 'c-ex' : 'c-in'}">${s.qty < 0 ? '−' : '+'}${fmt(Math.abs(s.qty))} ${unit(s.type)}</div></div>`).join('') : '<div class="empty">لسه مفيش حركات</div>';
  $('savList').onclick = e => { const i = e.target.closest('.item'); if (i) openSaving(S.savings.find(x => x.id === i.dataset.id)); };
}
$('goAddSav').onclick = () => { showTab('add'); $('addMode').querySelector('[data-v=sav]').click(); };

const imgCache = {};
async function showImage(link, holderId) {
  const h = $(holderId); if (!link || !h) return;
  h.innerHTML = '<div class="spin" style="margin:20px auto"></div>';
  try { imgCache[link] = imgCache[link] || await run('getImage', link); h.innerHTML = `<img class="full" src="${imgCache[link]}" alt="">`; }
  catch (e) { h.innerHTML = `<a class="link" href="${esc(link)}" target="_blank">افتح الصورة في Drive</a>`; }
}
function openSaving(s) {
  if (!s) return;
  const gold = s.type === 'دهب', grp = s.group ? S.savings.filter(x => x.group === s.group) : [s];
  const cost = grp.reduce((a, r) => a + (r.cost || 0), 0);
  openSheet(`<h3>${esc(s.desc || s.type)} ${gold ? '· عيار ' + s.karat : ''}</h3>
    <div class="grid2"><div class="f"><label>${gold ? 'الوزن (جم)' : s.type === 'دولار' ? 'عدد الدولارات' : 'المبلغ (ج.م)'}</label><input class="in" id="seQty" inputmode="decimal" value="${Math.abs(s.qty)}" style="direction:ltr;text-align:center"></div>
    ${gold ? `<div class="f"><label>العيار</label><select class="in" id="seKarat">${[24, 21, 18].map(k => `<option ${+s.karat === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>` : `<div class="f"><label>التاريخ</label><input class="in" type="date" id="seDate" value="${s.date}"></div>`}</div>
    ${gold ? `<div class="grid2"><div class="f"><label>التاريخ</label><input class="in" type="date" id="seDate" value="${s.date}"></div>
      <div class="f"><label>سعر شراء الدفعة (ج.م)</label><input class="in" id="seCost" inputmode="decimal" value="${cost || ''}" style="direction:ltr;text-align:center"></div></div>
      ${grp.length > 1 ? `<div class="muted" style="margin:-6px 0 10px">الدفعة دي فيها ${grp.length} قطع، والسعر للدفعة كلها</div>` : ''}` : ''}
    <div class="f"><label>المكان</label><input class="in" id="sePlace" value="${esc(s.place)}" autocomplete="off"><div class="ac" id="sePlaceAc"></div></div>
    <div class="f"><label>الوصف</label><input class="in" id="seDesc" value="${esc(s.desc)}"></div>
    <div class="f"><label>ملاحظات</label><input class="in" id="seNotes" value="${esc(s.notes)}"></div>
    <div id="savImg" style="margin-bottom:12px"></div>
    <div class="row"><button class="btn" id="seSave">حفظ</button><button class="btn danger" id="seDel">حذف</button></div>`);
  attachAC($('sePlace'), $('sePlaceAc'), placeSource);
  showImage(s.image, 'savImg');
  $('seSave').onclick = () => busy($('seSave'), async () => {
    const sign = s.qty < 0 ? -1 : 1, place = $('sePlace').value.trim();
    const o = { ...s, qty: sign * toNum($('seQty').value), date: $('seDate').value, place, desc: $('seDesc').value.trim(), notes: $('seNotes').value.trim(), karat: gold ? +$('seKarat').value : '' };
    if (!o.qty) throw new Error('اكتب الكمية');
    const updates = [];
    if (gold) {
      const newCost = toNum($('seCost').value);
      grp.forEach((r, i) => {
        const x = r.id === s.id ? o : { ...r, date: o.date, place: place || r.place };
        x.cost = i === 0 ? newCost : 0; updates.push(x);
      });
    } else updates.push(o);
    for (const x of updates) { await run('updateRow', SH.sav, x.id, savRow(x)); S.savings[S.savings.findIndex(y => y.id === x.id)] = x; }
    closeSheet(); toast('اتعدّل'); renderSav(); refreshZakat();
  });
  confirmBtn($('seDel'), grp.length > 1 ? 'هتتمسح القطعة دي بس، متأكد؟' : null, async () => {
    if (grp.length > 1 && grp[0].id === s.id && s.cost) { const nx = { ...grp[1], cost: s.cost }; await run('updateRow', SH.sav, nx.id, savRow(nx)); S.savings[S.savings.findIndex(y => y.id === nx.id)] = nx; }
    await run('deleteRow', SH.sav, s.id); S.savings = S.savings.filter(x => x.id !== s.id); closeSheet(); toast('اتمسحت'); renderSav(); refreshZakat();
  });
}
function openAsset(a) {
  a = a || { id: '', name: '', type: 'أرض', share: '', value: '', zakatValue: '', place: '', notes: '', image: '', currency: 'جنيه' };
  let newImg = null;
  openSheet(`<h3>${a.id ? 'تعديل' : 'إضافة'}</h3>
    <div class="seg" id="aType"><button data-v="أرض">أرض</button><button data-v="بيزنس">بيزنس</button><button data-v="سلفة">سلفة ليك</button></div>
    <div class="f"><label id="aNameLbl">الاسم</label><input class="in" id="aName" value="${esc(a.name)}"></div>
    <div class="seg" id="aCur"><button data-v="جنيه">جنيه</button><button data-v="دولار">دولار</button></div>
    <div class="grid2"><div class="f" id="aShareF"><label>نسبتي %</label><input class="in" id="aShare" inputmode="decimal" value="${a.share || ''}" placeholder="مثلاً 25"></div>
    <div class="f"><label id="aValLbl">قيمة حصتي</label><input class="in" id="aVal" inputmode="decimal" value="${a.value === '' ? '' : a.value}"></div></div>
    <div class="f"><label>الخاضع للزكاة</label><input class="in" id="aZk" inputmode="decimal" value="${a.zakatValue === '' ? '' : a.zakatValue}" placeholder="لو فاضي = نفس القيمة">
      <div class="muted" style="margin-top:4px" id="aZkHint"></div></div>
    <div class="f"><label>المكان والتفاصيل</label><input class="in" id="aPlace" value="${esc(a.place)}"></div>
    <div class="f"><label>ملاحظات</label><input class="in" id="aNotes" value="${esc(a.notes)}"></div>
    <div class="f"><label>صورة / ورق</label><div class="photo-pick"><label for="aPhoto">📷 ${a.image ? 'غيّر الصورة' : 'ضيف صورة'}</label><input type="file" id="aPhoto" accept="image/*"><img id="aPhotoPrev" alt=""></div></div>
    <div id="aImg" style="margin-bottom:12px"></div>
    <div class="row"><button class="btn" id="aSave">حفظ</button>${a.id ? '<button class="btn danger" id="aDel">حذف</button>' : ''}</div>`);
  const sync = v => {
    const loan = v === 'سلفة';
    $('aShareF').classList.toggle('hidden', loan);
    $('aNameLbl').textContent = loan ? 'السلفة عند مين' : 'الاسم';
    $('aValLbl').textContent = loan ? 'المبلغ' : 'قيمة حصتي';
    $('aZkHint').textContent = v === 'أرض' ? 'الأرض اللي مش للتجارة: 0.' : v === 'بيزنس' ? 'حصتك من البضاعة والكاش والفلوس اللي ليك.' : 'السلفة اللي متوقع ترجع بتتحسب كلها.';
  };
  segInit('aType', sync); segSet('aType', a.type); sync(a.type);
  segInit('aCur'); segSet('aCur', a.currency || 'جنيه');
  bindPhoto($('aPhoto'), $('aPhotoPrev'), r => newImg = r);
  if (a.image) showImage(a.image, 'aImg');
  $('aSave').onclick = () => busy($('aSave'), async () => {
    const type = segVal('aType'), value = toNum($('aVal').value), zk = $('aZk').value.trim();
    const o = { ...a, id: a.id || uid('A'), name: $('aName').value.trim(), type, currency: segVal('aCur'), share: type === 'سلفة' ? '' : toNum($('aShare').value), value,
      zakatValue: zk === '' ? value : toNum(zk), place: $('aPlace').value.trim(), notes: $('aNotes').value.trim(), updated: today() };
    if (!o.name) throw new Error('اكتب الاسم');
    if (newImg) o.image = await run('uploadImage', { data: newImg.data, mime: newImg.mime }, o.name);
    if (a.id) { await run('updateRow', SH.assets, a.id, assetRow(o)); S.assets[S.assets.findIndex(x => x.id === a.id)] = o; }
    else { await run('appendRows', SH.assets, [assetRow(o)]); S.assets.push(o); }
    closeSheet(); toast('اتحفظ'); renderSav(); refreshZakat();
  });
  if (a.id) confirmBtn($('aDel'), null, async () => { await run('deleteRow', SH.assets, a.id); S.assets = S.assets.filter(x => x.id !== a.id); closeSheet(); toast('اتمسح'); renderSav(); refreshZakat(); });
}
$('addAssetBtn').onclick = () => openAsset(null);

/* ================= 5) الزكاة ================= */
function islamicParts(d) {
  for (const cal of ['islamic-umalqura', 'islamic']) {
    try {
      const p = new Intl.DateTimeFormat('en-u-ca-' + cal, { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
      const g = t => parseInt((p.find(x => x.type === t) || {}).value, 10);
      const r = { d: g('day'), m: g('month'), y: g('year') || g('relatedYear') };
      if (r.d && r.m && r.y) return r;
    } catch (e) { }
  }
  return null;
}
function hijriText(d) { try { return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(d); } catch (e) { return ''; } }
function renderZakat() {
  $('pageSub').textContent = 'ربع العشر';
  const now = new Date(), h = islamicParts(now);
  $('hijriToday').textContent = hijriText(now);
  if (h) {
    if (h.m === 9) $('ramadanInfo').textContent = '🌙 إحنا في رمضان، وقت إخراج الزكاة';
    else for (let i = 1; i < 400; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), p = islamicParts(d);
      if (p && p.m === 9 && p.d === 1) { $('ramadanInfo').textContent = `🌙 رمضان الجاي تقريباً ${d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' })} (فاضل ${i} يوم)`; break; }
    }
  }
  const st = S.settings, z = S.zakat;
  $('pUsd').value = st.usd || ''; $('pGold').value = st.gold24 || ''; $('pDebts').value = z.debts || '';
  $('pricesUpdated').textContent = st.updated ? 'آخر تحديث ' + st.updated : 'لسه متحدثتش';
  const r = $('zkResult');
  if (!st.gold24) { r.className = 'card zk-result no'; r.innerHTML = '<div style="font-size:40px">⚖️</div><b>اكتب سعر جرام الدهب عيار 24 تحت</b><div class="muted">عشان نحسب النصاب ونعرف عليك زكاة ولا لأ</div>'; }
  else if (z.amount > 0) { r.className = 'card zk-result yes'; r.innerHTML = `<div>عليك زكاة</div><div class="big">${money(z.amount)}</div><div style="opacity:.85;font-size:13px">الوعاء ${money(z.base)} فوق النصاب ${money(z.nisab)}</div>`; }
  else { r.className = 'card zk-result no'; r.innerHTML = `<div style="font-size:15px;font-weight:800">أقل من النصاب</div><div class="muted">الوعاء ${money(z.base)} · النصاب ${money(z.nisab)}</div>`; }
  $('zkBreak').innerHTML = [
    ['كاش بالجنيه', money(z.egp)], ['دولار', '$' + fmt(z.usd) + ' = ' + money(z.usdValue)],
    ['دهب (مكافئ عيار 24)', fmt(z.goldGrams24) + ' جم = ' + money(z.goldValue)],
    ['أرض وبيزنس وسلف (الخاضع)', money(z.assets)], ['ديون عليك', '−' + money(z.debts)],
  ].map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')
    + `<div class="kv total"><span>الوعاء الزكوي</span><b>${money(z.base)}</b></div><div class="kv"><span>النصاب (85 جم × سعر الجرام)</span><b>${money(z.nisab)}</b></div>`;
  const log = (z.log || []).slice().reverse();
  $('zkLog').innerHTML = log.length ? log.map(l => `<div class="item" style="cursor:default"><div class="dot in">✓</div><div class="mid"><div class="t">زكاة ${esc(l.year)} هـ</div><div class="s"><span>${esc(l.date)}</span>${l.notes ? `<span>${esc(l.notes)}</span>` : ''}</div></div><div class="amt c-in">${fmt(l.amount)}</div></div>`).join('') : '<div class="empty">لسه مسجلتش إخراج زكاة</div>';
}
$('pSave').onclick = () => busy($('pSave'), async () => {
  await savePrices(toNum($('pUsd').value), toNum($('pGold').value), toNum($('pDebts').value));
  calcPrices = null; toast('اتحسبت ✓'); renderZakat();
});
$('zkLogBtn').onclick = () => {
  const h = islamicParts(new Date()), z = S.zakat;
  openSheet(`<h3>تسجيل إخراج الزكاة</h3>
    <div class="grid2"><div class="f"><label>السنة الهجرية</label><input class="in" id="zY" inputmode="numeric" value="${h ? h.y : ''}"></div>
    <div class="f"><label>تاريخ الإخراج</label><input class="in" type="date" id="zD" value="${today()}"></div></div>
    <div class="f"><label>الوعاء (ج.م)</label><input class="in" id="zB" inputmode="decimal" value="${Math.round(z.base || 0)}"></div>
    <div class="f"><label>المبلغ اللي طلعته (ج.م)</label><input class="in amount" id="zA" inputmode="decimal" value="${Math.round(z.amount || 0)}"></div>
    <div class="f"><label>ملاحظات</label><input class="in" id="zN" placeholder="مثلاً: اتوزعت على..."></div>
    <button class="btn in" id="zOk">سجّل</button>`);
  $('zOk').onclick = () => busy($('zOk'), async () => {
    const amt = toNum($('zA').value); if (!amt) throw new Error('اكتب المبلغ');
    await run('appendRows', 'الزكاة', [["'" + $('zY').value, $('zD').value, toNum($('zB').value), amt, clean($('zN').value)]]);
    S.zakat = await readZakat(); closeSheet(); toast('ربنا يتقبل ✓'); renderZakat();
  });
};

/* ================= 6) التقارير ================= */
let repMonth = curMonth();
$('repPrev').onclick = () => { repMonth = addMonths(repMonth, -1); renderRep(); };
$('repNext').onclick = () => { repMonth = addMonths(repMonth, 1); renderRep(); };
function hbars(entries, color) {
  const max = Math.max(...entries.map(e => e[1]), 1);
  return entries.map(([k, v, sub]) => `<div class="hbar"><div class="top"><span>${esc(k)}${sub ? ` <span class="muted">${sub}</span>` : ''}</span><b>${fmt(v)}</b></div><div class="track"><i style="width:${v / max * 100}%;background:${color || 'var(--p)'}"></i></div></div>`).join('');
}
function snapshotNow() {
  const t = netWorth(), items = [];
  items.push(['كاش', t.egp, '']);
  if (t.usd) items.push(['دولار', t.usdVal, fmt(t.usd) + ' دولار بسعر ' + fmt(t.p.usd)]);
  if (t.g24) items.push(['دهب', t.goldVal, goldTxt(t.gold) + ' بسعر ' + fmt(t.p.gold24)]);
  S.assets.forEach(a => items.push([a.type === 'سلفة' ? a.name + ' (سلفة)' : a.name, a.currency === 'دولار' ? a.value * (t.p.usd || 0) : a.value, a.currency === 'دولار' ? fmt(a.value) + ' دولار' : '']));
  return items;
}
function renderRep() {
  $('pageSub').textContent = 'صورة شاملة';
  $('repMonthLbl').textContent = monthName(repMonth);
  const m = monthTotals(repMonth), prev = monthTotals(addMonths(repMonth, -1));
  const [y, mo] = repMonth.split('-').map(Number), days = repMonth === curMonth() ? new Date().getDate() : new Date(y, mo, 0).getDate();
  const chg = prev.exp ? Math.round((m.exp - prev.exp) / prev.exp * 100) : null;
  $('repStats').innerHTML = `
    <div class="stat"><span>الدخل</span><b class="c-in">${fmt(m.inc)}</b></div>
    <div class="stat"><span>المصروف</span><b class="c-ex">${fmt(m.exp)}</b><em>${chg === null ? '' : (chg > 0 ? '▲ ' : '▼ ') + Math.abs(chg) + '% عن الشهر اللي فات'}</em></div>
    <div class="stat"><span>الصافي</span><b class="c-p">${fmt(m.net)}</b><em>${m.inc ? 'وفّرت ' + Math.round(m.net / m.inc * 100) + '% من الدخل' : ''}</em></div>
    <div class="stat"><span>متوسط المصروف اليومي</span><b>${fmt(m.exp / days)}</b></div>`;
  const months = []; for (let i = 5; i >= 0; i--) months.push(addMonths(repMonth, -i));
  const data = months.map(k => ({ k, ...monthTotals(k) })), mx = Math.max(...data.map(d => Math.max(d.inc, d.exp)), 1);
  $('repBars').innerHTML = data.map(d => `<div class="col"><div class="pair"><i style="height:${d.inc / mx * 100}%;background:var(--in)"></i><i style="height:${d.exp / mx * 100}%;background:var(--ex)"></i></div><div class="lbl">${new Date(+d.k.slice(0, 4), +d.k.slice(5) - 1, 1).toLocaleDateString('ar-EG-u-nu-latn', { month: 'short' })}</div></div>`).join('');
  const regular = m.exp - m.fixed;
  $('repSplit').innerHTML = m.exp ? hbars([['ثوابت', m.fixed, Math.round(m.fixed / m.exp * 100) + '%'], ['مصروف عادي', regular, Math.round(regular / m.exp * 100) + '%']], '#7C3AED') : '<div class="empty">مفيش مصروف في الشهر ده</div>';
  const exTx = S.tx.filter(t => t.type !== 'دخل' && t.date.startsWith(repMonth));
  const byP = {}; exTx.forEach(t => { const k = t.person || 'بدون تحديد'; byP[k] = (byP[k] || 0) + t.amount; });
  const pe = Object.entries(byP).sort((a, b) => b[1] - a[1]);
  $('repPeople').innerHTML = pe.length ? hbars(pe) : '<div class="empty">مفيش بيانات</div>';
  const byD = {}; exTx.forEach(t => { byD[t.desc] = byD[t.desc] || [0, 0]; byD[t.desc][0] += t.amount; byD[t.desc][1]++; });
  const top = Object.entries(byD).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8).map(([k, v]) => [k, v[0], v[1] > 1 ? '×' + v[1] : '']);
  $('repTop').innerHTML = top.length ? hbars(top, 'var(--ex)') : '<div class="empty">مفيش بيانات</div>';
  // البيت
  const hs = S.house.filter(h => h.date.startsWith(repMonth));
  const hc = hs.filter(h => h.kind === 'مساهمة').reduce((s, h) => s + h.amount, 0), he = hs.filter(h => h.kind === 'مصروف');
  const byW = {}; he.forEach(h => { const w = weekOf(h.date).start; byW[w] = (byW[w] || 0) + h.amount; });
  const heSum = he.reduce((s, h) => s + h.amount, 0);
  $('repHouse').innerHTML = hs.length ? `<div class="kv"><span>المساهمات</span><b class="c-in">${fmt(hc)}</b></div><div class="kv"><span>المصاريف</span><b class="c-ex">${fmt(heSum)}</b></div><div class="kv total"><span>الفرق</span><b>${fmt(hc - heSum)}</b></div>
    <div class="sub-h">حسب الأسبوع (الميزانية ${fmt(S.settings.houseWeekly)})</div>${hbars(Object.keys(byW).sort().map(w => ['أسبوع ' + shortDay(w), byW[w], byW[w] > S.settings.houseWeekly ? '⚠️ فوق الميزانية' : '']), '#C2410C')}` : '<div class="empty">مفيش حركات للبيت في الشهر ده</div>';
  // السنين
  const years = {}; S.snaps.forEach(s => { years[s.year] = years[s.year] || []; years[s.year].push(s); });
  const ys = Object.keys(years).sort();
  const now = netWorth(), cy = String(new Date().getFullYear()), ready = S.settings.usd && S.settings.gold24;
  const rows = ys.map(y => ({ y, total: years[y].reduce((s, x) => s + x.value, 0), items: years[y] }));
  if (!years[cy] && ready) rows.push({ y: cy, total: now.total, live: true, items: snapshotNow().map(([item, value, notes]) => ({ item, value, notes })) });
  const mxY = Math.max(...rows.map(r => r.total), 1);
  $('repYears').innerHTML = rows.length ? rows.map((r, i) => {
    const pv = i ? rows[i - 1].total : 0, g = pv ? Math.round((r.total - pv) / pv * 100) : null;
    return `<div class="year-row" data-y="${esc(r.y)}"><div class="y">${esc(r.y)}${r.live ? '<div class="muted" style="font-size:10px">النهارده</div>' : ''}</div><div class="bar"><i style="width:${r.total / mxY * 100}%"></i></div>
      <div class="v">${fmt(r.total)}${g !== null ? `<div class="g ${g >= 0 ? 'c-in' : 'c-ex'}">${g >= 0 ? '▲' : '▼'} ${Math.abs(g)}%</div>` : ''}</div></div>`;
  }).join('') : '<div class="empty">مفيش لقطات لسه</div>';
  $('repYears').onclick = e => {
    const r = e.target.closest('.year-row'); if (!r) return;
    const row = rows.find(x => x.y === r.dataset.y);
    openSheet(`<h3>ممتلكاتك ${esc(row.y)}${row.live ? ' (النهارده)' : ''}</h3>${row.items.map(x => `<div class="kv"><span>${esc(x.item)}${x.notes ? `<div class="muted">${esc(x.notes)}</div>` : ''}</span><b>${fmt(x.value)}</b></div>`).join('')}<div class="kv total"><span>الإجمالي</span><b>${money(row.total)}</b></div>`);
  };
  $('snapBtn').textContent = years[cy] ? `حدّث لقطة ${cy} بأرقام النهارده` : `سجّل لقطة ${cy} بأرقام النهارده`;
  $('snapBtn').onclick = () => busy($('snapBtn'), async () => {
    if (!ready) throw new Error('اكتب سعر الدولار والدهب الأول من تاب المدخرات');
    const items = snapshotNow();
    await run('replaceWhere', SH.snaps, 1, cy, items.map(([item, value, notes]) => cleanRow(["'" + cy, item, Math.round(value * 100) / 100, notes + (notes ? ' · ' : '') + 'لقطة ' + today()])));
    S.snaps = S.snaps.filter(s => s.year !== cy).concat(items.map(([item, value, notes]) => ({ year: cy, item, value, notes })));
    toast('اتسجلت لقطة ' + cy + ' ✓'); renderRep();
  });
}

/* ================= تشغيل ================= */
$('refreshBtn').onclick = () => load(true);
['txDate', 'savDate', 'hDate'].forEach(id => $(id).value = today());
savFormSync();

export function start() {
  // اعرض آخر بيانات محفوظة على طول، وحدّث من الشيت في الخلفية
  if (loadCache()) $('loader').classList.add('off');
  else if (window.bootMsg) bootMsg('بقرا البيانات من الشيت...');
  load();
  // حدّث لما ترجع للأبلكيشن بعد ما كان في الخلفية
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(); });
}
export function logout() { signOut(); try { localStorage.removeItem(CACHE_KEY); } catch (e) { } location.reload(); }
