// نوافذ: تعديل مدخرات، أصول، ديون وسداد، جمعيات
import { useState } from 'react';
import { useStore } from '../store';
import { useActions } from '../actions';
import { AutoInput, Busy, Confirm, DriveImage, Empty, Field, PhotoPick, Seg, num, type Img } from '../components/ui';
import { API } from '../lib/api';
import { debtPaid, debtRemaining, jamiyaStatus } from '../lib/calc';
import { curMonth, fmt, money, monthName, today, uid } from '../lib/format';
import { assetRow, debtRow, jamiyaRow, paymentRow, savRow, SH } from '../lib/sheets';
import type { Asset, AssetType, Currency, Debt, DebtDir, Jamiya, Saving } from '../lib/types';
import { usePlaceSource } from '../hooks';

/* ---------- المدخرات ---------- */
export function SavingEdit({ s }: { s: Saving }) {
  const { d, setD, w, closeSheet, toast, refreshZakat } = useStore();
  const placeSrc = usePlaceSource();
  const gold = s.type === 'دهب';
  const grp = s.group ? d.savings.filter(x => x.group === s.group) : [s];
  const [qty, setQty] = useState(String(Math.abs(s.qty)));
  const [karat, setKarat] = useState(String(s.karat || 24));
  const [date, setDate] = useState(s.date);
  const [cost, setCost] = useState(String(grp.reduce((a, r) => a + (r.cost || 0), 0) || ''));
  const [place, setPlace] = useState(s.place);
  const [desc, setDesc] = useState(s.desc);
  const [notes, setNotes] = useState(s.notes);
  const save = async () => {
    const sign = s.qty < 0 ? -1 : 1;
    const o: Saving = { ...s, qty: sign * num(qty), date, place: place.trim(), desc: desc.trim(), notes: notes.trim(), karat: gold ? Number(karat) : '' };
    if (!o.qty) throw new Error('اكتب الكمية');
    const updates: Saving[] = gold
      ? grp.map((r, i) => ({ ...(r.id === s.id ? o : { ...r, date: o.date, place: o.place || r.place }), cost: i === 0 ? num(cost) : 0 }))
      : [o];
    for (const x of updates) await w('updateRow', SH.sav, x.id, savRow(x));
    setD(v => ({ ...v, savings: v.savings.map(y => updates.find(u => u.id === y.id) || y) }));
    closeSheet(); toast('اتعدّل'); refreshZakat();
  };
  const del = async () => {
    if (grp.length > 1 && grp[0].id === s.id && s.cost) { // انقل سعر الدفعة للقطعة اللي بعدها
      const nx = { ...grp[1], cost: s.cost };
      await w('updateRow', SH.sav, nx.id, savRow(nx));
      setD(v => ({ ...v, savings: v.savings.map(y => (y.id === nx.id ? nx : y)) }));
    }
    await w('deleteRow', SH.sav, s.id);
    setD(v => ({ ...v, savings: v.savings.filter(y => y.id !== s.id) })); closeSheet(); toast('اتمسحت'); refreshZakat();
  };
  return (
    <>
      <h3>{s.desc || s.type}{gold ? ' · عيار ' + s.karat : ''}</h3>
      <div className="grid2">
        <Field label={gold ? 'الوزن (جم)' : s.type === 'دولار' ? 'عدد الدولارات' : 'المبلغ (ج.م)'}><input className="in" inputMode="decimal" value={qty} onChange={e => setQty(e.target.value)} style={{ direction: 'ltr', textAlign: 'center' }} /></Field>
        {gold ? <Field label="العيار"><select className="in" value={karat} onChange={e => setKarat(e.target.value)}>{[24, 21, 18].map(k => <option key={k}>{k}</option>)}</select></Field>
          : <Field label="التاريخ"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>}
      </div>
      {gold && <div className="grid2">
        <Field label="التاريخ"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="سعر شراء الدفعة (ج.م)"><input className="in" inputMode="decimal" value={cost} onChange={e => setCost(e.target.value)} style={{ direction: 'ltr', textAlign: 'center' }} /></Field>
      </div>}
      {gold && grp.length > 1 && <div className="muted" style={{ margin: '-6px 0 10px' }}>الدفعة دي فيها {grp.length} قطع، والسعر للدفعة كلها</div>}
      <Field label="المكان"><AutoInput value={place} onChange={setPlace} source={placeSrc} /></Field>
      <Field label="الوصف"><input className="in" value={desc} onChange={e => setDesc(e.target.value)} /></Field>
      <Field label="ملاحظات"><input className="in" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      <div style={{ marginBottom: 12 }}><DriveImage link={s.image} /></div>
      <div className="row"><Busy onClick={save}>حفظ</Busy><Confirm onConfirm={del} sure={grp.length > 1 ? 'هتتمسح القطعة دي بس، متأكد؟' : undefined} /></div>
    </>
  );
}

/* ---------- الأصول ---------- */
export function AssetEdit({ a }: { a?: Asset }) {
  const { setD, w, closeSheet, toast, refreshZakat } = useStore();
  const [type, setType] = useState<AssetType>(a?.type || 'أرض');
  const [cur, setCur] = useState<Currency>(a?.currency || 'جنيه');
  const [name, setName] = useState(a?.name || '');
  const [share, setShare] = useState(a?.share === '' || a?.share == null ? '' : String(a.share));
  const [value, setValue] = useState(a ? String(a.value) : '');
  const [zk, setZk] = useState(a ? String(a.zakatValue) : '');
  const [place, setPlace] = useState(a?.place || '');
  const [notes, setNotes] = useState(a?.notes || '');
  const [img, setImg] = useState<Img | null>(null);
  return (
    <>
      <h3>{a ? 'تعديل' : 'إضافة'} أرض / بيزنس</h3>
      <Seg value={type} onChange={setType} options={[{ v: 'أرض', label: 'أرض' }, { v: 'بيزنس', label: 'بيزنس' }]} />
      <Field label="الاسم"><input className="in" value={name} onChange={e => setName(e.target.value)} placeholder="مثلاً: أرض المنصورة الجديدة" /></Field>
      <Seg value={cur} onChange={setCur} options={[{ v: 'جنيه', label: 'جنيه' }, { v: 'دولار', label: 'دولار' }]} />
      <div className="grid2">
        <Field label="نسبتي %"><input className="in" inputMode="decimal" value={share} onChange={e => setShare(e.target.value)} placeholder="مثلاً 25" /></Field>
        <Field label="قيمة حصتي"><input className="in" inputMode="decimal" value={value} onChange={e => setValue(e.target.value)} /></Field>
      </div>
      <Field label="الخاضع للزكاة" hint={type === 'أرض' ? 'الأرض اللي مش للتجارة: 0.' : 'حصتك من البضاعة والكاش والفلوس اللي ليك.'}>
        <input className="in" inputMode="decimal" value={zk} onChange={e => setZk(e.target.value)} placeholder="لو فاضي = نفس القيمة" /></Field>
      <Field label="المكان والتفاصيل"><input className="in" value={place} onChange={e => setPlace(e.target.value)} /></Field>
      <Field label="ملاحظات"><input className="in" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      <Field label="صورة / ورق"><PhotoPick label={a?.image ? 'غيّر الصورة' : 'ضيف صورة'} value={img} onChange={setImg} /></Field>
      {a?.image && !img && <div style={{ marginBottom: 12 }}><DriveImage link={a.image} /></div>}
      <div className="row">
        <Busy onClick={async () => {
          const v = num(value);
          const o: Asset = { id: a?.id || uid('A'), name: name.trim(), type, currency: cur, share: share.trim() === '' ? '' : num(share), value: v,
            zakatValue: zk.trim() === '' ? v : num(zk), place: place.trim(), notes: notes.trim(), image: a?.image || '', updated: today() };
          if (!o.name) throw new Error('اكتب الاسم');
          if (img) o.image = await API.uploadImage(img, o.name);
          if (a) { await w('updateRow', SH.assets, a.id, assetRow(o, today())); setD(x => ({ ...x, assets: x.assets.map(y => (y.id === a.id ? o : y)) })); }
          else { await w('appendRows', SH.assets, [assetRow(o, today())]); setD(x => ({ ...x, assets: [...x.assets, o] })); }
          closeSheet(); toast('اتحفظ'); refreshZakat();
        }}>حفظ</Busy>
        {a && <Confirm onConfirm={async () => { await w('deleteRow', SH.assets, a.id); setD(x => ({ ...x, assets: x.assets.filter(y => y.id !== a.id) })); closeSheet(); toast('اتمسح'); refreshZakat(); }} />}
      </div>
    </>
  );
}

/* ---------- الديون والسلف ---------- */
export function DebtEdit({ debt, dir: dir0 }: { debt?: Debt; dir?: DebtDir }) {
  const { setD, w, closeSheet, toast, refreshZakat } = useStore();
  const [dir, setDir] = useState<DebtDir>(debt?.dir || dir0 || 'ليا');
  const [name, setName] = useState(debt?.name || '');
  const [amount, setAmount] = useState(debt ? String(debt.amount) : '');
  const [cur, setCur] = useState<Currency>(debt?.currency || 'جنيه');
  const [date, setDate] = useState(debt?.date || today());
  const [notes, setNotes] = useState(debt?.notes || '');
  return (
    <>
      <h3>{debt ? 'تعديل' : 'إضافة'} {dir === 'ليا' ? 'سلفة ليك' : 'دين عليك'}</h3>
      <Seg className="type" value={dir} onChange={setDir} options={[{ v: 'ليا', label: 'ليا (سلفت حد)' }, { v: 'عليا', label: 'عليا (استلفت)' }]} />
      <Field label={dir === 'ليا' ? 'عند مين' : 'لمين'}><input className="in" value={name} onChange={e => setName(e.target.value)} /></Field>
      <Seg value={cur} onChange={setCur} options={[{ v: 'جنيه', label: 'جنيه' }, { v: 'دولار', label: 'دولار' }]} />
      <div className="grid2">
        <Field label="المبلغ"><input className="in" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} style={{ direction: 'ltr', textAlign: 'center' }} /></Field>
        <Field label="التاريخ"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      </div>
      <Field label="ملاحظات"><input className="in" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      <div className="row">
        <Busy onClick={async () => {
          const o: Debt = { id: debt?.id || uid('D'), dir, name: name.trim(), amount: num(amount), currency: cur, date, notes: notes.trim() };
          if (!o.name || !o.amount) throw new Error('الاسم والمبلغ مطلوبين');
          if (debt) { await w('updateRow', SH.debts, debt.id, debtRow(o)); setD(x => ({ ...x, debts: x.debts.map(y => (y.id === debt.id ? o : y)) })); }
          else { await w('appendRows', SH.debts, [debtRow(o)]); setD(x => ({ ...x, debts: [...x.debts, o] })); }
          closeSheet(); toast('اتحفظ'); refreshZakat();
        }}>حفظ</Busy>
        {debt && <Confirm onConfirm={async () => {
          await w('deleteRow', SH.debts, debt.id);
          setD(x => ({ ...x, debts: x.debts.filter(y => y.id !== debt.id) })); closeSheet(); toast('اتمسح'); refreshZakat();
        }} />}
      </div>
    </>
  );
}

export function DebtView({ debt }: { debt: Debt }) {
  const { d, setD, w, openSheet, toast, refreshZakat } = useStore();
  const pays = d.payments.filter(p => p.debtId === debt.id).sort((a, b) => b.date.localeCompare(a.date));
  const rem = debtRemaining(debt, d.payments), unit = debt.currency === 'دولار' ? '$' : 'ج.م';
  const [amount, setAmount] = useState(rem > 0 ? String(rem) : '');
  const [date, setDate] = useState(today());
  return (
    <>
      <h3>{debt.dir === 'ليا' ? '🤝 ' + debt.name + ' (سلفة ليك)' : '💳 ' + debt.name + ' (دين عليك)'}</h3>
      <div className="kv"><span>المبلغ</span><b>{fmt(debt.amount)} {unit}</b></div>
      <div className="kv"><span>{debt.dir === 'ليا' ? 'رجعلك' : 'سددت'}</span><b className="c-in">{fmt(debtPaid(debt, d.payments))} {unit}</b></div>
      <div className="kv total"><span>الباقي</span><b className={rem > 0 ? 'c-ex' : 'c-in'}>{rem > 0 ? fmt(rem) + ' ' + unit : 'خلص ✓'}</b></div>
      {debt.notes && <div className="muted" style={{ margin: '6px 0' }}>{debt.notes}</div>}
      {rem > 0 && <>
        <div className="sub-h">{debt.dir === 'ليا' ? 'سجّل اللي رجعلك' : 'سجّل سداد'}</div>
        <div className="grid2">
          <Field label={'المبلغ (' + unit + ')'}><input className="in" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} style={{ direction: 'ltr', textAlign: 'center' }} /></Field>
          <Field label="التاريخ"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        </div>
        <Busy className="btn in" onClick={async () => {
          const amt = num(amount); if (!amt) throw new Error('اكتب المبلغ');
          const p = { id: uid('P'), debtId: debt.id, date, amount: amt, notes: '' };
          await w('appendRows', SH.payments, [paymentRow(p)]);
          setD(x => ({ ...x, payments: [...x.payments, p] })); toast('اتسجل ✓'); refreshZakat();
          openSheet(<DebtView debt={debt} key={p.id} />);
        }}>سجّل</Busy>
      </>}
      <div className="sub-h">الدفعات</div>
      {pays.length ? pays.map(p => (
        <div className="kv" key={p.id}><span>{p.date}</span><b>{fmt(p.amount)} {unit}
          <button className="link" style={{ color: 'var(--ex)', marginInlineStart: 8 }} onClick={async () => {
            await w('deleteRow', SH.payments, p.id); setD(x => ({ ...x, payments: x.payments.filter(y => y.id !== p.id) })); refreshZakat();
            openSheet(<DebtView debt={debt} key={'del' + p.id} />);
          }}>×</button></b></div>
      )) : <Empty>لسه مفيش دفعات</Empty>}
      <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => openSheet(<DebtEdit debt={debt} />)}>تعديل البيانات</button>
    </>
  );
}

/* ---------- الجمعيات ---------- */
export function JamiyaEdit({ j }: { j?: Jamiya }) {
  const { d, setD, w, closeSheet, toast } = useStore();
  const [name, setName] = useState(j?.name || '');
  const [monthly, setMonthly] = useState(j ? String(j.monthly) : '');
  const [months, setMonths] = useState(j ? String(j.months) : '');
  const [start, setStart] = useState(j?.start || curMonth());
  const [turn, setTurn] = useState(j ? String(j.turn) : '');
  const [fixedName, setFixedName] = useState(j?.fixedName || '');
  const [notes, setNotes] = useState(j?.notes || '');
  return (
    <>
      <h3>{j ? 'تعديل' : 'إضافة'} جمعية</h3>
      <Field label="الاسم"><input className="in" value={name} onChange={e => setName(e.target.value)} placeholder="مثلاً: جمعية الشغل" /></Field>
      <div className="grid2">
        <Field label="القسط الشهري"><input className="in" inputMode="decimal" value={monthly} onChange={e => setMonthly(e.target.value)} /></Field>
        <Field label="عدد الشهور"><input className="in" inputMode="numeric" value={months} onChange={e => setMonths(e.target.value)} /></Field>
      </div>
      <div className="grid2">
        <Field label="أول شهر"><input className="in" type="month" value={start} onChange={e => setStart(e.target.value)} /></Field>
        <Field label="دوري (رقم الشهر)"><input className="in" inputMode="numeric" value={turn} onChange={e => setTurn(e.target.value)} /></Field>
      </div>
      <Field label="مربوطة ببند في الثوابت" hint="لو اخترت بند، بنعد الشهور اللي اتدفعت فعلاً. لو لأ، بنعتبر كل شهر عدى اتدفع.">
        <select className="in" value={fixedName} onChange={e => setFixedName(e.target.value)}><option value="">مش مربوطة</option>{d.fixed.filter(f => f.kind === 'مصروف').map(f => <option key={f.name}>{f.name}</option>)}</select></Field>
      <Field label="ملاحظات"><input className="in" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      <div className="row">
        <Busy onClick={async () => {
          const o: Jamiya = { id: j?.id || uid('J'), name: name.trim(), monthly: num(monthly), months: num(months), start, turn: num(turn), fixedName, received: j?.received || false, notes: notes.trim() };
          if (!o.name || !o.monthly || !o.months || !o.turn) throw new Error('الاسم والقسط وعدد الشهور والدور مطلوبين');
          if (o.turn > o.months) throw new Error('الدور لازم يبقى من 1 لـ ' + o.months);
          if (j) { await w('updateRow', SH.jamiyas, j.id, jamiyaRow(o)); setD(x => ({ ...x, jamiyas: x.jamiyas.map(y => (y.id === j.id ? o : y)) })); }
          else { await w('appendRows', SH.jamiyas, [jamiyaRow(o)]); setD(x => ({ ...x, jamiyas: [...x.jamiyas, o] })); }
          closeSheet(); toast('اتحفظ');
        }}>حفظ</Busy>
        {j && <Confirm onConfirm={async () => { await w('deleteRow', SH.jamiyas, j.id); setD(x => ({ ...x, jamiyas: x.jamiyas.filter(y => y.id !== j.id) })); closeSheet(); toast('اتمسحت'); }} />}
      </div>
    </>
  );
}

export function JamiyaView({ j }: { j: Jamiya }) {
  const { d, setD, w, openSheet, closeSheet, toast } = useStore();
  const { addTx } = useActions();
  const s = jamiyaStatus(j, d.tx, curMonth());
  return (
    <>
      <h3>🔄 {j.name}</h3>
      <div className="kv"><span>القسط</span><b>{money(j.monthly)} × {j.months} شهر</b></div>
      <div className="kv"><span>هتقبض</span><b className="c-in">{money(s.payout)}</b></div>
      <div className="kv"><span>دورك</span><b>{monthName(s.turnMonth)} (الشهر {j.turn})</b></div>
      <div className="kv"><span>دفعت</span><b>{s.paidCount} من {j.months} شهر ({money(s.paidAmount)})</b></div>
      <div className="kv"><span>بتخلص</span><b>{monthName(s.end)}</b></div>
      {s.state === 'due' && <Busy className="btn in" style={{ marginTop: 12 }} onClick={async () => {
        await addTx({ type: 'دخل', desc: 'قبض ' + j.name, amount: s.payout });
        const o = { ...j, received: true };
        await w('updateRow', SH.jamiyas, j.id, jamiyaRow(o));
        setD(x => ({ ...x, jamiyas: x.jamiyas.map(y => (y.id === j.id ? o : y)) })); closeSheet(); toast('مبروك 🎉 اتسجل ' + money(s.payout) + ' كدخل');
      }}>قبضت {money(s.payout)} ✓</Busy>}
      <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => openSheet(<JamiyaEdit j={j} />)}>تعديل</button>
    </>
  );
}
