import { useEffect, useState } from 'react';
import { api, skachat } from '../obshchee/api';
import { data } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { Oshibka } from '../obshchee/komponenty';

export function Dokumenty() {
  const { user, t } = useKlinika();
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => { if (user) api('/api/dokumenty').then(setRows).catch((e) => setErr(e.message)); }, [user]);
  return (
    <div>
      <h1>{t('documents')}</h1>
      <Oshibka text={err} />
      <table className="tablitsa">
        <thead><tr><th>Дата</th><th>Пациент</th><th>Документ</th><th>Версия</th><th></th></tr></thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id}>
              <td data-label="Дата">{data(d.created_at, user?.settings?.date_format)}</td>
              <td data-label="Пациент">{d.pacient}</td>
              <td data-label="Документ">{d.title}</td>
              <td data-label="Версия">{d.version}</td>
              <td className="yacheyka-knopka"><button className="knopka-mal knopka" data-export type="button" onClick={() => skachat(`/api/dokumenty/${d.id}/pdf`, `dokument-${d.id}.pdf`).catch((e) => setErr(e.message))}>PDF</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
