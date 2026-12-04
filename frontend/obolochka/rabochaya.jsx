import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useKlinika } from '../obshchee/kontekst';
import { blokiPolzovatelya } from '../obshchee/bloki';

const SNACHALA = [['/kabinet', 'cabinet']];
const POSLE = [['/nastroyki', 'settings'], ['/brendbuk', 'brand']];

export function Rabochaya() {
  const { user, gotovo, viyti, t, toast } = useKlinika();
  const nav = useNavigate();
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
    <div className="rabochiy">
      <aside className="bok">
        <div className="bok-znak">
          <strong>{t('cabinet')}</strong>
          <span>{t(`role_${user.role}`)}</span>
        </div>
        <div className="bok-imya">{user.full_name}</div>
        {SNACHALA.map(([to, key]) => <NavLink key={to} to={to}>{t(key)}</NavLink>)}
        {blokiPolzovatelya(user).map((blok) => (
          <NavLink key={blok.code} to={blok.path}>{blok.name}</NavLink>
        ))}
        {POSLE.map(([to, key]) => <NavLink key={to} to={to}>{t(key)}</NavLink>)}
        <button className="link" type="button" onClick={() => viyti().then(() => nav('/'))}>{t('logout')}</button>
      </aside>
        <main className="soderzhimoe">
          {toast && <p className="panel">{toast}</p>}
          <Outlet />
        </main>
    </div>
  );
}
