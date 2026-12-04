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
  async function submit(e) {
    e.preventDefault();
    setErr('');
    const osh = proverka.vhod(login, password);
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/vhod', { method: 'POST', body: { login, password } });
      await obnovit();
      nav('/kabinet');
    } catch (ex) { setErr(ex.message); }
  }
  return (
    <div className="ramka sekciya" style={{ maxWidth: 520 }}>
      <h1>{t('login')}</h1>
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
