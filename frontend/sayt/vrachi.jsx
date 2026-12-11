import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { Link } from 'react-router-dom';
import { katalog } from '../obshchee/perevod';
import { api } from '../obshchee/api';

export function Vrachi() {
  const { t, yazyk } = useKlinika();
  const [rows, setRows] = useState([]);
  const [otd, setOtd] = useState('');
  const [otdeleniya, setOtdeleniya] = useState([]);
  useEffect(() => { api('/api/publichnoe/otdeleniya').then(setOtdeleniya); }, []);
  useEffect(() => {
    api(`/api/publichnoe/vrachi${otd ? `?otdelenie=${otd}` : ''}`).then(setRows);
  }, [otd]);
  return (
    <div className="ramka sekciya">
      <h1>{t('doctors')}</h1>
      <label className="pole">{t('department')}
        <select data-filtr value={otd} onChange={(e) => setOtd(e.target.value)}>
          <option value="">{t('all')}</option>
          {otdeleniya.map((o) => <option key={o.id} value={o.id}>{katalog(yazyk, o.name)}</option>)}
        </select>
      </label>
      <div className="setka">
        {rows.map((v) => (
          <article className="kartochka" key={v.id}>
            <p className="nadpis">{katalog(yazyk, v.specialnost)}</p>
            <h3>{v.full_name}</h3>
            <p>{katalog(yazyk, v.position)}</p>
            <p className="tihiy">{katalog(yazyk, v.otdelenie)}</p>
            <Link to={`/vrachi/${v.id}`}>{t('more')}</Link>
          </article>
        ))}
      </div>
    </div>
  );
}
