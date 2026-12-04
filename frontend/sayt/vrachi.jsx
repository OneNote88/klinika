import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { Link } from 'react-router-dom';
import { api } from '../obshchee/api';

export function Vrachi() {
  const { t } = useKlinika();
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
      <label className="pole">Отделение
        <select data-filtr value={otd} onChange={(e) => setOtd(e.target.value)}>
          <option value="">Все</option>
          {otdeleniya.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      <div className="setka">
        {rows.map((v) => (
          <article className="kartochka" key={v.id}>
            <p className="nadpis">{v.specialnost}</p>
            <h3>{v.full_name}</h3>
            <p>{v.position}</p>
            <p className="tihiy">{v.otdelenie}</p>
            <Link to={`/vrachi/${v.id}`}>Подробнее</Link>
          </article>
        ))}
      </div>
    </div>
  );
}
