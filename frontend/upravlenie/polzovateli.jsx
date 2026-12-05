import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { api } from '../obshchee/api';
import { Oshibka, Pole, Telefon } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';

export function Polzovateli() {
  const { t } = useKlinika();
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ login: '', password: 'Klinika2026', full_name: '', role: 'registrar', phone: '' });
  function zagruzit() { api('/api/polzovateli').then(setRows).catch((e) => setErr(e.message)); }
  useEffect(() => { zagruzit(); }, []);
  async function sozdat(e) {
    e.preventDefault();
    const osh = proverka.polzovatel(form);
    if (osh) { setErr(osh); return; }
    try { setErr(''); await api('/api/polzovateli', { method: 'POST', body: form }); zagruzit(); }
    catch (ex) { setErr(ex.message); }
  }
  async function status(id, status) {
    try { await api(`/api/polzovateli/${id}`, { method: 'PATCH', body: { status } }); zagruzit(); }
    catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <h1>{t('users')}</h1>
      <Oshibka text={err} />
      <table className="tablitsa">
        <thead><tr><th>Логин</th><th>Имя</th><th>Роль</th><th>Статус</th><th></th></tr></thead>
        <tbody>
          {rows.map((u) => (
            <tr key={u.id}>
              <td data-label="Логин">{u.login}</td><td data-label="Имя">{u.full_name}</td><td data-label="Роль">{u.role_name}</td><td data-label="Статус">{u.status}</td>
              <td className="yacheyka-knopka">{u.role === 'patient'
                ? <span className="tihiy">Не изменяется</span>
                : (u.status === 'active'
                  ? <button className="knopka-mal knopka-tihaya" type="button" onClick={() => status(u.id, 'blocked')}>Блокировать</button>
                  : <button className="knopka-mal knopka" type="button" onClick={() => status(u.id, 'active')}>Включить</button>)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form className="panel" onSubmit={sozdat}>
        <h2>Новая учётная запись</h2>
        <Pole label="Логин"><input value={form.login} maxLength={40} onChange={(e) => setForm({ ...form, login: e.target.value })} required /></Pole>
        <Pole label="Пароль"><input value={form.password} maxLength={72} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></Pole>
        <Pole label="ФИО"><input value={form.full_name} maxLength={120} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></Pole>
        <Pole label="Телефон"><Telefon value={form.phone} onChange={(phone) => setForm({ ...form, phone })} /></Pole>
        <Pole label="Роль">
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="registrar">Регистратор</option>
            <option value="admin">Администратор</option>
          </select>
        </Pole>
        <button className="knopka" data-save type="submit">Создать</button>
      </form>
    </div>
  );
}
