// تاب المدخرات: حاسبة صافي الثروة، الدهب، الأماكن، الأصول، الديون والسلف، الجمعيات، السجل
import { useStore } from '../store';
import { Busy, Empty, Kv } from '../components/ui';
import { debtRemaining, goldGroups, jamiyaStatus, netWorth } from '../lib/calc';
import { curMonth, fmt, money, monthName, toNum, today } from '../lib/format';
import { SETTINGS_CELLS } from '../lib/sheets';
import type { Debt } from '../lib/types';
import { AssetEdit, DebtEdit, DebtView, JamiyaEdit, JamiyaView, SavingEdit } from '../sheets/WealthSheets';

const goldTxt = (g: Record<string, number>) => Object.keys(g).sort((a, b) => Number(b) - Number(a)).filter(k => Math.abs(g[k]) > 1e-4).map(k => `${fmt(g[k])} جم عيار ${k}`).join(' · ') || '0 جم';
const unit = (k: string) => (k === 'جنيه' ? 'ج.م' : k === 'دولار' ? '$' : 'جم');

export function SavTab({ goAddSaving }: { goAddSaving: () => void }) {
  const { d, setD, w, openSheet, toast, calc, setCalc, prices, refreshZakat } = useStore();
  const t = netWorth(d, prices);
  const gs = goldGroups(d.savings);
  const gp = prices.gold24 || 0;
  let tc = 0, tcVal = 0;
  for (const g of gs) if (!g.sell && g.cost) { tc += g.cost; tcVal += g.g24 * gp; }

  const byPlace: Record<string, Record<string, number>> = {};
  for (const s of d.savings) { const p = s.place || 'بدون مكان', k = s.type === 'دهب' ? 'دهب ' + (s.karat || 21) : s.type; (byPlace[p] ||= {})[k] = (byPlace[p][k] || 0) + s.qty; }
  const places = Object.keys(byPlace).filter(p => Object.values(byPlace[p]).some(v => Math.abs(v) > 1e-4));
  const list = d.savings.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const debtCard = (x: Debt) => {
    const r = debtRemaining(x, d.payments), u = x.currency === 'دولار' ? '$' : '';
    return (
      <div className="asset" key={x.id} onClick={() => openSheet(<DebtView debt={x} />)}>
        <div className="h"><span>{x.dir === 'ليا' ? '🤝' : '💳'} {x.name}</span><span style={{ direction: 'ltr' }} className={r > 0 ? '' : 'c-in'}>{r > 0 ? u + fmt(r) : 'خلص ✓'}</span></div>
        <div className="muted">{r !== x.amount && r > 0 ? `من ${u}${fmt(x.amount)} · ` : ''}{x.date}{x.notes ? ' · ' + x.notes : ''}</div>
      </div>
    );
  };
  const mine = d.debts.filter(x => x.dir === 'ليا'), owe = d.debts.filter(x => x.dir === 'عليا');
  const cm = curMonth();
  return (
    <>
      <div className="card total-card">
        <div className="muted">صافي اللي بتملكه</div>
        <div className="big">{money(t.total)}</div>
        <div className="muted">{!prices.gold24 ? 'اكتب سعر الدهب تحت عشان الإجمالي يبقى كامل' : calc ? 'بالأسعار اللي كتبتها (لسه متحفظتش)' : d.settings.updated ? 'سعر الدهب من ' + d.settings.updated + ' · الدولار تلقائي' : ''}</div>
        <div className="calc-in">
          <div><label>سعر الدولار (تلقائي)</label><input className="in" inputMode="decimal" value={calc ? calc.usd || '' : prices.usd ? String(Math.round(prices.usd * 100) / 100) : ''} placeholder="0"
            onChange={e => setCalc({ usd: toNum(e.target.value), gold24: prices.gold24 })} /></div>
          <div><label>جرام دهب عيار 24</label><input className="in" inputMode="decimal" value={calc ? calc.gold24 || '' : prices.gold24 || ''} placeholder="0"
            onChange={e => setCalc({ usd: prices.usd, gold24: toNum(e.target.value) })} /></div>
        </div>
        {prices.gold24 > 0 && <div className="muted" style={{ marginTop: 6, fontSize: 12 }}>جرام عيار 21 = {money(prices.gold24 * 21 / 24)} · عيار 18 = {money(prices.gold24 * 18 / 24)}</div>}
        <div className="calc-break">
          <Kv k="💵 كاش جنيه" v={money(t.egp)} />
          <Kv k="💲 دولار" v={`$${fmt(t.usd)}${prices.usd ? ' = ' + money(t.usdVal) : ''}`} />
          <Kv k="🥇 دهب" v={`${goldTxt(t.gold)}${gp ? ' = ' + money(t.goldVal) : ''}`} />
          <Kv k="🏞️ أرض" v={money(t.land)} />
          <Kv k="💼 بيزنس" v={money(t.biz)} />
          <Kv k="🤝 سلف ليك" v={money(t.loans)} />
          {t.debts > 0 && <Kv k="💳 ديون عليك" v={'−' + money(t.debts)} />}
        </div>
        {calc && <div className="row" style={{ marginTop: 12 }}>
          {calc.gold24 !== d.settings.gold24 && <Busy className="btn ghost" onClick={async () => {
            await w('setRange', SETTINGS_CELLS.gold24, [[calc.gold24]]); await w('setRange', SETTINGS_CELLS.updated, [[today()]]);
            setD(x => ({ ...x, settings: { ...x.settings, gold24: calc.gold24, updated: today() } })); setCalc(null); toast('اتحفظ سعر الدهب ✓'); refreshZakat();
          }}>احفظ سعر الدهب</Busy>}
          <button className="btn ghost" onClick={() => setCalc(null)}>رجّع الأسعار</button>
        </div>}
      </div>
      <div className="grid2" style={{ marginBottom: 14 }}>
        <button className="btn" onClick={goAddSaving}>+ حركة مدخرات</button>
        <button className="btn ghost" onClick={() => openSheet(<AssetEdit />)}>+ أرض / بيزنس</button>
        <button className="btn ghost" onClick={() => openSheet(<DebtEdit dir="ليا" />)}>+ سلفة / دين</button>
        <button className="btn ghost" onClick={() => openSheet(<JamiyaEdit />)}>+ جمعية</button>
      </div>

      <div className="card"><h2>مشتريات الدهب</h2>
        {!gs.length ? <Empty>لسه مفيش دهب</Empty> : gs.map(g => {
          const val = g.g24 * gp, diff = val - g.cost;
          return (
            <div className="purchase" key={g.rows[0].id} onClick={() => openSheet(<SavingEdit s={g.rows[0]} />)}>
              <div className="h"><span>{g.sell ? '↩️ بيع' : '🥇 شراء'} {g.date}</span><span className="muted">{fmt(Math.abs(g.g24))} جم مكافئ 24</span></div>
              <div className="pcs">{g.rows.map(r => `${r.desc || 'قطعة'} ${fmt(Math.abs(r.qty))} جم (${r.karat})`).join(' · ')}{g.rows[0].place ? ' · 📍 ' + g.rows[0].place : ''}</div>
              {!g.sell && <>
                <div className="nums">
                  <div><span>اشتريته بـ</span><b>{g.cost ? fmt(g.cost) : '—'}</b></div>
                  <div><span>قيمته النهارده</span><b>{gp ? fmt(val) : '—'}</b></div>
                  <div><span>{diff >= 0 ? 'مكسب' : 'خسارة'}</span><b className={diff >= 0 ? 'c-in' : 'c-ex'}>{gp && g.cost ? (diff >= 0 ? '+' : '−') + fmt(Math.abs(diff)) : '—'}</b></div>
                </div>
                {g.cost > 0 && g.g24 > 0 && <div className="muted" style={{ marginTop: 6 }}>جرام 24 كان بـ {fmt(g.cost / g.g24)}</div>}
              </>}
            </div>
          );
        })}
        {gp > 0 && tc > 0 && <Kv total k={'الإجمالي: اشتريت بـ ' + fmt(tc)} v={(tcVal - tc >= 0 ? '+' : '−') + fmt(Math.abs(tcVal - tc))} vStyle={{ color: tcVal >= tc ? 'var(--in)' : 'var(--ex)' }} />}
      </div>

      <div className="card"><h2>حسب المكان</h2>
        {places.length ? places.map(p => <Kv key={p} k={p} vStyle={{ direction: 'rtl', textAlign: 'left' }}
          v={Object.entries(byPlace[p]).filter(([, v]) => Math.abs(v) > 1e-4).map(([k, v]) => `${fmt(v)} ${unit(k.split(' ')[0])}${k.startsWith('دهب') ? ' (' + k.split(' ')[1] + ')' : ''}`).join(' · ')} />) : <Empty>لسه مفيش مدخرات</Empty>}
      </div>

      <div className="card"><h2>الأرض والبيزنس</h2>
        {d.assets.length ? d.assets.map(a => (
          <div className="asset" key={a.id} onClick={() => openSheet(<AssetEdit a={a} />)}>
            <div className="h"><span>{a.type === 'أرض' ? '🏞️' : '💼'} {a.name}</span><span style={{ direction: 'ltr' }}>{a.currency === 'دولار' ? '$' : ''}{fmt(a.value)}</span></div>
            <div className="muted">{a.share !== '' && a.share ? 'نسبتي ' + fmt(a.share) + '% · ' : ''}{a.notes ? a.notes + ' · ' : ''}{a.place ? a.place + ' · ' : ''}خاضع للزكاة: {fmt(a.zakatValue)}{a.image ? ' · 📷' : ''}</div>
          </div>
        )) : <Empty>ضيف الأرض والبيزنس من الزرار اللي فوق</Empty>}
      </div>

      <div className="card"><h2><span>سلف ليك عند الناس</span><small>{t.loans ? money(t.loans) : ''}</small></h2>{mine.length ? mine.map(debtCard) : <Empty>مفيش سلف</Empty>}</div>
      <div className="card"><h2><span>ديون عليك</span><small>{t.debts ? money(t.debts) : ''}</small></h2>{owe.length ? owe.map(debtCard) : <Empty>مفيش ديون 👌</Empty>}</div>

      <div className="card"><h2>الجمعيات</h2>
        {d.jamiyas.length ? d.jamiyas.map(j => {
          const s = jamiyaStatus(j, d.tx, cm);
          const label = s.state === 'due' ? '🎉 جه دورك! دوس لما تقبض' : s.state === 'received' ? '✓ قبضت · فاضل ' + s.remainingMonths + ' قسط' : s.state === 'finished' ? '✓ خلصت' : `دورك ${monthName(s.turnMonth)} (بعد ${s.monthsToTurn} شهر)`;
          return (
            <div className="asset" key={j.id} onClick={() => openSheet(<JamiyaView j={j} />)}>
              <div className="h"><span>🔄 {j.name}</span><span style={{ direction: 'ltr' }}>{fmt(s.payout)}</span></div>
              <div className="muted">{label} · دفعت {s.paidCount}/{j.months}</div>
              <div className="progress" style={{ margin: '8px 0 0' }}><i style={{ width: (s.paidCount / j.months * 100) + '%' }} /></div>
            </div>
          );
        }) : <Empty>مفيش جمعيات</Empty>}
      </div>

      <div className="card"><h2>سجل المدخرات</h2>
        <div className="list">{list.length ? list.map(s => (
          <div className="item" key={s.id} onClick={() => openSheet(<SavingEdit s={s} />)}>
            <div className={'dot ' + ({ 'جنيه': 'egp', 'دولار': 'usd', 'دهب': 'gold' }[s.type])}>{{ 'جنيه': 'ج', 'دولار': '$', 'دهب': 'ذ' }[s.type]}</div>
            <div className="mid"><div className="t">{s.desc || s.type}{s.karat ? ' · عيار ' + s.karat : ''}</div><div className="s"><span>{s.date}</span>{s.place && <span className="tag p">{s.place}</span>}{s.image && <span>📷</span>}</div></div>
            <div className={'amt ' + (s.qty < 0 ? 'c-ex' : 'c-in')}>{s.qty < 0 ? '−' : '+'}{fmt(Math.abs(s.qty))} {unit(s.type)}</div>
          </div>
        )) : <Empty>لسه مفيش حركات</Empty>}</div>
      </div>
    </>
  );
}
