// تاب الزكاة وتاب التقارير
import { useState } from 'react';
import { useStore } from '../store';
import { Busy, Empty, Field, HBars, Kv, num } from '../components/ui';
import { monthTotals, snapshotItems, weekOf } from '../lib/calc';
import { addMonths, clean, curMonth, fmt, hijriText, islamicParts, longDate, money, monthAbbr, monthName, nextRamadan, shortDay, today } from '../lib/format';
import { SETTINGS_CELLS, SH, snapRow, ZAKAT_SHEET } from '../lib/sheets';
import { signOut } from '../lib/auth';

export function ZakatTab() {
  const { d, setD, w, toast, refreshZakat, openSheet } = useStore();
  const [gold, setGold] = useState(d.settings.gold24 ? String(d.settings.gold24) : '');
  const z = d.zakat, st = d.settings, now = new Date();
  const r = nextRamadan(now);
  return (
    <>
      <div className="card" style={{ textAlign: 'center' }}>
        <div className="muted">النهارده</div>
        <div style={{ fontSize: 20, fontWeight: 800 }}>{hijriText(now)}</div>
        <div className="muted" style={{ marginTop: 6 }}>{r === 'now' ? '🌙 إحنا في رمضان، وقت إخراج الزكاة' : r ? `🌙 رمضان الجاي تقريباً ${longDate(r.date)} (فاضل ${r.days} يوم)` : ''}</div>
      </div>
      {!st.gold24 ? <div className="card zk-result no"><div style={{ fontSize: 40 }}>⚖️</div><b>اكتب سعر جرام الدهب عيار 24 تحت</b><div className="muted">عشان نحسب النصاب ونعرف عليك زكاة ولا لأ</div></div>
        : z.amount > 0 ? <div className="card zk-result yes"><div>عليك زكاة</div><div className="big">{money(z.amount)}</div><div style={{ opacity: .85, fontSize: 13 }}>الوعاء {money(z.base)} فوق النصاب {money(z.nisab)}</div></div>
          : <div className="card zk-result no"><div style={{ fontSize: 15, fontWeight: 800 }}>أقل من النصاب</div><div className="muted">الوعاء {money(z.base)} · النصاب {money(z.nisab)}</div></div>}
      <div className="card">
        <h2>الأسعار <small>{st.updated ? 'الدهب من ' + st.updated : 'لسه متحدثتش'}</small></h2>
        <div className="grid2">
          <Field label="سعر الدولار" hint="تلقائي من Google Finance"><input className="in" value={st.usd ? fmt(st.usd) : ''} readOnly style={{ background: 'var(--bg)' }} /></Field>
          <Field label="جرام دهب عيار 24"><input className="in" inputMode="decimal" value={gold} onChange={e => setGold(e.target.value)} /></Field>
        </div>
        <Busy onClick={async () => {
          const g = num(gold); if (!g) throw new Error('اكتب سعر الدهب');
          await w('setRange', SETTINGS_CELLS.gold24, [[g]]); await w('setRange', SETTINGS_CELLS.updated, [[today()]]);
          setD(x => ({ ...x, settings: { ...x.settings, gold24: g, updated: today() } })); await refreshZakat(); toast('اتحسبت ✓');
        }}>احسب الزكاة</Busy>
      </div>
      <div className="card"><h2>تفاصيل الحساب</h2>
        <Kv k="كاش بالجنيه" v={money(z.egp)} />
        <Kv k="دولار" v={'$' + fmt(z.usd) + ' = ' + money(z.usdValue)} />
        <Kv k="دهب (مكافئ عيار 24)" v={fmt(z.goldGrams24) + ' جم = ' + money(z.goldValue)} />
        <Kv k="أرض وبيزنس وسلف ليك (الخاضع)" v={money(z.assets)} />
        <Kv k="ديون عليك" v={'−' + money(z.debts)} />
        <Kv total k="الوعاء الزكوي" v={money(z.base)} />
        <Kv k="النصاب (85 جم × سعر الجرام)" v={money(z.nisab)} />
      </div>
      <div className="card">
        <h2><span>سجل إخراج الزكاة</span><button className="link" onClick={() => openSheet(<ZakatLogSheet />)}>+ سجّل</button></h2>
        <div className="list">{z.log.length ? z.log.slice().reverse().map((l, i) => (
          <div className="item" key={i} style={{ cursor: 'default' }}><div className="dot in">✓</div>
            <div className="mid"><div className="t">زكاة {l.year} هـ</div><div className="s"><span>{l.date}</span>{l.notes && <span>{l.notes}</span>}</div></div>
            <div className="amt c-in">{fmt(l.amount)}</div></div>
        )) : <Empty>لسه مسجلتش إخراج زكاة</Empty>}</div>
      </div>
      <div className="note">الزكاة بتجب لو الوعاء فضل فوق النصاب (85 جرام دهب عيار 24) سنة هجرية كاملة، والنسبة ربع العشر (2.5%). الأرض اللي مش ناوي تبيعها كتجارة مالهاش زكاة، والبيزنس زكاته على حصتك من البضاعة والكاش والفلوس اللي ليك عند الناس، مش على المعدات والمكان. السلف اللي متوقع ترجعلك بتدخل في الوعاء، والديون اللي عليك بتتخصم. ولو في حالة مش واضحة اسأل حد متخصص.</div>
      <div className="muted" style={{ textAlign: 'center', marginTop: 14 }}>{st.lastBackup ? '🗂️ آخر نسخة احتياطية ' + st.lastBackup + ' (في فولدر Hesabaty Backups)' : ''}</div>
      <button className="link" style={{ display: 'block', margin: '10px auto 0', color: 'var(--mu)' }} onClick={() => { signOut(); try { localStorage.clear(); } catch { /* ignore */ } location.reload(); }}>تسجيل الخروج</button>
    </>
  );
}

function ZakatLogSheet() {
  const { d, closeSheet, toast, w, refreshZakat } = useStore();
  const h = islamicParts(new Date()), z = d.zakat;
  const [year, setYear] = useState(h ? String(h.y) : '');
  const [date, setDate] = useState(today());
  const [base, setBase] = useState(String(Math.round(z.base || 0)));
  const [amount, setAmount] = useState(String(Math.round(z.amount || 0)));
  const [notes, setNotes] = useState('');
  return (
    <>
      <h3>تسجيل إخراج الزكاة</h3>
      <div className="grid2">
        <Field label="السنة الهجرية"><input className="in" inputMode="numeric" value={year} onChange={e => setYear(e.target.value)} /></Field>
        <Field label="تاريخ الإخراج"><input className="in" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      </div>
      <Field label="الوعاء (ج.م)"><input className="in" inputMode="decimal" value={base} onChange={e => setBase(e.target.value)} /></Field>
      <Field label="المبلغ اللي طلعته (ج.م)"><input className="in amount" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
      <Field label="ملاحظات"><input className="in" value={notes} onChange={e => setNotes(e.target.value)} placeholder="مثلاً: اتوزعت على..." /></Field>
      <Busy className="btn in" onClick={async () => {
        const amt = num(amount); if (!amt) throw new Error('اكتب المبلغ');
        await w('appendRows', ZAKAT_SHEET, [["'" + year, date, num(base), amt, clean(notes)]]);
        await refreshZakat(); closeSheet(); toast('ربنا يتقبل ✓');
      }}>سجّل</Busy>
    </>
  );
}

export function RepTab() {
  const { d, setD, w, toast, openSheet, prices } = useStore();
  const [month, setMonth] = useState(curMonth());
  const m = monthTotals(d.tx, month), prev = monthTotals(d.tx, addMonths(month, -1));
  const [y, mo] = month.split('-').map(Number);
  const days = month === curMonth() ? new Date().getDate() : new Date(y, mo, 0).getDate();
  const chg = prev.exp ? Math.round((m.exp - prev.exp) / prev.exp * 100) : null;
  const months = Array.from({ length: 6 }, (_, i) => addMonths(month, i - 5));
  const data = months.map(k => ({ k, ...monthTotals(d.tx, k) })), mx = Math.max(...data.map(x => Math.max(x.inc, x.exp)), 1);
  const regular = m.exp - m.fixed;
  const exTx = d.tx.filter(t => t.type !== 'دخل' && t.date.startsWith(month));
  const byP: Record<string, number> = {}; for (const t of exTx) byP[t.person || 'بدون تحديد'] = (byP[t.person || 'بدون تحديد'] || 0) + t.amount;
  const byD: Record<string, [number, number]> = {}; for (const t of exTx) { byD[t.desc] ||= [0, 0]; byD[t.desc][0] += t.amount; byD[t.desc][1]++; }
  const hs = d.house.filter(h => h.date.startsWith(month));
  const hc = hs.filter(h => h.kind === 'مساهمة').reduce((s, h) => s + h.amount, 0), he = hs.filter(h => h.kind === 'مصروف');
  const heSum = he.reduce((s, h) => s + h.amount, 0);
  const byW: Record<string, number> = {}; for (const h of he) { const k = weekOf(d.weeks, h.date).start; byW[k] = (byW[k] || 0) + h.amount; }
  // السنين
  const years: Record<string, { item: string; value: number; notes: string }[]> = {};
  for (const s of d.snaps) (years[s.year] ||= []).push(s);
  const cy = String(new Date().getFullYear()), ready = prices.usd && prices.gold24;
  const rows = Object.keys(years).sort().map(yr => ({ y: yr, total: years[yr].reduce((s, x) => s + x.value, 0), items: years[yr], live: false }));
  if (!years[cy] && ready) { const items = snapshotItems(d, prices).map(([item, value, notes]) => ({ item, value, notes })); rows.push({ y: cy, total: items.reduce((s, x) => s + x.value, 0), items, live: true }); }
  const mxY = Math.max(...rows.map(r => r.total), 1);
  return (
    <>
      <div className="mnav"><button onClick={() => setMonth(addMonths(month, 1))}>‹</button><b>{monthName(month)}</b><button onClick={() => setMonth(addMonths(month, -1))}>›</button></div>
      <div className="grid2" style={{ marginBottom: 14 }}>
        <div className="stat"><span>الدخل</span><b className="c-in">{fmt(m.inc)}</b></div>
        <div className="stat"><span>المصروف</span><b className="c-ex">{fmt(m.exp)}</b><em>{chg === null ? '' : (chg > 0 ? '▲ ' : '▼ ') + Math.abs(chg) + '% عن الشهر اللي فات'}</em></div>
        <div className="stat"><span>الصافي</span><b className="c-p">{fmt(m.net)}</b><em>{m.inc ? 'وفّرت ' + Math.round(m.net / m.inc * 100) + '% من الدخل' : ''}</em></div>
        <div className="stat"><span>متوسط المصروف اليومي</span><b>{fmt(m.exp / days)}</b></div>
      </div>
      <div className="card"><h2>آخر 6 شهور</h2>
        <div className="bars">{data.map(x => (
          <div className="col" key={x.k}><div className="pair"><i style={{ height: x.inc / mx * 100 + '%', background: 'var(--in)' }} /><i style={{ height: x.exp / mx * 100 + '%', background: 'var(--ex)' }} /></div><div className="lbl">{monthAbbr(x.k)}</div></div>
        ))}</div>
        <div className="legend"><span><i style={{ background: 'var(--in)' }} />دخل</span><span><i style={{ background: 'var(--ex)' }} />مصروف</span></div>
      </div>
      <div className="card"><h2>الثوابت والمصروف العادي</h2>{m.exp ? <HBars color="#7C3AED" entries={[['ثوابت', m.fixed, Math.round(m.fixed / m.exp * 100) + '%'], ['مصروف عادي', regular, Math.round(regular / m.exp * 100) + '%']]} /> : <Empty>مفيش مصروف في الشهر ده</Empty>}</div>
      <div className="card"><h2>المصروف حسب الشخص</h2>{exTx.length ? <HBars entries={Object.entries(byP).sort((a, b) => b[1] - a[1])} /> : <Empty>مفيش بيانات</Empty>}</div>
      <div className="card"><h2>أكبر البنود</h2>{exTx.length ? <HBars color="var(--ex)" entries={Object.entries(byD).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8).map(([k, v]) => [k, v[0], v[1] > 1 ? '×' + v[1] : ''])} /> : <Empty>مفيش بيانات</Empty>}</div>
      <div className="card"><h2>مصاريف البيت في الشهر ده</h2>
        {hs.length ? <>
          <Kv k="المساهمات" v={fmt(hc)} vStyle={{ color: 'var(--in)' }} /><Kv k="المصاريف" v={fmt(heSum)} vStyle={{ color: 'var(--ex)' }} /><Kv total k="الفرق" v={fmt(hc - heSum)} />
          <div className="sub-h">حسب الأسبوع (الميزانية {fmt(d.settings.houseWeekly)})</div>
          <HBars color="#C2410C" entries={Object.keys(byW).sort().map(k => ['أسبوع ' + shortDay(k), byW[k], byW[k] > d.settings.houseWeekly ? '⚠️ فوق الميزانية' : ''])} />
        </> : <Empty>مفيش حركات للبيت في الشهر ده</Empty>}
      </div>
      <div className="card"><h2>ممتلكاتك على مدار السنين</h2>
        {rows.length ? rows.map((r, i) => {
          const pv = i ? rows[i - 1].total : 0, g = pv ? Math.round((r.total - pv) / pv * 100) : null;
          return (
            <div className="year-row" key={r.y} onClick={() => openSheet(<>
              <h3>ممتلكاتك {r.y}{r.live ? ' (النهارده)' : ''}</h3>
              {r.items.map((x, j) => <Kv key={j} k={<>{x.item}{x.notes && <div className="muted">{x.notes}</div>}</>} v={fmt(x.value)} />)}
              <Kv total k="الإجمالي" v={money(r.total)} />
            </>)}>
              <div className="y">{r.y}{r.live && <div className="muted" style={{ fontSize: 10 }}>النهارده</div>}</div>
              <div className="bar"><i style={{ width: Math.max(0, r.total / mxY * 100) + '%' }} /></div>
              <div className="v">{fmt(r.total)}{g !== null && <div className={'g ' + (g >= 0 ? 'c-in' : 'c-ex')}>{g >= 0 ? '▲' : '▼'} {Math.abs(g)}%</div>}</div>
            </div>
          );
        }) : <Empty>مفيش لقطات لسه</Empty>}
        <Busy className="btn ghost" style={{ marginTop: 12 }} onClick={async () => {
          if (!ready) throw new Error('اكتب سعر الدهب الأول من تاب المدخرات');
          const items = snapshotItems(d, prices).map(([item, value, notes]) => ({ year: cy, item, value, notes: (notes ? notes + ' · ' : '') + 'لقطة ' + today() }));
          await w('replaceWhere', SH.snaps, 1, cy, items.map(snapRow));
          setD(x => ({ ...x, snaps: x.snaps.filter(s => s.year !== cy).concat(items) })); toast('اتسجلت لقطة ' + cy + ' ✓');
        }}>{years[cy] ? `حدّث لقطة ${cy} بأرقام النهارده` : `سجّل لقطة ${cy} بأرقام النهارده`}</Busy>
      </div>
    </>
  );
}
