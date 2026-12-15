// تاب الإضافة: حركة فلوس + الثوابت، مدخرات، البيت
import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { useActions } from '../actions';
import { AmountInput, AutoInput, Busy, Empty, Field, HouseItem, PeopleChips, PhotoPick, Seg, num, type Img } from '../components/ui';
import { HOUSE_FIXED } from '../constants';
import { usePlaceSource } from '../hooks';
import { contribPaid, fixedPaid, fundBalance, houseIn, monthTotals, sortByDate, weekOf, type Week } from '../lib/calc';
import { curMonth, dayName, fmt, money, monthName, monthShort, shortDay, addDays, today, uid } from '../lib/format';
import { API } from '../lib/api';
import { savRow, SH } from '../lib/sheets';
import type { Saving, SavAction, SavType, TxType } from '../lib/types';
import { FixedConfirm, FixedEditor, TxEdit, useDescSource } from '../sheets/TxSheets';
import { AnchorPicker, ContribConfirm, ContribEditor, HouseEdit, otherContributors, useHouseSource } from '../sheets/HouseSheets';

type Mode = 'tx' | 'sav' | 'house';

export function AddTab({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  const { d } = useStore();
  const cm = curMonth(), m = monthTotals(d.tx, cm);
  return (
    <>
      {mode !== 'house' && <div className="card">
        <h2>الشهر ده <small>{monthName(cm)}</small></h2>
        <div className="sum">
          <div><span>دخل</span><b className="c-in">{fmt(m.inc)}</b></div>
          <div><span>مصروف</span><b className="c-ex">{fmt(m.exp)}</b></div>
          <div><span>الباقي</span><b className="c-p">{fmt(m.net)}</b></div>
        </div>
      </div>}
      <Seg className="big" value={mode} onChange={setMode} options={[{ v: 'tx', label: '💸 حركة فلوس' }, { v: 'sav', label: '🏦 مدخرات' }, { v: 'house', label: '🏠 البيت' }]} />
      {mode === 'tx' && <><TxForm /><FixedCard /></>}
      {mode === 'sav' && <SavForm />}
      {mode === 'house' && <HouseView />}
    </>
  );
}

/* ---------- حركة فلوس ---------- */
function TxForm() {
  const { d, toast } = useStore();
  const { addTx, linkMyContribution } = useActions();
  const src = useDescSource();
  const [type, setType] = useState<TxType>('مصروف');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [person, setPerson] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  return (
    <div className="card">
      <Seg className="type" value={type} onChange={setType} options={[{ v: 'مصروف', label: 'مصروف' }, { v: 'دخل', label: 'دخل' }]} />
      <Field label="البيان"><AutoInput id="txDesc" value={desc} onChange={setDesc} source={src} placeholder="مثلاً: بنزين، مرتب، سوبر ماركت"
        onPick={it => { if (!amount && it.amount) setAmount(String(it.amount)); if (!person && it.person) setPerson(it.person); if (it.type === 'دخل' || it.type === 'مصروف') setType(it.type); }} /></Field>
      <Field label="المبلغ (ج.م)"><AmountInput id="txAmount" value={amount} onChange={setAmount} /></Field>
      <Field label="لصالح مين" opt><PeopleChips value={person} onChange={setPerson} /></Field>
      <details><summary>+ التاريخ والملاحظات</summary>
        <Field label="التاريخ"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="ملاحظات"><input className="in" value={notes} onChange={e => setNotes(e.target.value)} placeholder="اختياري" /></Field>
      </details>
      <Busy className={'btn ' + (type === 'دخل' ? 'in' : 'ex')} onClick={async () => {
        const o = { type, desc: desc.trim(), amount: num(amount), person, date: date || today(), notes: notes.trim(), cat: 'عادي' as const };
        if (!o.desc) throw new Error('اكتب البيان');
        if (!o.amount) throw new Error('اكتب المبلغ');
        const fx = d.fixed.find(f => f.name === o.desc && f.kind === o.type);
        const t = await addTx({ ...o, cat: fx ? 'ثابت' : 'عادي' });
        if (t.cat === 'ثابت' && t.desc === HOUSE_FIXED) await linkMyContribution(t.amount, t.date);
        setDesc(''); setAmount(''); setNotes(''); setDate(today()); setPerson('');
        toast('✓ اتسجّل ' + t.desc + ' — ' + money(t.amount));
      }}>{type === 'دخل' ? 'سجّل الدخل' : 'سجّل المصروف'}</Busy>
    </div>
  );
}

function FixedCard() {
  const { d, openSheet } = useStore();
  const cm = curMonth();
  const items = d.fixed.filter(f => f.active);
  const groups: [string, typeof items][] = [['دخل ثابت', items.filter(f => f.kind === 'دخل')], ['مصاريف ثابتة', items.filter(f => f.kind === 'مصروف')]];
  const exp = groups[1][1];
  const paidN = exp.filter(f => fixedPaid(d.tx, f, cm)).length;
  const left = exp.filter(f => !fixedPaid(d.tx, f, cm)).reduce((s, f) => s + f.amount, 0);
  return (
    <div className="card">
      <h2><span>ثوابت الشهر</span><button className="link" onClick={() => openSheet(<FixedEditor />)}>تعديل</button></h2>
      {exp.length > 0 && <><div className="muted">اتدفع {paidN} من {exp.length} · فاضل {money(left)}</div>
        <div className="progress"><i style={{ width: (paidN / exp.length * 100) + '%' }} /></div></>}
      {!items.length && <Empty>مفيش ثوابت، دوس تعديل وضيف</Empty>}
      {groups.map(([title, list]) => list.length > 0 && (
        <div key={title}>
          {groups[0][1].length > 0 && <div className="sub-h">{title}</div>}
          {list.map(f => {
            const p = fixedPaid(d.tx, f, cm), inc = f.kind === 'دخل';
            return (
              <div key={f.name} className={'fx-row' + (p ? ' paid' : '')} onClick={() => openSheet(p ? <TxEdit t={p} /> : <FixedConfirm f={f} />)}>
                <div className="fx-check" style={p && inc ? { background: 'var(--in)', borderColor: 'var(--in)' } : undefined}>{p ? '✓' : ''}</div>
                <div style={{ flex: 1, minWidth: 0 }}><div className="t">{f.name}</div><div className="muted">{p ? (inc ? 'وصل ' : 'اتدفع ') + p.date : f.person || 'لسه'}</div></div>
                <div className={inc ? 'c-in' : ''} style={{ fontWeight: 800, direction: 'ltr' }}>{inc ? '+' : ''}{fmt(p ? p.amount : f.amount)}</div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ---------- المدخرات ---------- */
interface Piece { qty: string; karat: number; desc: string }
const QTY_LBL: Record<SavType, string> = { 'جنيه': 'المبلغ (ج.م)', 'دولار': 'عدد الدولارات', 'دهب': 'الوزن' };
function SavForm() {
  const { setD, w, toast, refreshZakat } = useStore();
  const placeSrc = usePlaceSource();
  const [type, setType] = useState<SavType>('جنيه');
  const [action, setAction] = useState<SavAction>('إضافة');
  const [qty, setQty] = useState('');
  const [pieces, setPieces] = useState<Piece[]>([{ qty: '', karat: 24, desc: '' }]);
  const [cost, setCost] = useState('');
  const [place, setPlace] = useState('');
  const [desc, setDesc] = useState('');
  const [img, setImg] = useState<Img | null>(null);
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  const gold = type === 'دهب';
  const g24 = pieces.reduce((s, p) => s + num(p.qty) * p.karat / 24, 0);
  const upd = (i: number, p: Partial<Piece>) => setPieces(ps => ps.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="card">
      <Field label="نوع المدخرات"><Seg value={type} onChange={setType} options={[{ v: 'جنيه', label: 'جنيه' }, { v: 'دولار', label: 'دولار' }, { v: 'دهب', label: 'دهب' }]} /></Field>
      <Seg className="type" value={action} onChange={setAction} options={[{ v: 'إضافة', label: 'إضافة' }, { v: 'سحب', label: 'سحب' }]} />
      {!gold && <Field label={QTY_LBL[type]}><AmountInput value={qty} onChange={setQty} /></Field>}
      {gold && <Field label={<>القطع <span className="opt">(الوزن بالجرام · العيار · الوصف)</span></>}>
        {pieces.map((p, i) => (
          <div className="piece" key={i}>
            <input className="in" inputMode="decimal" placeholder="جرام" value={p.qty} style={{ direction: 'ltr', textAlign: 'center' }} onChange={e => upd(i, { qty: e.target.value })} />
            <select className="in" value={p.karat} onChange={e => upd(i, { karat: Number(e.target.value) })}>{[24, 21, 18].map(k => <option key={k} value={k}>عيار {k}</option>)}</select>
            <input className="in" placeholder="سبيكة / جنيه / خاتم" value={p.desc} onChange={e => upd(i, { desc: e.target.value })} />
            {pieces.length > 1 ? <button className="x" type="button" onClick={() => setPieces(ps => ps.filter((_, j) => j !== i))}>×</button> : <span />}
          </div>
        ))}
        <button className="link" type="button" onClick={() => setPieces(ps => [...ps, { qty: '', karat: 24, desc: '' }])}>+ قطعة تانية</button>
        {action === 'إضافة' && <div style={{ marginTop: 8 }}><Field label="سعر الشراء الإجمالي (ج.م)" hint={g24 && num(cost) ? `يعني ${money(num(cost) / g24)} للجرام عيار 24` : ''}><AmountInput value={cost} onChange={setCost} /></Field></div>}
      </Field>}
      <Field label="مكانها حالياً"><AutoInput value={place} onChange={setPlace} source={placeSrc} placeholder="مثلاً: البنك الأهلي، الخزنة، البيت" /></Field>
      {!gold && <Field label="الوصف" opt><input className="in" value={desc} onChange={e => setDesc(e.target.value)} placeholder="مثلاً: شهادة 3 سنين" /></Field>}
      <Field label="صورة" opt><PhotoPick label="صوّر أو اختار صورة" value={img} onChange={setImg} /></Field>
      <details><summary>+ التاريخ والملاحظات</summary>
        <Field label="التاريخ"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="ملاحظات"><input className="in" value={notes} onChange={e => setNotes(e.target.value)} placeholder="اختياري" /></Field>
      </details>
      <Busy className={'btn' + (action === 'سحب' ? ' ex' : '')} onClick={async () => {
        const sign = action === 'سحب' ? -1 : 1;
        const base = { date: date || today(), type, action, place: place.trim(), notes: notes.trim(), image: '' };
        let rows: Saving[];
        if (gold) {
          const ps = pieces.filter(p => num(p.qty));
          if (!ps.length) throw new Error('اكتب وزن القطعة');
          const group = action === 'إضافة' ? uid('G') : '';
          rows = ps.map((p, i) => ({ ...base, id: uid('S') + i, qty: sign * num(p.qty), karat: p.karat, desc: p.desc.trim(), cost: i === 0 && action === 'إضافة' ? num(cost) : 0, group }));
        } else {
          if (!num(qty)) throw new Error('اكتب المبلغ');
          rows = [{ ...base, id: uid('S'), qty: sign * num(qty), karat: '', desc: desc.trim(), cost: 0, group: '' }];
        }
        if (img) {
          if (!navigator.onLine) throw new Error('الصور محتاجة نت، شيل الصورة أو استنى النت');
          rows[0].image = await API.uploadImage(img, type + ' ' + base.place);
        }
        await w('appendRows', SH.sav, rows.map(savRow));
        setD(x => ({ ...x, savings: [...x.savings, ...rows] }));
        setQty(''); setDesc(''); setNotes(''); setCost(''); setImg(null); setPieces([{ qty: '', karat: 24, desc: '' }]);
        toast('✓ اتحفظ في المدخرات'); refreshZakat();
      }}>{action === 'سحب' ? 'سجّل السحب' : gold ? 'احفظ الشراء' : 'احفظ في المدخرات'}</Busy>
    </div>
  );
}

/* ---------- البيت ---------- */
function HouseView() {
  const { d, openSheet, toast } = useStore();
  const { addHouse } = useActions();
  const src = useHouseSource();
  const [week, setWeek] = useState<Week | null>(null);
  const w = week || weekOf(d.weeks, today());
  const budget = d.settings.houseWeekly || 3000;
  const exp = useMemo(() => sortByDate(houseIn(d.house, w.start, w.end).filter(h => h.kind === 'مصروف')), [d.house, w.start, w.end]);
  const spent = exp.reduce((s, h) => s + h.amount, 0), left = budget - spent;
  const isNow = w.start <= today() && today() <= w.end;
  const mk = w.start.slice(0, 7);
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [who, setWho] = useState('');
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState('');
  let got = 0, expected = 0, paidN = 0;
  for (const c of d.contrib) { const p = contribPaid(d.house, c, mk); expected += c.amount; if (p) { got += p.amount; paidN++; } }
  return (
    <>
      <div className={'card week-card' + (left < 0 ? ' over' : '')}>
        <div className="wnav">
          <button onClick={() => setWeek(weekOf(d.weeks, addDays(w.end, 1)))}>‹</button>
          <b>{shortDay(w.start)} ← {shortDay(w.end)}{isNow ? ' · الأسبوع ده' : ''}</b>
          <button onClick={() => setWeek(weekOf(d.weeks, addDays(w.start, -1)))}>›</button>
        </div>
        <div className="muted">فاضل من ميزانية الأسبوع</div>
        <div className="big">{money(left)}</div>
        <div className="progress" style={{ marginTop: 8 }}><i style={{ width: Math.min(100, spent / budget * 100) + '%' }} /></div>
        <div className="mini">
          <div><span>الميزانية</span><b>{fmt(budget)}</b></div>
          <div><span>اتصرف</span><b>{fmt(spent)}</b></div>
          <div><span>رصيد الصندوق</span><b>{fmt(fundBalance(d.house))}</b></div>
        </div>
      </div>
      <div className="card">
        <h2>مصروف للبيت</h2>
        <Field label="البيان"><AutoInput value={desc} onChange={setDesc} source={src} placeholder="مثلاً: خضار، فراخ، منظفات" onPick={it => { if (!amount && it.amount) setAmount(String(it.amount)); }} /></Field>
        <Field label="المبلغ (ج.م)"><AmountInput value={amount} onChange={setAmount} /></Field>
        <Field label="لصالح مين" opt><PeopleChips value={who} onChange={setWho} extra={otherContributors(d.contrib)} /></Field>
        <details><summary>+ التاريخ والملاحظات</summary>
          <Field label="التاريخ"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
          <Field label="ملاحظات"><input className="in" value={notes} onChange={e => setNotes(e.target.value)} placeholder="اختياري" /></Field>
        </details>
        <Busy className="btn home" onClick={async () => {
          if (!desc.trim()) throw new Error('اكتب البيان');
          if (!num(amount)) throw new Error('اكتب المبلغ');
          const h = await addHouse({ kind: 'مصروف', desc: desc.trim(), amount: num(amount), who, date: date || today(), notes: notes.trim() });
          setDesc(''); setAmount(''); setNotes(''); setDate(today()); setWho(''); setWeek(weekOf(d.weeks, h.date));
          toast('✓ ' + h.desc + ' — ' + money(h.amount));
        }}>سجّل مصروف البيت</Busy>
      </div>
      <div className="card"><h2><span>مصاريف الأسبوع</span><small>{exp.length ? exp.length + ' مصروف' : ''}</small></h2>
        <div className="list">{exp.length ? exp.map(h => <HouseItem key={h.id} h={h} showDate onClick={() => openSheet(<HouseEdit h={h} />)} />) : <Empty>لسه مفيش مصاريف في الأسبوع ده</Empty>}</div>
      </div>
      <div className="card">
        <h2><span>مساهمات {monthShort(mk)}</span><button className="link" onClick={() => openSheet(<ContribEditor />)}>تعديل</button></h2>
        {d.contrib.length > 0 && <><div className="muted">وصل {money(got)} من {money(expected)}</div><div className="progress"><i style={{ width: (paidN / d.contrib.length * 100) + '%' }} /></div></>}
        {d.contrib.length ? d.contrib.map(c => {
          const p = contribPaid(d.house, c, mk);
          return (
            <div key={c.name} className={'fx-row' + (p ? ' paid' : '')} onClick={() => openSheet(p ? <HouseEdit h={p} /> : <ContribConfirm c={c} mk={mk} />)}>
              <div className="fx-check">{p ? '✓' : ''}</div>
              <div style={{ flex: 1, minWidth: 0 }}><div className="t" style={{ fontWeight: 700 }}>{c.name}{c.me && <> <span className="tag p">أنا</span></>}</div><div className="muted">{p ? 'وصلت ' + p.date : 'لسه'}</div></div>
              <div style={{ fontWeight: 800, direction: 'ltr' }}>{fmt(p ? p.amount : c.amount)}</div>
            </div>
          );
        }) : <Empty>دوس تعديل وضيف المساهمين</Empty>}
      </div>
      <div className="card">
        <h2>بداية الأسبوع</h2>
        <div className="muted" style={{ marginBottom: 10 }}>{d.weeks.length ? `الأسابيع ماشية من يوم ${dayName(w.anchor)}، كل 7 أيام أسبوع جديد.` : 'لسه محددتش، فالأسبوع بيبدأ من أول الشهر.'}</div>
        <button className="btn ghost" onClick={() => openSheet(<AnchorPicker initial={w.start} onDone={dt => { setWeek(null); toast('الأسبوع بيبدأ ' + dayName(dt)); }} />)}>غيّر يوم بداية الأسبوع</button>
      </div>
    </>
  );
}
