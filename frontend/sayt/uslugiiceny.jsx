import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../obshchee/api';
import { dengi } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';

const TIP = { consult: 'Консультация', lab: 'Анализ', diag: 'Диагностика', procedure: 'Процедура', treatment: 'Лечение' };

export function Uslugiiceny() {
  const { user, t } = useKlinika();
  const [rows, setRows] = useState([]);
  useEffect(() => { api('/api/publichnoe/uslugi').then(setRows); }, []);
  return (
    <div className="ramka sekciya">
      <div className="ryad" style={{ justifyContent: 'space-between' }}>
        <h1>{t('prices')}</h1>
        <Link className="knopka" to="/zapisnapriem">Записаться</Link>
      </div>
      <div className="panel">
        <table className="tablitsa">
          <thead><tr><th>Услуга</th><th>Тип</th><th>Отделение</th><th>Минуты</th><th>Цена</th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td data-label="Услуга">{s.name}</td>
                <td data-label="Тип">{TIP[s.service_type] || s.service_type}</td>
                <td data-label="Отделение">{s.otdelenie}</td>
                <td data-label="Минуты">{s.duration_min}</td>
                <td data-label="Цена">{dengi(s.price, user?.settings?.number_format)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
