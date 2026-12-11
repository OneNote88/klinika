import { useEffect, useState } from 'react';
import { api, skachat } from '../obshchee/api';
import { data } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { Oshibka } from '../obshchee/komponenty';
import { estPravo } from '../obshchee/bloki';

export function Dokumenty() {
  const { user, t } = useKlinika();
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [tip, setTip] = useState('');
  const [err, setErr] = useState('');
  const chtenie = estPravo(user, 'documents.read');
  const vypusk = estPravo(user, 'documents.write');
  useEffect(() => { if (chtenie) api(`/api/dokumenty${q ? `?q=${encodeURIComponent(q)}` : ''}`).then(setRows).catch((e) => setErr(e.message)); }, [chtenie, q]);
  return (
    <div>
      <h1>{t('documents')}</h1>
      <div className="ryad">
        <input data-filtr placeholder="Поиск по пациенту или названию" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={tip} onChange={(e) => setTip(e.target.value)}>
          <option value="">Все виды</option>
          <option value="conclusion">Заключение</option>
          <option value="lab">Лаборатория</option>
          <option value="extract">Выписка</option>
          <option value="certificate">Справка</option>
          <option value="invoice">Счёт</option>
          <option value="receipt">Квитанция</option>
        </select>
      </div>
      <Oshibka text={err} />
      {vypusk && <p className="panel">Новая версия документа создаётся при подписи медицинской записи или выпуске результата.</p>}
      {chtenie && <table className="tablitsa">
        <thead><tr><th>{t('date')}</th><th>{t('patient')}</th><th>{t('document')}</th><th>{t('version')}</th><th></th></tr></thead>
        <tbody>
          {rows.filter((d) => !tip || d.doc_type === tip).map((d) => (
            <tr key={d.id}>
              <td data-label="Дата">{data(d.created_at, user?.settings?.date_format)}</td>
              <td data-label="Пациент">{d.pacient}</td>
              <td data-label="Документ">{d.title}</td>
              <td data-label="Версия">{d.version}</td>
              <td className="yacheyka-knopka"><button className="knopka-mal knopka" data-export type="button" onClick={() => skachat(`/api/dokumenty/${d.id}/pdf`, `dokument-${d.id}.pdf`).catch((e) => setErr(e.message))}>PDF</button></td>
            </tr>
          ))}
        </tbody>
      </table>}
    </div>
  );
}
