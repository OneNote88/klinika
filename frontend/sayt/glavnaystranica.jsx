import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useKlinika } from '../obshchee/kontekst';
import { api } from '../obshchee/api';

export function Glavnaystranica() {
  const { t } = useKlinika();
  const [vrachi, setVrachi] = useState([]);
  const [otdeleniya, setOtdeleniya] = useState([]);
  useEffect(() => {
    api('/api/publichnoe/vrachi').then(setVrachi).catch(() => {});
    api('/api/publichnoe/otdeleniya').then(setOtdeleniya).catch(() => {});
  }, []);
  return (
    <div className="ramka">
      <section className="geroy">
        <div>
          <h1>{t('homeTitle')}</h1>
          <p>{t('homeLead')}</p>
          <div className="ryad">
            <Link className="knopka" to="/zapisnapriem">{t('bookVisit')}</Link>
            <Link className="knopka-tihaya" to="/vrachi">{t('doctors')}</Link>
          </div>
        </div>
        <aside className="geroy-kartochka">
          <h2>{t('howToGet')}</h2>
          <p>ул. Нагорная, д. 17, корп. 6</p>
          <p>{t('metro')}</p>
          <p>{t('inpatient')}</p>
          <p><a href="tel:+74950237038">+7 (495) 023-70-38</a></p>
        </aside>
      </section>
      <section className="sekciya">
        <h2>{t('departments')}</h2>
        <div className="setka">
          {otdeleniya.map((o) => (
            <article className="kartochka" key={o.id}>
              <h3>{o.name}</h3>
              <p>{o.profile}</p>
              <p className="tihiy">Врачей в расписании: {o.vrachey}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="sekciya">
        <div className="ryad" style={{ justifyContent: 'space-between' }}>
          <h2>{t('doctors')}</h2>
          <Link to="/vrachi">{t('allDoctors')}</Link>
        </div>
        <div className="setka">
          {vrachi.map((v) => (
            <article className="kartochka" key={v.id}>
              <h3>{v.full_name}</h3>
              <p>{v.position}{v.category ? `, ${v.category.toLowerCase()} категория` : ''}</p>
              <p className="tihiy">{v.otdelenie}{v.kabinet ? `, каб. ${v.kabinet}` : ''}</p>
              <Link to={`/zapisnapriem?vrach=${v.id}`}>Записаться</Link>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
