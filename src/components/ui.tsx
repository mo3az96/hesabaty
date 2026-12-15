// مكونات صغيرة بيستخدمها كل الأبلكيشن
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useStore } from '../store';
import { API } from '../lib/api';
import { clean, fmt, norm, toNum } from '../lib/format';
import { rank, type Suggestion } from '../lib/calc';
import { SH } from '../lib/sheets';
import type { HouseEntry, Tx } from '../lib/types';

/* ---------- Segmented ---------- */
export function Seg<T extends string>({ options, value, onChange, className = '' }: { options: { v: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={'seg ' + className}>
      {options.map(o => <button key={o.v} type="button" data-v={o.v} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>{o.label}</button>)}
    </div>
  );
}

/* ---------- زرار بيعمل spinner وبيعرض الأخطاء ---------- */
export function Busy({ onClick, className = 'btn', children, style }: { onClick: () => Promise<unknown> | unknown; className?: string; children: ReactNode; style?: React.CSSProperties }) {
  const { toast } = useStore();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className={className} style={style} disabled={busy} onClick={async () => {
      setBusy(true);
      try { await onClick(); } catch (e) { toast((e as Error).message || 'حصلت مشكلة، جرّب تاني', true); } finally { setBusy(false); }
    }}>{busy ? <span className="spin" style={{ width: 20, height: 20, borderWidth: 3 }} /> : children}</button>
  );
}
/** زرار حذف محتاج ضغطتين */
export function Confirm({ onConfirm, label = 'حذف', sure = 'متأكد؟ دوس تاني', className = 'btn danger' }: { onConfirm: () => Promise<unknown>; label?: string; sure?: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  return armed ? <Busy className={className} onClick={onConfirm}>{sure}</Busy> : <button type="button" className={className} onClick={() => setArmed(true)}>{label}</button>;
}

/* ---------- Autocomplete ---------- */
export function AutoInput({ value, onChange, source, onPick, placeholder, id, className = 'in' }: {
  value: string; onChange: (v: string) => void; source: (q: string) => Suggestion[]; onPick?: (s: Suggestion) => void; placeholder?: string; id?: string; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const items = open ? source(value) : [];
  const show = items.length > 0 && !(items.length === 1 && norm(items[0].label) === norm(value));
  return (
    <>
      <input id={id} className={className} value={value} placeholder={placeholder} autoComplete="off"
        onChange={e => { onChange(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 180)} />
      <div className={'ac' + (show ? ' on' : '')} onMouseDown={e => e.preventDefault()}>
        {show && items.map(it => (
          <div key={it.label} onClick={() => { onChange(it.label); setOpen(false); onPick && onPick(it); }}>
            <span>{it.label}</span><small>{it.amount ? fmt(it.amount) : ''}</small>
          </div>
        ))}
      </div>
    </>
  );
}
export const rankSource = (all: Suggestion[]) => (q: string) => rank(all, q);

/* ---------- لصالح مين ---------- */
export function PeopleChips({ value, onChange, allowAdd = true, extra = [] }: { value: string; onChange: (v: string) => void; allowAdd?: boolean; extra?: string[] }) {
  const { d, openSheet } = useStore();
  const names = [...new Set([...extra, ...d.people])];
  return (
    <div className="chips">
      {names.map(p => <button key={p} type="button" className={'chip' + (p === value ? ' on' : '')} onClick={() => onChange(p === value ? '' : p)}>{p}</button>)}
      {allowAdd && <button type="button" className="chip add" onClick={() => openSheet(<NewPerson onAdded={onChange} />)}>+ اسم جديد</button>}
    </div>
  );
}
export function useAddPerson() {
  const { d, setD, w } = useStore();
  return async (name: string) => {
    if (!name || d.people.some(p => p.toLowerCase() === name.toLowerCase())) return;
    await w('appendRows', SH.people, [[clean(name)]]);
    setD(x => ({ ...x, people: [...x.people, name] }));
  };
}
function NewPerson({ onAdded }: { onAdded: (n: string) => void }) {
  const { closeSheet, toast } = useStore();
  const add = useAddPerson();
  const [name, setName] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { setTimeout(() => ref.current?.focus(), 250); }, []);
  return (
    <>
      <h3>اسم جديد</h3>
      <div className="f"><input ref={ref} className="in" value={name} onChange={e => setName(e.target.value)} placeholder="اكتب الاسم" /></div>
      <Busy onClick={async () => { const n = name.trim(); if (!n) throw new Error('اكتب الاسم'); await add(n); closeSheet(); onAdded(n); toast('اتضاف ' + n); }}>إضافة</Busy>
    </>
  );
}

/* ---------- أرقام ---------- */
export function AmountInput({ value, onChange, placeholder = '0', id }: { value: string; onChange: (v: string) => void; placeholder?: string; id?: string }) {
  return <input id={id} className="in amount" inputMode="decimal" value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />;
}
export const num = toNum;

/* ---------- صور ---------- */
export interface Img { data: string; mime: string; preview: string }
export function compressImage(file: File, max = 1400, q = 0.8): Promise<Img> {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const d = c.toDataURL('image/jpeg', q); res({ data: d.split(',')[1], mime: 'image/jpeg', preview: d });
    };
    img.onerror = () => rej(new Error('مش قادر أقرا الصورة'));
    img.src = url;
  });
}
export function PhotoPick({ label, value, onChange }: { label: string; value: Img | null; onChange: (i: Img | null) => void }) {
  const { toast } = useStore();
  const id = useRef('ph' + Math.random().toString(36).slice(2)).current;
  return (
    <div className="photo-pick">
      <label htmlFor={id}>📷 {label}</label>
      <input type="file" id={id} accept="image/*" onChange={async e => {
        const f = e.target.files?.[0]; if (!f) return;
        try { onChange(await compressImage(f)); } catch (err) { toast((err as Error).message, true); }
      }} />
      {value && <img src={value.preview} alt="" style={{ display: 'block' }} />}
    </div>
  );
}
const imgCache: Record<string, string> = {};
export function DriveImage({ link }: { link: string }) {
  const [src, setSrc] = useState(imgCache[link] || '');
  const [err, setErr] = useState(false);
  useEffect(() => {
    if (!link || imgCache[link]) return;
    API.getImage(link).then(u => { imgCache[link] = u; setSrc(u); }).catch(() => setErr(true));
  }, [link]);
  if (!link) return null;
  if (err) return <a className="link" href={link} target="_blank" rel="noreferrer">افتح الصورة في Drive</a>;
  return src ? <img className="full" src={src} alt="" /> : <div className="spin" style={{ margin: '20px auto' }} />;
}

/* ---------- عناصر القوايم ---------- */
export function TxItem({ t, showDate, onClick }: { t: Tx; showDate?: boolean; onClick?: () => void }) {
  const cls = t.type === 'دخل' ? 'in' : t.cat === 'ثابت' ? 'fx' : 'ex';
  return (
    <div className="item" data-id={t.id} onClick={onClick}>
      <div className={'dot ' + cls}>{(t.desc || '؟').charAt(0)}</div>
      <div className="mid"><div className="t">{t.desc}</div>
        <div className="s">{showDate && <span>{t.date}</span>}{t.person && <span className="tag p">{t.person}</span>}{t.cat === 'ثابت' && <span className="tag">ثابت</span>}{t.notes && <span>{t.notes}</span>}</div></div>
      <div className={'amt ' + (t.type === 'دخل' ? 'c-in' : 'c-ex')}>{t.type === 'دخل' ? '+' : '−'}{fmt(t.amount)}</div>
    </div>
  );
}
export function HouseItem({ h, showDate, onClick }: { h: HouseEntry; showDate?: boolean; onClick?: () => void }) {
  const c = h.kind === 'مساهمة';
  return (
    <div className="item" data-hid={h.id} onClick={onClick}>
      <div className={'dot ' + (c ? 'in' : 'home')}>{c ? '+' : (h.desc || '؟').charAt(0)}</div>
      <div className="mid"><div className="t">{h.desc}</div>
        <div className="s">{showDate && <span>{h.date}</span>}<span className="tag">🏠 البيت</span>{h.who && <span className="tag p">{h.who}</span>}{h.notes && <span>{h.notes}</span>}</div></div>
      <div className={'amt ' + (c ? 'c-in' : 'c-ex')}>{c ? '+' : '−'}{fmt(h.amount)}</div>
    </div>
  );
}
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
export const Kv = ({ k, v, total, vStyle }: { k: ReactNode; v: ReactNode; total?: boolean; vStyle?: React.CSSProperties }) => <div className={'kv' + (total ? ' total' : '')}><span>{k}</span><b style={vStyle}>{v}</b></div>;
export function SumRow({ inc, exp, l1 = 'دخل', l2 = 'مصروف' }: { inc: number; exp: number; l1?: string; l2?: string }) {
  return <div className="sum"><div><span>{l1}</span><b className="c-in">{fmt(inc)}</b></div><div><span>{l2}</span><b className="c-ex">{fmt(exp)}</b></div><div><span>الصافي</span><b className="c-p">{fmt(inc - exp)}</b></div></div>;
}
export function HBars({ entries, color = 'var(--p)' }: { entries: [string, number, string?][]; color?: string }) {
  const max = Math.max(...entries.map(e => e[1]), 1);
  return <>{entries.map(([k, v, sub]) => (
    <div className="hbar" key={k}><div className="top"><span>{k}{sub && <> <span className="muted">{sub}</span></>}</span><b>{fmt(v)}</b></div>
      <div className="track"><i style={{ width: (v / max * 100) + '%', background: color }} /></div></div>
  ))}</>;
}
export function Field({ label, opt, children, hint }: { label: ReactNode; opt?: boolean; children: ReactNode; hint?: ReactNode }) {
  return <div className="f"><label>{label}{opt && <span className="opt"> (اختياري)</span>}</label>{children}{hint && <div className="muted" style={{ marginTop: 4 }}>{hint}</div>}</div>;
}
