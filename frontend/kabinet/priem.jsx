import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { data } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';
import { estPravo } from '../obshchee/bloki';

export function Priem() {
  const { user, t } = useKlinika();
  const [zapisi, setZapisi] = useState([]);
  const [diag, setDiag] = useState([]);
  const [studies, setStudies] = useState([]);
  const [id, setId] = useState('');
  const [form, setForm] = useState({ complaints: '', exam: '', conclusion: '', recommendations: '', diagnoses: [], reason: '' });
  const [order, setOrder] = useState({ order_kind: 'lab', title: '', study_id: '', dosage: '', period_text: '' });
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [versii, setVersii] = useState([]);

  function zagruzit() {
    Promise.all([
      api('/api/zapisi?status=arrived&razmer=50'),
      api('/api/zapisi?status=in_progress&razmer=50'),
    ]).then(([a, b]) => {
      const map = new Map();
      [...a.rows, ...b.rows].forEach((row) => map.set(row.id, row));
      setZapisi([...map.values()]);
    }).catch((e) => setErr(e.message));
  }

  useEffect(() => {
    zagruzit();
    api('/api/spravochniki').then((d) => {
      setDiag(d.diagnoses || []);
      setStudies(d.studies || []);
    }).catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    if (!id) { setVersii([]); return; }
    api(`/api/priem/${id}`).then(setVersii).catch(() => setVersii([]));
  }, [id]);

  async function podpis(e) {
    e.preventDefault();
    setErr('');
    setOk('');
    const osh = proverka.medzapis({ ...form, appointment_id: id }, versii.length > 0);
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/priem', {
        method: 'POST',
        body: { ...form, appointment_id: Number(id), diagnoses: form.diagnoses.map(Number) },
      });
      setOk('Версия медицинской записи подписана');
      setVersii(await api(`/api/priem/${id}`));
      zagruzit();
    } catch (ex) { setErr(ex.message); }
  }

  async function naznachit(e) {
    e.preventDefault();
    setErr('');
    setOk('');
    const osh = proverka.naznachenie({ ...order, appointment_id: id });
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/naznacheniya', {
        method: 'POST',
        body: {
          ...order,
          appointment_id: Number(id),
          study_id: order.order_kind === 'lab' && order.study_id ? Number(order.study_id) : null,
        },
      });
      setOk('Назначение создано');
      setOrder({ ...order, title: '', dosage: '', period_text: '' });
    } catch (ex) { setErr(ex.message); }
  }

  if (!user) return null;
  const chtenie = estPravo(user, 'records.read');
  const podpisPrava = estPravo(user, 'records.write');
  const naznachenie = estPravo(user, 'orders.create');
  return (
    <div>
      <h1>{t('visit')}</h1>
      <Oshibka text={err} />
      {ok && <p>{ok}</p>}
      <Pole label="Пациент на приёме">
        <select value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Выберите</option>
          {zapisi.map((z) => <option key={z.id} value={z.id}>{data(z.slot_date, user.settings.date_format)} {z.starts_at} · {z.pacient}</option>)}
        </select>
      </Pole>
      {!zapisi.length && <p className="tihiy">Нет пациентов со статусом «прибыл» или «на приёме». Регистратор сначала отмечает прибытие.</p>}
      {podpisPrava && <form className="panel" onSubmit={podpis}>
        <h2>Медицинская запись</h2>
        <Pole label="Жалобы"><textarea value={form.complaints} onChange={(e) => setForm({ ...form, complaints: e.target.value })} required /></Pole>
        <Pole label="Осмотр"><textarea value={form.exam} onChange={(e) => setForm({ ...form, exam: e.target.value })} /></Pole>
        <Pole label="Заключение"><textarea value={form.conclusion} onChange={(e) => setForm({ ...form, conclusion: e.target.value })} required /></Pole>
        <Pole label="Рекомендации"><textarea value={form.recommendations} onChange={(e) => setForm({ ...form, recommendations: e.target.value })} /></Pole>
        <Pole label="Диагнозы">
          <select multiple value={form.diagnoses} onChange={(e) => setForm({ ...form, diagnoses: [...e.target.selectedOptions].map((o) => o.value) })}>
            {diag.map((d) => <option key={d.id} value={d.id}>{d.code} {d.name}</option>)}
          </select>
        </Pole>
        <Pole label="Причина новой версии"><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Pole>
        <button className="knopka" data-save type="submit" disabled={!id}>Подписать версию</button>
      </form>}
      {chtenie && !!versii.length && (
        <div className="panel">
          {versii.map((v) => (
            <p key={v.id}><b>Версия {v.version}.</b> {v.conclusion} Диагноз: {v.diagnozy || '—'}</p>
          ))}
        </div>
      )}
      {naznachenie && <form className="panel" onSubmit={naznachit}>
        <h2>Назначение</h2>
        <Pole label="Вид">
          <select value={order.order_kind} onChange={(e) => setOrder({ ...order, order_kind: e.target.value })}>
            <option value="lab">Исследование</option>
            <option value="procedure">Процедура</option>
            <option value="treatment">Лечение</option>
            <option value="repeat">Повторный приём</option>
          </select>
        </Pole>
        <Pole label="Название"><input value={order.title} onChange={(e) => setOrder({ ...order, title: e.target.value })} required /></Pole>
        {order.order_kind === 'lab' && (
          <Pole label="Исследование">
            <select value={order.study_id} onChange={(e) => setOrder({ ...order, study_id: e.target.value, title: order.title || studies.find((s) => String(s.id) === e.target.value)?.name || '' })} required>
              <option value="">Выберите</option>
              {studies.map((s) => <option key={s.id} value={s.id}>{s.name}{s.unit ? `, ${s.unit}` : ''}</option>)}
            </select>
          </Pole>
        )}
        <Pole label="Дозировка или период"><input value={order.dosage} onChange={(e) => setOrder({ ...order, dosage: e.target.value })} /></Pole>
        <button className="knopka" type="submit" disabled={!id}>Назначить</button>
      </form>}
    </div>
  );
}
