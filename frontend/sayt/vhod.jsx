import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../obshchee/api';
import { useKlinika } from '../obshchee/kontekst';
import { Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';

export function Vhod() {
  const nav = useNavigate();
  const { obnovit, t } = useKlinika();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [blok, setBlok] = useState('');
  async function submit(e) {
    e.preventDefault();
    setErr('');
    const osh = proverka.vhod(login, password);
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/vhod', { method: 'POST', body: { login, password } });
      await obnovit();
      nav('/kabinet');
    } catch (ex) {
      if (ex.kod === 'BLOK') setBlok(ex.message);
      else setErr(ex.message);
    }
  }
  return (
    <div className="ramka sekciya" style={{ maxWidth: 520 }}>
      <h1>{t('login')}</h1>
      {blok && (
        <div className="modal-fon" onClick={() => setBlok('')}>
          <div className="modal panel" onClick={(e) => e.stopPropagation()}>
            <h2>Учётная запись заблокирована</h2>
            <p>{blok}</p>
            <button className="knopka" type="button" onClick={() => setBlok('')}>Закрыть</button>
          </div>
        </div>
      )}
      <form className="panel" onSubmit={submit}>
        <Oshibka text={err} />
        <Pole label={t('loginField')}><input value={login} maxLength={40} onChange={(e) => setLogin(e.target.value)} autoComplete="username" required /></Pole>
        <Pole label={t('password')}><input type="password" maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></Pole>
        <button className="knopka" data-save type="submit">{t('signin')}</button>
        <p className="tihiy">{t('noAccount')} <Link to="/registraciya">{t('register')}</Link></p>
        <p className="tihiy">{t('loginHint')}</p>
      </form>
    </div>
  );
}
