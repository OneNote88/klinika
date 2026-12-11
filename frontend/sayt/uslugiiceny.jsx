import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../obshchee/api';
import { katalog, tipName } from '../obshchee/perevod';
import { useKlinika } from '../obshchee/kontekst';

import { dengi } from '../obshchee/format';

export function Uslugiiceny() {
  const { user, t, yazyk } = useKlinika();
  const [rows, setRows] = useState([]);
  useEffect(() => { api('/api/publichnoe/uslugi').then(setRows); }, []);
  return (
    <div className="ramka sekciya">
      <div className="ryad" style={{ justifyContent: 'space-between' }}>
        <h1>{t('prices')}</h1>
        <Link className="knopka" to="/zapisnapriem">{t('book')}</Link>
      </div>
      <div className="panel">
        <table className="tablitsa">
          <thead><tr><th>{t('service')}</th><th>{t('type')}</th><th>{t('department')}</th><th>{t('minutes')}</th><th>{t('price')}</th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td data-label={t('service')}>{katalog(yazyk, s.name)}</td>
                <td data-label={t('type')}>{tipName(yazyk, s.service_type)}</td>
                <td data-label={t('department')}>{katalog(yazyk, s.otdelenie)}</td>
                <td data-label={t('minutes')}>{s.duration_min}</td>
                <td data-label={t('price')}>{dengi(s.price, user?.settings?.number_format)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
