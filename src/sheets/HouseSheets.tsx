// نوافذ البيت: تعديل حركة، تأكيد مساهمة، تعديل المساهمين، بداية الأسبوع
import { useState } from 'react';
import { useStore } from '../store';
import { useActions } from '../actions';
import { AmountInput, AutoInput, Busy, Confirm, Field, PeopleChips, rankSource, num } from '../components/ui';
import { HOUSE_FIXED } from '../constants';
import { fixedPaid, makeIndex } from '../lib/calc';
import { clean, curMonth, dayName, parseD, today } from '../lib/format';
import { contribRow, houseRow, SETTINGS_CELLS, SH } from '../lib/sheets';
import type { Contributor, HouseEntry } from '../lib/types';

export function useHouseSource() {
  const { d } = useStore();
  return rankSource(makeIndex(d.house.filter(h => h.kind === 'مصروف')));
}
export const otherContributors = (c: Contributor[]) => c.filter(x => !x.me).map(x => x.name);

export function HouseEdit({ h }: { h: HouseEntry }) {
  const { d, setD, w, closeSheet, toast } = useStore();
  const src = useHouseSource();
  const isC = h.kind === 'مساهمة';
  const [desc, setDesc] = useState(h.desc);
  const [amount, setAmount] = useState(String(h.amount));
  const [who, setWho] = useState(h.who);
  const [date, setDate] = useState(h.date);
  const [notes, setNotes] = useState(h.notes);
  return (
    <>
      <h3>{isC ? 'مساهمة' : 'مصروف البيت'}</h3>
      <Field label="البيان">{isC ? <input className="in" value={desc} onChange={e => setDesc(e.target.value)} /> : <AutoInput value={desc} onChange={setDesc} source={src} />}</Field>
      <Field label="المبلغ (ج.م)"><AmountInput value={amount} onChange={setAmount} /></Field>
      {!isC && <Field label="لصالح"><PeopleChips value={who} onChange={setWho} allowAdd={false} extra={otherContributors(d.contrib)} /></Field>}
      <Field label="التاريخ"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <Field label="ملاحظات"><input className="in" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      <div className="row">
        <Busy onClick={async () => {
          const o: HouseEntry = { ...h, desc: desc.trim(), amount: num(amount), who, date, notes: notes.trim() };
          if (!o.desc || !o.amount) throw new Error('البيان والمبلغ مطلوبين');
          await w('updateRow', SH.house, h.id, houseRow(o));
          setD(x => ({ ...x, house: x.house.map(y => (y.id === h.id ? o : y)) })); closeSheet(); toast('اتعدّل');
        }}>حفظ</Busy>
        <Confirm onConfirm={async () => { await w('deleteRow', SH.house, h.id); setD(x => ({ ...x, house: x.house.filter(y => y.id !== h.id) })); closeSheet(); toast('اتمسح'); }} />
      </div>
    </>
  );
}

export function ContribConfirm({ c, mk }: { c: Contributor; mk: string }) {
  const { d, closeSheet, toast } = useStore();
  const { addHouse, linkHouseFixed } = useActions();
  const [amount, setAmount] = useState(String(c.amount));
  const [date, setDate] = useState(mk === curMonth() ? today() : mk + '-01');
  const fx = c.me && d.fixed.find(f => f.name === HOUSE_FIXED);
  return (
    <>
      <h3>وصلت مساهمة {c.name}</h3>
      <Field label="المبلغ (ج.م)"><AmountInput value={amount} onChange={setAmount} /></Field>
      <Field label="التاريخ"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      {fx && !fixedPaid(d.tx, fx, date.slice(0, 7)) && <div className="muted" style={{ margin: '-4px 0 10px' }}>💸 هيتسجل كمان "{HOUSE_FIXED}" في ثوابتك</div>}
      <Busy className="btn in" onClick={async () => {
        const amt = num(amount); if (!amt) throw new Error('اكتب المبلغ');
        await addHouse({ kind: 'مساهمة', desc: 'مساهمة ' + c.name, amount: amt, who: c.name, date: date || today() });
        if (c.me) await linkHouseFixed(amt, date);
        closeSheet(); toast('✓ مساهمة ' + c.name);
      }}>وصلت ✓</Busy>
    </>
  );
}

export function ContribEditor() {
  const { d, setD, w, closeSheet, toast } = useStore();
  const [rows, setRows] = useState<Contributor[]>(d.contrib.map(c => ({ ...c })));
  const [weekly, setWeekly] = useState(String(d.settings.houseWeekly));
  const upd = (i: number, p: Partial<Contributor>) => setRows(r => r.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <>
      <h3>المساهمين في البيت</h3>
      {rows.map((c, i) => (
        <div key={i}>
          <div className="fx-edit">
            <input className="in" value={c.name} placeholder="الاسم" onChange={e => upd(i, { name: e.target.value })} />
            <input className="in" value={c.amount || ''} inputMode="decimal" placeholder="المبلغ" style={{ direction: 'ltr', textAlign: 'center' }} onChange={e => upd(i, { amount: num(e.target.value) })} />
            <button className="x" type="button" onClick={() => setRows(r => r.filter((_, j) => j !== i))}>×</button>
          </div>
          <div className="fx-edit-sub"><span className="muted">مساهمة شهرية</span>
            <label className="sw"><input type="radio" name="ctMe" checked={c.me} onChange={() => setRows(r => r.map((x, j) => ({ ...x, me: j === i })))} /> ده أنا</label></div>
        </div>
      ))}
      <Field label="ميزانية الأسبوع (ج.م)"><input className="in" inputMode="decimal" value={weekly} onChange={e => setWeekly(e.target.value)} /></Field>
      <button type="button" className="btn ghost" style={{ marginBottom: 10 }} onClick={() => setRows(r => [...r, { name: '', amount: 0, me: false, notes: '' }])}>+ مساهم جديد</button>
      <Busy onClick={async () => {
        const list = rows.filter(c => c.name.trim()).map(c => ({ ...c, name: c.name.trim() }));
        const wk = num(weekly) || 3000;
        await w('replaceRows', SH.contrib, list.map(contribRow), 4);
        await w('setRange', SETTINGS_CELLS.houseWeekly, [[wk]]);
        setD(x => ({ ...x, contrib: list, settings: { ...x.settings, houseWeekly: wk } })); closeSheet(); toast('اتحفظ');
      }}>حفظ</Busy>
    </>
  );
}

export function AnchorPicker({ initial, onDone }: { initial: string; onDone: (d: string) => void }) {
  const { d, setD, w, closeSheet, toast } = useStore();
  const [date, setDate] = useState(initial);
  return (
    <>
      <h3>بداية الأسبوع</h3>
      <div className="muted" style={{ marginBottom: 10 }}>اختار أول يوم في أول أسبوع (مثلاً لو الشهر بدأ يوم تلات، اختار أول تلات). كل 7 أيام بعده هيبقى أسبوع جديد لحد ما تغيّره تاني.</div>
      <Field label="التاريخ" hint={date ? 'يوم ' + dayName(date) : ''}><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <Busy onClick={async () => {
        if (!date) throw new Error('اختار تاريخ');
        if (!d.weeks.some(x => x.start === date)) {
          const note = 'بداية أسبوع يوم ' + parseD(date).toLocaleDateString('ar-EG', { weekday: 'long' });
          await w('appendRows', SH.weeks, [[date, clean(note)]]);
          setD(x => ({ ...x, weeks: [...x.weeks, { start: date, notes: note }] }));
        }
        onDone(date); closeSheet(); toast('اتظبط ✓');
      }}>حفظ</Busy>
    </>
  );
}
