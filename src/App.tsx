import { useEffect, useState } from 'react';
import { useStore } from './store';
import { setLoginUI } from './lib/auth';
import { APP_VERSION, TITLES, type Tab } from './constants';
import { dayName, today } from './lib/format';
import { AddTab } from './tabs/AddTab';
import { DbTab, SearchTab } from './tabs/ListTabs';
import { SavTab } from './tabs/SavTab';
import { RepTab, ZakatTab } from './tabs/ZakatRepTabs';
import { NavIcon } from './components/icons';

const SUBS: Record<Tab, string> = { add: '', search: 'دوّر في كل حاجة', db: 'كل اللي اتسجّل', sav: 'فلوسك فين', zakat: 'ربع العشر', rep: 'صورة شاملة' };

export default function App() {
  const { ready, bootMsg, toastState, sheet, closeSheet, reload, queueN, online } = useStore();
  const [tab, setTab] = useState<Tab>('add');
  const [mode, setMode] = useState<'tx' | 'sav' | 'house'>('tx');
  const [login, setLogin] = useState<{ onClick: () => void } | null>(null);
  const [loginErr, setLoginErr] = useState('');
  useEffect(() => setLoginUI({ show: onClick => { setLoginErr(''); setLogin({ onClick }); }, hide: () => setLogin(null), error: setLoginErr }), []);
  const go = (t: Tab) => { setTab(t); window.scrollTo(0, 0); };
  return (
    <>
      <div className={'loader' + (ready ? ' off' : '')}>
        <div style={{ textAlign: 'center' }}><div className="spin" style={{ margin: '0 auto 12px' }} /><div className="muted" style={{ maxWidth: 320, margin: '0 auto', lineHeight: 1.8 }}>{bootMsg}</div></div>
      </div>
      <div className="app">
        <header className="top">
          <div>
            <h1>{TITLES[tab]}</h1>
            <div className="sub">{tab === 'add' ? dayName(today()) : SUBS[tab]}{!online && ' · 📴 من غير نت'}{queueN > 0 && ` · ⏳ ${queueN} مستنية رفع`}</div>
          </div>
          <button className="iconbtn" title="تحديث" aria-label="تحديث" onClick={() => reload(true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" /></svg>
          </button>
        </header>
        <section className="tab on" key={tab}>
          {tab === 'add' && <AddTab mode={mode} setMode={setMode} />}
          {tab === 'search' && <SearchTab />}
          {tab === 'db' && <DbTab />}
          {tab === 'sav' && <SavTab goAddSaving={() => { setMode('sav'); go('add'); }} />}
          {tab === 'zakat' && <ZakatTab />}
          {tab === 'rep' && <RepTab />}
        </section>
        <div className="muted" style={{ textAlign: 'center', fontSize: 11, marginTop: 8 }}>v{APP_VERSION}</div>
      </div>
      <nav className="bottom"><div className="wrap">
        {(Object.keys(TITLES) as Tab[]).map(t => (
          <button key={t} data-tab={t} className={t === tab ? 'on' : ''} onClick={() => go(t)}><span className="ic"><NavIcon tab={t} /></span>{TITLES[t]}</button>
        ))}
      </div></nav>
      <div className={'ov' + (sheet ? ' on' : '')} onClick={closeSheet} />
      <div className={'sheet' + (sheet ? ' on' : '')}><div className="grab" /><div>{sheet}</div></div>
      <div className={'toast' + (toastState ? ' on' : '') + (toastState?.err ? ' err' : '')} key={toastState?.id}>{toastState?.msg}</div>
      {login && <div className="login">
        <div className="box">
          <div className="logo">₤</div>
          <h2>حساباتي</h2>
          <p>سجّل دخول بحساب Google اللي فيه شيت الحسابات</p>
          <button className="gbtn" id="loginBtn" type="button" onClick={login.onClick}><GoogleG />دخول بحساب Google</button>
          <div className="err">{loginErr}</div>
        </div>
      </div>}
    </>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" /></svg>
  );
}
