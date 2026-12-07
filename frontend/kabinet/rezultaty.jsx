import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { useKlinika } from '../obshchee/kontekst';
import { Metka, Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';
import { estPravo } from '../obshchee/bloki';

export function Rezultaty() {
  const { user, t } = useKlinika();
  const [rows, setRows] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderId, setOrderId] = useState('');
  const [value, setValue] = useState('');
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  function zagruzit() {
    api('/api/rezultaty').then(setRows).catch((e) => setErr(e.message));
    if (estPravo(user, 'results.enter')) api('/api/naznacheniya').then(setOrders).catch(() => {});
  }
  useEffect(() => { if (user) zagruzit(); }, [user]);
  async function vnesti(e) {
    e.preventDefault();
    setErr('');
    const osh = proverka.rezultat(orderId, value);
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/rezultaty', { method: 'POST', body: { order_id: Number(orderId), value_num: String(value).replace(',', '.') } });
      setValue('');
      zagruzit();
    } catch (ex) { setErr(ex.message); }
  }
  async function vypustit(id) {
    setErr('');
    try {
      await api(`/api/rezultaty/${id}/vypustit`, { method: 'POST', body: { comment } });
      zagruzit();
    } catch (ex) { setErr(ex.message); }
  }
  if (!user) return null;
  const vvod = estPravo(user, 'results.enter');
  const vypusk = estPravo(user, 'results.release');
  return (
    <div>
      <h1>{t('results')}</h1>
      <Oshibka text={err} />
      {vvod && (
        <form className="panel" onSubmit={vnesti}>
          <Pole label="Назначение с исследованием">
            <select value={orderId} onChange={(e) => setOrderId(e.target.value)} required>
              <option value="">Выберите</option>
              {orders.filter((o) => o.study_id).map((o) => <option key={o.id} value={o.id}>{o.pacient}: {o.title}</option>)}
            </select>
          </Pole>
          <Pole label="Числовое значение"><input value={value} onChange={(e) => setValue(e.target.value)} required /></Pole>
          <button className="knopka" data-save type="submit">Внести</button>
        </form>
      )}
      {vypusk && (
        <Pole label="Комментарий врача, обязателен для критического значения">
          <input value={comment} onChange={(e) => setComment(e.target.value)} />
        </Pole>
      )}
      {(vvod || vypusk) && <table className="tablitsa">
        <thead><tr><th>Пациент</th><th>Исследование</th><th>Значение</th><th>Оценка</th><th>Статус</th><th></th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td data-label="Пациент">{r.pacient}</td>
              <td data-label="Исследование">{r.issledovanie}</td>
              <td data-label="Значение">{r.value_num ?? r.value_text} {r.unit}</td>
              <td data-label="Оценка"><Metka kod={r.flag} /></td>
              <td data-label="Статус"><Metka kod={r.status} /></td>
              <td className="yacheyka-knopka">{vypusk && r.status !== 'released' && <button className="knopka knopka-mal" type="button" onClick={() => vypustit(r.id)}>Выпустить</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>}
    </div>
  );
}
