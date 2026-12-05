import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { KnopkiIzCsv } from '../obshchee/vygruzka';
import { proverka } from '../obshchee/proverka';
import { dengi } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { Metka, Oshibka, Pole } from '../obshchee/komponenty';

export function Finansy() {
  const { user, t } = useKlinika();
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  const [summa, setSumma] = useState('');
  function zagruzit() { api('/api/scheta').then(setRows).catch((e) => setErr(e.message)); }
  useEffect(() => { if (user) zagruzit(); }, [user]);
  async function oplatit(id, dolg) {
    setErr('');
    const osh = proverka.oplata(summa, dolg);
    if (osh) { setErr(osh); return; }
    const amount = String(summa).trim() ? Number(String(summa).replace(',', '.')) : Number(dolg);
    try {
      await api(`/api/scheta/${id}/oplata`, { method: 'POST', body: { amount, method: 'card' } });
      zagruzit();
    } catch (e) { setErr(e.message); }
  }
  if (!user) return null;
  const fmt = user.settings?.number_format;
  return (
    <div>
      <div className="ryad" style={{ justifyContent: 'space-between' }}>
        <h1>{t('invoices')}</h1>
        {user.permissions.includes('reports.finance') && <KnopkiIzCsv put="/api/eksport/finansy.csv" imya="finansy" onOshibka={setErr} />}
      </div>
      <Oshibka text={err} />
      <Pole label="Сумма оплаты, пусто — весь долг"><input value={summa} onChange={(e) => setSumma(e.target.value)} /></Pole>
      <table className="tablitsa">
        <thead><tr><th>Счёт</th><th>Пациент</th><th>Начислено</th><th>Оплачено</th><th>Долг</th><th>Статус</th><th></th></tr></thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id}>
              <td data-label="Счёт">{s.id}</td>
              <td data-label="Пациент">{s.pacient}</td>
              <td data-label="Начислено">{dengi(s.nachisleno, fmt)}</td>
              <td data-label="Оплачено">{dengi(s.oplacheno, fmt)}</td>
              <td data-label="Долг">{dengi(s.dolg, fmt)}</td>
              <td data-label="Статус"><Metka kod={s.status} /></td>
              <td className="yacheyka-knopka">{Number(s.dolg) > 0 && s.status !== 'cancelled' && <button className="knopka knopka-mal" data-save type="button" onClick={() => oplatit(s.id, s.dolg)}>Оплатить</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
