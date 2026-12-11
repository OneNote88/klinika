import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { katalog } from '../obshchee/perevod';
import { api } from '../obshchee/api';

export function Otdeleniya() {
  const { t, yazyk } = useKlinika();
  const [rows, setRows] = useState([]);
  useEffect(() => { api('/api/publichnoe/otdeleniya').then(setRows); }, []);
  return (
    <div className="ramka sekciya">
      <h1>{t('departments')}</h1>
      <div className="setka">
        {rows.map((o) => (
          <article key={o.id} className="kartochka">
            <h3>{katalog(yazyk, o.name)}</h3>
            <p>{katalog(yazyk, o.profile)}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
