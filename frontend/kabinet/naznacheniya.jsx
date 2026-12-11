import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { useKlinika } from '../obshchee/kontekst';
import { Metka, Oshibka, Pole } from '../obshchee/komponenty';
import { katalog } from '../obshchee/perevod';
import { proverka } from '../obshchee/proverka';
import { estPravo } from '../obshchee/bloki';

export function Naznacheniya() {
  const { user, t, yazyk } = useKlinika();
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ indicators: '', result: '', comment: '', reason: '' });
  const [sozdat, setSozdat] = useState(false);
  const [spravka, setSpravka] = useState({ zapisi: [], studies: [] });
  const [novoe, setNovoe] = useState({ appointment_id: '', order_kind: 'procedure', title: '', study_id: '', dosage: '' });
  function zagruzit() {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    api(`/api/naznacheniya?${params}`).then(setRows).catch((e) => setErr(e.message));
  }
  useEffect(() => { if (user) zagruzit(); }, [user, q, status]);
  useEffect(() => {
    if (user && estPravo(user, 'orders.create') && user.role === 'doctor') {
      api('/api/naznacheniya/spravka').then(setSpravka).catch((e) => setErr(e.message));
    }
  }, [user]);
  async function vypolnit(id, impossible) {
    setErr('');
    const osh = proverka.vypolnenie(form, impossible);
    if (osh) { setErr(osh); return; }
    try {
      await api(`/api/naznacheniya/${id}/vypolnit`, { method: 'POST', body: { ...form, impossible } });
      zagruzit();
    } catch (e) { setErr(e.message); }
  }
  async function sozdatNaznachenie(e) {
    e.preventDefault();
    setErr('');
    const osh = proverka.naznachenie(novoe);
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/naznacheniya', {
        method: 'POST',
        body: {
          ...novoe,
          appointment_id: Number(novoe.appointment_id),
          study_id: novoe.order_kind === 'lab' ? Number(novoe.study_id) : null,
        },
      });
      setNovoe({ appointment_id: '', order_kind: 'procedure', title: '', study_id: '', dosage: '' });
      setSozdat(false);
      zagruzit();
    } catch (ex) { setErr(ex.message); }
  }
  if (!user) return null;
  const spisok = estPravo(user, 'orders.read') || estPravo(user, 'orders.perform') || estPravo(user, 'orders.create');
  const vypolnenie = estPravo(user, 'orders.perform');
  const mozhetSozdat = user.role === 'doctor' && estPravo(user, 'orders.create');
  return (
    <div>
      <div className="ryad" style={{ justifyContent: 'space-between' }}>
        <h1>{t('orders')}</h1>
        <input data-filtr placeholder="Поиск по пациенту или назначению" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Все статусы</option>
          <option value="assigned">Назначено</option>
          <option value="in_progress">В работе</option>
          <option value="done">Выполнено</option>
          <option value="impossible">Невозможно</option>
        </select>
        {mozhetSozdat && <button className="knopka" type="button" onClick={() => setSozdat((v) => !v)}>{t('createOrder')}</button>}
      </div>
      <Oshibka text={err} />
      {mozhetSozdat && sozdat && (
        <form className="panel" onSubmit={sozdatNaznachenie}>
          <Pole label={t('when')}>
            <select value={novoe.appointment_id} onChange={(e) => setNovoe({ ...novoe, appointment_id: e.target.value })} required>
              <option value="">{t('choose')}</option>
              {spravka.zapisi.map((z) => (
                <option key={z.id} value={z.id}>{z.pacient} · {z.vrach} · {z.slot_date || ''} {z.starts_at || ''}</option>
              ))}
            </select>
          </Pole>
          <Pole label={t('kind')}>
            <select value={novoe.order_kind} onChange={(e) => setNovoe({ ...novoe, order_kind: e.target.value })}>
              <option value="procedure">{t('procedureOpt')}</option>
              <option value="lab">{t('study')}</option>
              <option value="treatment">{t('treatmentOpt')}</option>
            </select>
          </Pole>
          <Pole label={t('title')}><input value={novoe.title} onChange={(e) => setNovoe({ ...novoe, title: e.target.value })} required /></Pole>
          {novoe.order_kind === 'lab' && (
            <Pole label={t('study')}>
              <select value={novoe.study_id} onChange={(e) => setNovoe({ ...novoe, study_id: e.target.value })} required>
                <option value="">{t('choose')}</option>
                {spravka.studies.map((s) => <option key={s.id} value={s.id}>{katalog(yazyk, s.name)}</option>)}
              </select>
            </Pole>
          )}
          <Pole label={t('dosage')}><input value={novoe.dosage} onChange={(e) => setNovoe({ ...novoe, dosage: e.target.value })} /></Pole>
          <button className="knopka" data-save type="submit">{t('createOrder')}</button>
        </form>
      )}
      {vypolnenie && (
        <div className="panel">
          <Pole label="Показатели"><input value={form.indicators} onChange={(e) => setForm({ ...form, indicators: e.target.value })} /></Pole>
          <Pole label="Результат процедуры"><input value={form.result} onChange={(e) => setForm({ ...form, result: e.target.value })} /></Pole>
          <Pole label="Причина, если выполнить нельзя"><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Pole>
        </div>
      )}
      {spisok && <table className="tablitsa">
        <thead><tr><th>{t('patient')}</th><th>{t('orderTitle')}</th><th>{t('doctor')}</th><th>{t('statusWord')}</th><th></th></tr></thead>
        <tbody>
          {rows.map((o) => (
            <tr key={o.id}>
              <td data-label="Пациент">{o.pacient}</td>
              <td data-label="Назначение">{o.title}{o.issledovanie ? ` · ${o.issledovanie}` : ''}</td>
              <td data-label="Врач">{o.vrach}</td>
              <td data-label="Статус"><Metka kod={o.status} /></td>
              <td className="yacheyka-knopka">
                {vypolnenie && ['assigned', 'in_progress'].includes(o.status) && (
                  <div className="ryad">
                    <button className="knopka knopka-mal" type="button" onClick={() => vypolnit(o.id, false)}>{t('doneBtn')}</button>
                    <button className="knopka-tihaya knopka-mal" type="button" onClick={() => vypolnit(o.id, true)}>{t('impossibleBtn')}</button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>}
    </div>
  );
}
