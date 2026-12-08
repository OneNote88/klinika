import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useKlinika } from '../obshchee/kontekst';

const PUNKTY = [
  ['/oklinike', 'about'],
  ['/otdeleniya', 'departments'],
  ['/vrachi', 'doctors'],
  ['/uslugiiceny', 'prices'],
  ['/kontakty', 'contacts'],
];

export function Publichnaya() {
  const { user, t } = useKlinika();
  const [menu, setMenu] = useState(false);
  return (
    <div className="obolochka">
      <div className="verhnyaya">
        <div className="ramka">
          <span>ул. Нагорная, д. 17, корп. 6</span>
          <a href="tel:+74950237038">+7 (495) 023-70-38</a>
        </div>
      </div>
      <header className="shapka">
        <div className="ramka">
          <Link to="/" className="logo" onClick={() => setMenu(false)}>Юсуповская больница</Link>
          <nav className={menu ? 'menyu otkryto' : 'menyu'}>
          {PUNKTY.map(([to, key]) => (
            <NavLink key={to} to={to} onClick={() => setMenu(false)}>{t(key)}</NavLink>
          ))}
            <button className="menyu-klavishi" type="button" onClick={() => { setMenu(false); window.dispatchEvent(new Event('klinika-klavishi')); }}>{t('keysButton')}</button>
          </nav>
          <div className="deystviya">
            <Link className="knopka knopka-mal" to="/zapisnapriem">{t('book')}</Link>
            {user ? <Link className="knopka-tihaya knopka-mal" to="/kabinet">{t('cabinet')}</Link> : <Link className="knopka-tihaya knopka-mal" to="/vhod">{t('signin')}</Link>}
            <button className="burger" type="button" onClick={() => setMenu((v) => !v)} aria-label={t('menu')}>{t('menu')}</button>
          </div>
        </div>
      </header>
      <main className="stranica">
        <Outlet />
      </main>
      <footer className="podval">
        <div className="ramka">
          <div>
            <strong>Юсуповская больница</strong>
            <p>{t('footerNote')}</p>
          </div>
          <div>
            <div>г. Москва, ул. Нагорная, д. 17, корп. 6</div>
            <div>м. Нагорная</div>
            <div><a href="tel:+74950237038">+7 (495) 023-70-38</a></div>
            <div><a href="mailto:vip@yusupovs.com">vip@yusupovs.com</a></div>
          </div>
          <div>
            <div><Link to="/brendbuk">{t('brand')}</Link></div>
            <div><a href="/api/openapi.json">Спецификация API</a></div>
          </div>
        </div>
      </footer>
    </div>
  );
}
