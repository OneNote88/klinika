import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { Link, useParams } from 'react-router-dom';
import { katalog } from '../obshchee/perevod';
import { api } from '../obshchee/api';
import { data } from '../obshchee/format';

export function Vrachkartochka() {
  const { t, yazyk } = useKlinika();
  const { id } = useParams();
  const [vrach, setVrach] = useState(null);
  const [sloty, setSloty] = useState([]);
  useEffect(() => {
    api(`/api/publichnoe/vrachi/${id}`).then(setVrach);
    api(`/api/publichnoe/sloty?vrach=${id}`).then(setSloty);
  }, [id]);
  if (!vrach) return <p className="ramka">{t('loading')}</p>;
  return (
    <div className="ramka sekciya">
      <p className="nadpis">{katalog(yazyk, vrach.specialnost)}</p>
      <h1>{vrach.full_name}</h1>
      <p>{katalog(yazyk, vrach.position)}{vrach.category ? `, ${katalog(yazyk, vrach.category)} ${t('category')}` : ''}. {katalog(yazyk, vrach.otdelenie)}, {t('roomShort')} {vrach.kabinet || '—'}.</p>
      <p>{katalog(yazyk, vrach.profile)}</p>
      <h2>{t('nearest')}</h2>
      <div className="ryad">
        {sloty.slice(0, 8).map((s) => (
          <Link key={s.id} className="knopka-tihaya knopka-mal" to={`/zapisnapriem?vrach=${id}&slot=${s.id}`}>
            {data(s.slot_date)} {s.starts_at}
          </Link>
        ))}
        {!sloty.length && <p>{t('noSlots')}</p>}
      </div>
    </div>
  );
}
