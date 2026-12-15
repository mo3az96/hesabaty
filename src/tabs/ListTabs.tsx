// تاب البحث وتاب السجل
import { useState } from 'react';
import { useStore } from '../store';
import { Empty, HouseItem, Seg, SumRow, TxItem, num } from '../components/ui';
import { monthTotals, sortByDate } from '../lib/calc';
import { addMonths, curMonth, dayName, fmt, monthName, norm } from '../lib/format';
import type { HouseEntry, Tx } from '../lib/types';
import { TxEdit } from '../sheets/TxSheets';
import { HouseEdit } from '../sheets/HouseSheets';

type Scope = 'tx' | 'house';
export function SearchTab() {
  const { d, openSheet } = useStore();
  const [scope, setScope] = useState<Scope>('tx');
  const [q, setQ] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [mn, setMn] = useState(''); const [mx, setMx] = useState(''); const [ty, setTy] = useState(''); const [pe, setPe] = useState('');
  const house = scope === 'house';
  const names = [...new Set([...d.people, ...d.contrib.filter(c => !c.me).map(c => c.name)])];
  const any = q || from || to || mn || mx || ty || pe;
  const nq = norm(q);
  const who = (x: Tx | HouseEntry) => ('person' in x ? x.person : x.who);
  const typeOk = (x: Tx | HouseEntry) => !ty || ('kind' in x ? x.kind === ty : ty === 'ثابت' ? x.cat === 'ثابت' : x.type === ty);
  const list: (Tx | HouseEntry)[] = house ? d.house : d.tx;
  const res = any ? sortByDate(list.filter(x =>
    (!nq || norm(x.desc).includes(nq) || norm(x.notes).includes(nq) || norm(who(x)).includes(nq)) &&
    (!from || x.date >= from) && (!to || x.date <= to) && (!mn || x.amount >= num(mn)) && (!mx || x.amount <= num(mx)) &&
    typeOk(x) && (!pe || (pe === '__none' ? !who(x) : who(x) === pe)))) : [];
  let inc = 0, exp = 0;
  for (const x of res) (('kind' in x ? x.kind === 'مساهمة' : x.type === 'دخل') ? (inc += x.amount) : (exp += x.amount));
  return (
    <>
      <div className="card">
        <Seg value={scope} onChange={v => { setScope(v); setTy(''); }} options={[{ v: 'tx', label: 'حركاتي' }, { v: 'house', label: 'مصاريف البيت' }]} />
        <div className="f"><label>دوّر بالبيان أو الملاحظات</label><input className="in" value={q} onChange={e => setQ(e.target.value)} placeholder="اكتب أي كلمة..." autoComplete="off" /></div>
        <div className="grid2">
          <div className="f"><label>من تاريخ</label><input className="in" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
          <div className="f"><label>إلى تاريخ</label><input className="in" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
        </div>
        <div className="grid2">
          <div className="f"><label>مبلغ من</label><input className="in" inputMode="decimal" value={mn} onChange={e => setMn(e.target.value)} placeholder="0" /></div>
          <div className="f"><label>مبلغ إلى</label><input className="in" inputMode="decimal" value={mx} onChange={e => setMx(e.target.value)} placeholder="∞" /></div>
        </div>
        <div className="grid2">
          <div className="f"><label>النوع</label><select className="in" value={ty} onChange={e => setTy(e.target.value)}>
            <option value="">الكل</option>{house ? <><option>مصروف</option><option>مساهمة</option></> : <><option>مصروف</option><option>دخل</option><option value="ثابت">ثوابت</option></>}</select></div>
          <div className="f"><label>لصالح</label><select className="in" value={pe} onChange={e => setPe(e.target.value)}>
            <option value="">الكل</option><option value="__none">بدون</option>{names.map(p => <option key={p}>{p}</option>)}</select></div>
        </div>
        <button className="link" onClick={() => { setQ(''); setFrom(''); setTo(''); setMn(''); setMx(''); setTy(''); setPe(''); }}>مسح البحث</button>
      </div>
      <div className="card">
        <h2><span>النتائج</span><small>{any ? res.length + ' نتيجة' : ''}</small></h2>
        {any && res.length > 0 && <div style={{ marginBottom: 6 }}><SumRow inc={inc} exp={exp} l1={house ? 'مساهمات' : 'دخل'} /></div>}
        <div className="list">
          {!any ? <Empty>اكتب كلمة أو اختار فلتر عشان تبدأ</Empty> : !res.length ? <Empty>مفيش نتايج</Empty> :
            res.slice(0, 300).map(x => 'kind' in x
              ? <HouseItem key={x.id} h={x} showDate onClick={() => openSheet(<HouseEdit h={x} />)} />
              : <TxItem key={x.id} t={x} showDate onClick={() => openSheet(<TxEdit t={x} />)} />)}
        </div>
      </div>
    </>
  );
}

type DbF = '' | 'مصروف' | 'دخل' | 'ثابت' | 'house';
export function DbTab() {
  const { d, openSheet } = useStore();
  const [month, setMonth] = useState(curMonth());
  const [f, setF] = useState<DbF>('');
  const house = f === 'house';
  let sum;
  if (house) {
    const hs = d.house.filter(h => h.date.startsWith(month));
    sum = <SumRow inc={hs.filter(h => h.kind === 'مساهمة').reduce((s, h) => s + h.amount, 0)} exp={hs.filter(h => h.kind === 'مصروف').reduce((s, h) => s + h.amount, 0)} l1="مساهمات" l2="مصاريف البيت" />;
  } else { const m = monthTotals(d.tx, month); sum = <SumRow inc={m.inc} exp={m.exp} />; }
  const list: (Tx | HouseEntry)[] = house ? sortByDate(d.house.filter(h => h.date.startsWith(month)))
    : sortByDate(d.tx.filter(t => t.date.startsWith(month) && (!f || (f === 'ثابت' ? t.cat === 'ثابت' : t.type === f))));
  const groups = new Map<string, (Tx | HouseEntry)[]>();
  for (const t of list) { if (!groups.has(t.date)) groups.set(t.date, []); groups.get(t.date)!.push(t); }
  return (
    <>
      <div className="mnav"><button onClick={() => setMonth(addMonths(month, 1))}>‹</button><b>{monthName(month)}</b><button onClick={() => setMonth(addMonths(month, -1))}>›</button></div>
      <div className="card">{sum}</div>
      <Seg className="big" value={f} onChange={setF} options={[{ v: '', label: 'الكل' }, { v: 'مصروف', label: 'مصروف' }, { v: 'دخل', label: 'دخل' }, { v: 'ثابت', label: 'ثوابت' }, { v: 'house', label: 'البيت' }]} />
      <div className="card">
        {!list.length ? <Empty>مفيش حركات في الشهر ده</Empty> : [...groups.entries()].map(([day, items]) => {
          const ex = items.filter(t => ('kind' in t ? t.kind === 'مصروف' : t.type !== 'دخل')).reduce((s, t) => s + t.amount, 0);
          return (
            <div key={day}>
              <div className="day"><span>{dayName(day)}</span><span style={{ direction: 'ltr' }}>{ex ? '−' + fmt(ex) : ''}</span></div>
              <div className="list">{items.map(t => 'kind' in t
                ? <HouseItem key={t.id} h={t} onClick={() => openSheet(<HouseEdit h={t} />)} />
                : <TxItem key={t.id} t={t} onClick={() => openSheet(<TxEdit t={t} />)} />)}</div>
            </div>
          );
        })}
      </div>
    </>
  );
}
