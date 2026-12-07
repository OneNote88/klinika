import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { useKlinika } from '../obshchee/kontekst';
import { Metka, Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';
import { estPravo } from '../obshchee/bloki';

export function Naznacheniya() {
  const { user, t } = useKlinika();
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ indicators: '', result: '', comment: '', reason: '' });
  function zagruzit() { api('/api/naznacheniya').then(setRows).catch((e) => setErr(e.message)); }
  useEffect(() => { if (user) zagruzit(); }, [user]);
  async function vypolnit(id, impossible) {
    setErr('');
    const osh = proverka.vypolnenie(form, impossible);
    if (osh) { setErr(osh); return; }
    try {
      await api(`/api/naznacheniya/${id}/vypolnit`, { method: 'POST', body: { ...form, impossible } });
      zagruzit();
    } catch (e) { setErr(e.message); }
  }
  if (!user) return null;
  const spisok = estPravo(user, 'orders.read') || estPravo(user, 'orders.perform');
  const vypolnenie = estPravo(user, 'orders.perform');
  return (
    <div>
      <h1>{t('orders')}</h1>
      <Oshibka text={err} />
      {vypolnenie && (
        <div className="panel">
          <Pole label="Показатели"><input value={form.indicators} onChange={(e) => setForm({ ...form, indicators: e.target.value })} /></Pole>
          <Pole label="Результат процедуры"><input value={form.result} onChange={(e) => setForm({ ...form, result: e.target.value })} /></Pole>
          <Pole label="Причина, если выполнить нельзя"><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Pole>
        </div>
      )}
      {spisok && <table className="tablitsa">
        <thead><tr><th>Пациент</th><th>Назначение</th><th>Врач</th><th>Статус</th><th></th></tr></thead>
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
                    <button className="knopka knopka-mal" type="button" onClick={() => vypolnit(o.id, false)}>Выполнено</button>
                    <button className="knopka-tihaya knopka-mal" type="button" onClick={() => vypolnit(o.id, true)}>Невозможно</button>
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
