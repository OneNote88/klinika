import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { KnopkiIzCsv } from '../obshchee/vygruzka';
import { proverka } from '../obshchee/proverka';
import { dengi } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { Metka, Oshibka, Pole } from '../obshchee/komponenty';
import { estPravo } from '../obshchee/bloki';

export function Finansy() {
  const { user, t } = useKlinika();
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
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
  const spisok = estPravo(user, 'invoices.read') || estPravo(user, 'invoices.pay');
  const oformlenie = estPravo(user, 'invoices.write');
  const oplata = estPravo(user, 'invoices.pay');
  return (
    <div>
      <div className="ryad" style={{ justifyContent: 'space-between' }}>
        <h1>{t('invoices')}</h1>
        {user.permissions.includes('reports.finance') && <KnopkiIzCsv put="/api/eksport/finansy.csv" imya="finansy" onOshibka={setErr} />}
      </div>
      <Oshibka text={err} />
      <div className="ryad">
        <input data-filtr placeholder="Поиск по пациенту" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Все статусы</option>
          <option value="issued">Выставлен</option>
          <option value="paid">Оплачен</option>
          <option value="partial">Частично</option>
          <option value="cancelled">Отменён</option>
        </select>
      </div>
      {oformlenie && <p className="panel">Счёт и строка услуги оформляются при записи на приём. Этот блок скрывается, если снять право «Оформление услуг».</p>}
      {oplata && <Pole label="Сумма оплаты, пусто — весь долг"><input value={summa} onChange={(e) => setSumma(e.target.value)} /></Pole>}
      {spisok && <table className="tablitsa">
        <thead><tr><th>{t('invoice')}</th><th>{t('patient')}</th><th>{t('accrued')}</th><th>{t('paidSum')}</th><th>{t('debt')}</th><th>{t('statusWord')}</th><th></th></tr></thead>
        <tbody>
          {rows.filter((s) => (!status || s.status === status) && (!q || String(s.pacient).toLowerCase().includes(q.toLowerCase()))).map((s) => (
            <tr key={s.id}>
              <td data-label="Счёт">{s.id}</td>
              <td data-label="Пациент">{s.pacient}</td>
              <td data-label="Начислено">{dengi(s.nachisleno, fmt)}</td>
              <td data-label="Оплачено">{dengi(s.oplacheno, fmt)}</td>
              <td data-label="Долг">{dengi(s.dolg, fmt)}</td>
              <td data-label="Статус"><Metka kod={s.status} /></td>
              <td className="yacheyka-knopka">{oplata && Number(s.dolg) > 0 && s.status !== 'cancelled' && <button className="knopka knopka-mal" data-save type="button" onClick={() => oplatit(s.id, s.dolg)}>{t('pay')}</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>}
    </div>
  );
}
