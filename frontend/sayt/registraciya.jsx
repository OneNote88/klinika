import { useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { useNavigate } from 'react-router-dom';
import { api } from '../obshchee/api';
import { Oshibka, Pole, Telefon } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';

export function Registraciya() {
  const { t } = useKlinika();
  const nav = useNavigate();
  const [form, setForm] = useState({ login: '', password: '', full_name: '', birth_date: '', sex: 'm', phone: '', email: '', address: '', consent: false });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  async function submit(e) {
    e.preventDefault();
    setErr('');
    const osh = proverka.registraciya(form);
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/registraciya', { method: 'POST', body: form });
      await api('/api/vhod', { method: 'POST', body: { login: form.login, password: form.password } });
      nav('/kabinet');
      window.location.href = '/kabinet';
    } catch (ex) { setErr(ex.message); }
  }
  return (
    <div className="ramka sekciya" style={{ maxWidth: 640 }}>
      <h1>{t('register')}</h1>
      <form className="panel" onSubmit={submit}>
        <Oshibka text={err} />
        <Pole label={t('fullName')}><input value={form.full_name} maxLength={120} onChange={set('full_name')} required /></Pole>
        <Pole label={t('birthDate')}><input type="date" value={form.birth_date} onChange={set('birth_date')} required /></Pole>
        <Pole label={t('sex')}>
          <select value={form.sex} onChange={set('sex')}><option value="m">{t('male')}</option><option value="f">{t('female')}</option></select>
        </Pole>
        <Pole label={t('phone')}><Telefon value={form.phone} onChange={(phone) => setForm({ ...form, phone })} /></Pole>
        <Pole label={t('mail')}><input value={form.email} maxLength={120} onChange={set('email')} /></Pole>
        <Pole label={t('address')}><input value={form.address} maxLength={300} onChange={set('address')} /></Pole>
        <Pole label={t('loginField')}><input value={form.login} maxLength={40} onChange={set('login')} required /></Pole>
        <Pole label={t('password')}><input type="password" value={form.password} maxLength={72} onChange={set('password')} required /></Pole>
        <label className="pole"><span><input type="checkbox" checked={form.consent} onChange={set('consent')} required /> {t('consent')}</span></label>
        <button className="knopka" data-save type="submit">{t('createAccount')}</button>
      </form>
    </div>
  );
}
