// نوافذ: تعديل حركة، تأكيد بند ثابت، تعديل الثوابت
import { useState } from 'react';
import { useStore } from '../store';
import { useActions } from '../actions';
import { AmountInput, AutoInput, Busy, Confirm, Field, PeopleChips, rankSource, Seg, num } from '../components/ui';
import { HOUSE_FIXED } from '../constants';
import { makeIndex } from '../lib/calc';
import { today } from '../lib/format';
import { fixedRow, SH, txRow } from '../lib/sheets';
import type { Fixed, Tx, TxCat, TxType } from '../lib/types';

export function useDescSource() {
  const { d } = useStore();
  return rankSource(makeIndex(d.tx, d.fixed.map(f => ({ label: f.name, count: 0, date: '', amount: f.amount, person: f.person, type: f.kind }))));
}

export function TxEdit({ t }: { t: Tx }) {
  const { setD, w, closeSheet, toast } = useStore();
  const src = useDescSource();
  const [type, setType] = useState<TxType>(t.type);
  const [desc, setDesc] = useState(t.desc);
  const [amount, setAmount] = useState(String(t.amount));
  const [person, setPerson] = useState(t.person);
  const [date, setDate] = useState(t.date);
  const [cat, setCat] = useState<TxCat>(t.cat);
  const [notes, setNotes] = useState(t.notes);
  return (
    <>
      <h3>تعديل الحركة</h3>
      <Seg className="type" value={type} onChange={setType} options={[{ v: 'مصروف', label: 'مصروف' }, { v: 'دخل', label: 'دخل' }]} />
      <Field label="البيان"><AutoInput value={desc} onChange={setDesc} source={src} /></Field>
      <Field label="المبلغ (ج.م)"><AmountInput value={amount} onChange={setAmount} /></Field>
      <Field label="لصالح"><PeopleChips value={person} onChange={setPerson} allowAdd={false} /></Field>
      <div className="grid2">
        <Field label="التاريخ"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label="التصنيف"><select className="in" value={cat} onChange={e => setCat(e.target.value as TxCat)}><option>عادي</option><option>ثابت</option></select></Field>
      </div>
      <Field label="ملاحظات"><input className="in" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      <div className="row">
        <Busy onClick={async () => {
          const o: Tx = { ...t, type, cat, desc: desc.trim(), amount: num(amount), person, date, notes: notes.trim() };
          if (!o.desc || !o.amount) throw new Error('البيان والمبلغ مطلوبين');
          await w('updateRow', SH.tx, t.id, txRow(o));
          setD(x => ({ ...x, tx: x.tx.map(y => (y.id === t.id ? o : y)) })); closeSheet(); toast('اتعدّلت');
        }}>حفظ</Busy>
        <Confirm onConfirm={async () => { await w('deleteRow', SH.tx, t.id); setD(x => ({ ...x, tx: x.tx.filter(y => y.id !== t.id) })); closeSheet(); toast('اتمسحت'); }} />
      </div>
    </>
  );
}

export function FixedConfirm({ f }: { f: Fixed }) {
  const { d, closeSheet, toast } = useStore();
  const { addTx, linkMyContribution } = useActions();
  const [amount, setAmount] = useState(String(f.amount));
  const [person, setPerson] = useState(f.person);
  const [date, setDate] = useState(today());
  const linked = f.name === HOUSE_FIXED && d.contrib.some(c => c.me);
  const income = f.kind === 'دخل';
  return (
    <>
      <h3>{income ? 'وصل' : 'تأكيد'}: {f.name}</h3>
      <Field label="المبلغ (ج.م)" hint={f.notes || undefined}><AmountInput value={amount} onChange={setAmount} /></Field>
      {linked && <div className="muted" style={{ margin: '-6px 0 10px' }}>🏠 هيتسجل كمان كمساهمتك في صندوق البيت</div>}
      {!income && <Field label="لصالح"><PeopleChips value={person} onChange={setPerson} allowAdd={false} /></Field>}
      <Field label="التاريخ"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <Busy className={'btn ' + (income ? 'in' : 'ex')} onClick={async () => {
        const amt = num(amount); if (!amt) throw new Error('اكتب المبلغ');
        const t = await addTx({ type: f.kind, cat: 'ثابت', desc: f.name, amount: amt, person: income ? '' : person, date: date || today() });
        if (linked) await linkMyContribution(amt, t.date);
        closeSheet(); toast('✓ ' + f.name);
      }}>{income ? 'وصل ✓' : 'اتدفع ✓'}</Busy>
    </>
  );
}

export function FixedEditor() {
  const { d, setD, w, closeSheet, toast } = useStore();
  const [rows, setRows] = useState<Fixed[]>(d.fixed.map(f => ({ ...f })));
  const upd = (i: number, p: Partial<Fixed>) => setRows(r => r.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <>
      <h3>تعديل الثوابت</h3>
      {rows.map((f, i) => (
        <div key={i}>
          <div className="fx-edit">
            <input className="in" value={f.name} placeholder="البند" onChange={e => upd(i, { name: e.target.value })} />
            <input className="in" value={f.amount || ''} inputMode="decimal" placeholder="المبلغ" style={{ direction: 'ltr', textAlign: 'center' }} onChange={e => upd(i, { amount: num(e.target.value) })} />
            <button className="x" type="button" onClick={() => setRows(r => r.filter((_, j) => j !== i))}>×</button>
          </div>
          <div className="fx-edit-sub" style={{ gridTemplateColumns: '1fr 1fr auto' }}>
            <select className="in" value={f.kind} onChange={e => upd(i, { kind: e.target.value as TxType })}><option>مصروف</option><option>دخل</option></select>
            <select className="in" value={f.person} onChange={e => upd(i, { person: e.target.value })}><option value="">لصالح (اختياري)</option>{d.people.map(p => <option key={p}>{p}</option>)}</select>
            <label className="sw"><input type="checkbox" checked={f.active} onChange={e => upd(i, { active: e.target.checked })} /> مفعّل</label>
          </div>
        </div>
      ))}
      <button type="button" className="btn ghost" style={{ marginBottom: 10 }} onClick={() => setRows(r => [...r, { name: '', amount: 0, person: '', active: true, notes: '', kind: 'مصروف' }])}>+ بند جديد</button>
      <Busy onClick={async () => {
        const list = rows.filter(f => f.name.trim()).map(f => ({ ...f, name: f.name.trim() }));
        await w('replaceRows', SH.fixed, list.map(fixedRow), 6);
        setD(x => ({ ...x, fixed: list })); closeSheet(); toast('اتحفظت الثوابت');
      }}>حفظ</Busy>
    </>
  );
}
