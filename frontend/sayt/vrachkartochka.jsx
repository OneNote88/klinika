import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { Link, useParams } from 'react-router-dom';
import { api } from '../obshchee/api';
import { data } from '../obshchee/format';

export function Vrachkartochka() {
  const { t } = useKlinika();
  const { id } = useParams();
  const [vrach, setVrach] = useState(null);
  const [sloty, setSloty] = useState([]);
  useEffect(() => {
    api(`/api/publichnoe/vrachi/${id}`).then(setVrach);
    api(`/api/publichnoe/sloty?vrach=${id}`).then(setSloty);
  }, [id]);
  if (!vrach) return <p className="ramka">Загрузка…</p>;
  return (
    <div className="ramka sekciya">
      <p className="nadpis">{vrach.specialnost}</p>
      <h1>{vrach.full_name}</h1>
      <p>{vrach.position}{vrach.category ? `, ${vrach.category} категория` : ''}. {vrach.otdelenie}, кабинет {vrach.kabinet || '—'}.</p>
      <p>{vrach.profile}</p>
      <h2>{t('nearest')}</h2>
      <div className="ryad">
        {sloty.slice(0, 8).map((s) => (
          <Link key={s.id} className="knopka-tihaya knopka-mal" to={`/zapisnapriem?vrach=${id}&slot=${s.id}`}>
            {data(s.slot_date)} {s.starts_at}
          </Link>
        ))}
        {!sloty.length && <p>Свободных окон нет.</p>}
      </div>
    </div>
  );
}
