import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { api } from '../obshchee/api';
import { Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';

export function Raspisanie() {
  const { t } = useKlinika();
  const [vrachi, setVrachi] = useState([]);
  const [form, setForm] = useState({ staff_id: '', slot_date: '', starts_at: '09:00', duration_min: 30 });
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  useEffect(() => { api('/api/publichnoe/vrachi').then(setVrachi); }, []);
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
      <p className="tihiy">Слоты ведёт регистратор. Врач и пациент только выбирают свободное время.</p>
      <form className="panel" onSubmit={submit}>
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
        <button className="knopka" data-save type="submit">Открыть слот</button>
      </form>
    </div>
  );
}
