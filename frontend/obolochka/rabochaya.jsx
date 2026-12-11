import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useKlinika } from '../obshchee/kontekst';
import { blokiPolzovatelya } from '../obshchee/bloki';

const SNACHALA = [['/kabinet', 'cabinet']];
const POSLE = [['/nastroyki', 'settings'], ['/brendbuk', 'brand']];

export function Rabochaya() {
  const { user, gotovo, viyti, t, toast } = useKlinika();
  const nav = useNavigate();
  const gde = useLocation();
  const [menu, setMenu] = useState(false);
  useEffect(() => { setMenu(false); }, [gde.pathname]);
  if (!gotovo) return <p className="ramka">{t('loading')}</p>;
  if (!user) {
    return (
      <div className="ramka sekciya">
        <div className="panel">
          <h1>{t('needLogin')}</h1>
          <button className="knopka" type="button" onClick={() => nav('/vhod')}>{t('signin')}</button>
        </div>
      </div>
    );
  }
  return (
    <div className={menu ? 'rabochiy menu-otkryto' : 'rabochiy'}>
      <aside className="bok">
        <div className="bok-verh">
          <div className="bok-znak">
            <strong>{t('cabinet')}</strong>
            <span>{t(`role_${user.role}`)}</span>
          </div>
          <button className="burger bok-burger" type="button" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            {menu ? t('close') : t('menu')}
          </button>
        </div>
        <nav className="bok-punkty">
          <div className="bok-imya">{user.full_name}</div>
          {SNACHALA.map(([to, key]) => <NavLink key={to} to={to}>{t(key)}</NavLink>)}
          {blokiPolzovatelya(user).map((blok) => (
            <NavLink key={blok.code} to={blok.path}>{t(blok.nameKey)}</NavLink>
          ))}
          {POSLE.map(([to, key]) => <NavLink key={to} to={to}>{t(key)}</NavLink>)}
          <button className="link menyu-klavishi" type="button" onClick={() => { setMenu(false); window.dispatchEvent(new Event('klinika-klavishi')); }}>{t('keysButton')}</button>
          <button className="link" type="button" onClick={() => viyti().then(() => nav('/'))}>{t('logout')}</button>
        </nav>
      </aside>
        <main className="soderzhimoe">
          {toast && <p className="panel">{toast}</p>}
          <Outlet />
        </main>
    </div>
  );
}
