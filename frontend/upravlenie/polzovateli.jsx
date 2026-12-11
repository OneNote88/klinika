import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { api } from '../obshchee/api';
import { Oshibka, Pole, Telefon } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';

const PUSTO = { login: '', password: 'Klinika2026', full_name: '', role: 'registrar', phone: '', department_id: '' };

export function Polzovateli() {
  const { t } = useKlinika();
  const [rows, setRows] = useState([]);
  const [itogo, setItogo] = useState({ rabochie: 0, zablokirovannye: 0, vsego: 0, v_seti: 0 });
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [filtr, setFiltr] = useState('all');
  const [reason, setReason] = useState('');
  const [otdely, setOtdely] = useState([]);
  const [form, setForm] = useState(PUSTO);
  function zagruzit(text = q) {
    api(`/api/polzovateli?q=${encodeURIComponent(text)}`).then((d) => {
      setRows(d.rows || []);
      setItogo(d.itogo || { rabochie: 0, zablokirovannye: 0, vsego: 0, v_seti: 0 });
    }).catch((e) => setErr(e.message));
  }
  useEffect(() => {
    zagruzit('');
    const timer = setInterval(() => zagruzit(), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    api('/api/publichnoe/otdeleniya')
      .then((d) => setOtdely(Array.isArray(d) ? d : []))
      .catch(() => setOtdely([]));
  }, []);
  async function sozdat(e) {
    e.preventDefault();
    const osh = proverka.polzovatel(form);
    if (osh) { setErr(osh); return; }
    if (form.role === 'doctor' && !form.department_id) {
      setErr('Для врача выберите отделение');
      return;
    }
    try { setErr(''); await api('/api/polzovateli', { method: 'POST', body: form }); setForm(PUSTO); zagruzit(); }
    catch (ex) { setErr(ex.message); }
  }
  async function status(id, next) {
    if (next === 'blocked' && reason.trim().length < 3) {
      setErr('Укажите причину блокировки');
      return;
    }
    try { await api(`/api/polzovateli/${id}`, { method: 'PATCH', body: { status: next, reason } }); setErr(''); zagruzit(); }
    catch (ex) { setErr(ex.message); }
  }
  const rabochie = itogo.rabochie;
  const blok = itogo.zablokirovannye;
  const nuzhenOtdel = form.role === 'doctor';
  const vidno = rows.filter((u) => filtr === 'all' || u.status === filtr);
  return (
    <div>
      <h1>{t('users')}</h1>
      <p className="tihiy">Всего: {itogo.vsego}. Рабочих: {rabochie}. Заблокированных: {blok}. В сети: {itogo.v_seti}. Личные данные не показываются, вместо них хэш. Идентификатор — логин.</p>
      <Oshibka text={err} />
      <div className="ryad">
        <input data-filtr placeholder="Поиск по логину или роли" value={q} onChange={(e) => { setQ(e.target.value); zagruzit(e.target.value); }} />
        <select value={filtr} onChange={(e) => setFiltr(e.target.value)}>
          <option value="all">Все</option>
          <option value="active">Рабочие</option>
          <option value="blocked">Заблокированные</option>
        </select>
        <input placeholder="Причина блокировки" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
      </div>
      <table className="tablitsa">
        <thead><tr><th>Логин</th><th>Хэш личных данных</th><th>Роль</th><th>Статус</th><th>Причина</th><th></th></tr></thead>
        <tbody>
          {vidno.map((u) => (
            <tr key={u.id}>
              <td data-label="Логин">{u.login}</td>
              <td data-label="Хэш">{u.lichnoe_hash}</td>
              <td data-label="Роль">{u.role_name}</td>
              <td data-label="Статус">{u.status === 'active' ? 'работает' : 'заблокирован'}</td>
              <td data-label="Причина">{u.block_reason || '—'}</td>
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
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value, department_id: e.target.value === 'doctor' ? form.department_id : '' })}>
            <option value="registrar">Регистратор</option>
            <option value="admin">Администратор</option>
            <option value="doctor">Врач</option>
            <option value="nurse">Медицинская сестра</option>
          </select>
        </Pole>
        {nuzhenOtdel && (
          <Pole label="Отделение">
            <select value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })} required>
              <option value="">Выберите</option>
              {otdely.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Pole>
        )}
        <button className="knopka" data-save type="submit">Создать</button>
      </form>
    </div>
  );
}
