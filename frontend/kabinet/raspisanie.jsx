import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { api } from '../obshchee/api';
import { data } from '../obshchee/format';
import { Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';
import { estPravo } from '../obshchee/bloki';

export function Raspisanie() {
  const { user, t } = useKlinika();
  const [vrachi, setVrachi] = useState([]);
  const [sloty, setSloty] = useState([]);
  const [q, setQ] = useState('');
  const [otd, setOtd] = useState('');
  const [den, setDen] = useState('');
  const [form, setForm] = useState({ staff_id: '', slot_date: '', starts_at: '09:00', duration_min: 30 });
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const chtenie = estPravo(user, 'schedule.read');
  const zapis = estPravo(user, 'schedule.write');
  useEffect(() => { api('/api/publichnoe/vrachi').then(setVrachi); }, []);
  useEffect(() => {
    if (!chtenie) return;
    api('/api/publichnoe/sloty').then(setSloty).catch(() => setSloty([]));
  }, [chtenie]);
  async function submit(e) {
    e.preventDefault();
    setErr('');
    const osh = proverka.slot(form);
    if (osh) { setErr(osh); return; }
    try {
      const r = await api('/api/zapisi/sloty', { method: 'POST', body: { ...form, staff_id: Number(form.staff_id), duration_min: Number(form.duration_min) } });
      setOk(`Слот №${r.id} открыт`);
    } catch (ex) { setErr(ex.message); }
  }
  return (
    <div>
      <h1>{t('schedule')}</h1>
      <p className="tihiy">Свободные окна показывает просмотр. Занятые слоты сюда не попадают. Новое окно открывает только ведение расписания.</p>
      <div className="ryad">
        <input data-filtr placeholder="Поиск по врачу" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={otd} onChange={(e) => setOtd(e.target.value)}>
          <option value="">Все отделения</option>
          {[...new Set(sloty.map((s) => s.otdelenie).filter(Boolean))].map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
        <input type="date" value={den} onChange={(e) => setDen(e.target.value)} />
      </div>
      {chtenie && (
        <table className="tablitsa">
          <thead><tr><th>Дата</th><th>Время</th><th>Врач</th><th>Отделение</th></tr></thead>
          <tbody>
            {sloty.filter((s) => (!otd || s.otdelenie === otd) && (!den || String(s.slot_date).slice(0, 10) === den) && (!q || String(s.vrach).toLowerCase().includes(q.toLowerCase()))).slice(0, 40).map((s) => (
              <tr key={s.id}>
                <td data-label="Дата">{data(s.slot_date)}</td>
                <td data-label="Время">{s.starts_at}</td>
                <td data-label="Врач">{s.vrach}</td>
                <td data-label="Отделение">{s.otdelenie}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {zapis && <form className="panel" onSubmit={submit}>
        <Oshibka text={err} />
        {ok && <p>{ok}</p>}
        <Pole label="Врач">
          <select value={form.staff_id} onChange={(e) => setForm({ ...form, staff_id: e.target.value })} required>
            <option value="">Выберите</option>
            {vrachi.map((v) => <option key={v.id} value={v.id}>{v.full_name}</option>)}
          </select>
        </Pole>
        <Pole label="Дата"><input type="date" value={form.slot_date} onChange={(e) => setForm({ ...form, slot_date: e.target.value })} required /></Pole>
        <Pole label="Начало"><input value={form.starts_at} maxLength={5} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} required /></Pole>
        <Pole label="Минуты"><input value={form.duration_min} onChange={(e) => setForm({ ...form, duration_min: e.target.value })} required /></Pole>
        <button className="knopka" data-save type="submit">{t('openSlot')}</button>
      </form>}
    </div>
  );
}
