import { useKlinika } from '../obshchee/kontekst';
export function Oklinike() {
  const { t } = useKlinika();
  return (
    <div className="ramka sekciya">
      <h1>{t('about')}</h1>
      <div className="setka-2">
        <article className="panel">
          <p>{t('aboutP1')}</p>
          <p>{t('aboutP2')}</p>
        </article>
        <article className="panel">
          <h2>{t('fiveRoles')}</h2>
          <ul>
            <li>{t('role_admin')}</li>
            <li>{t('role_registrar')}</li>
            <li>{t('role_doctor')}</li>
            <li>{t('role_nurse')}</li>
            <li>{t('role_patient')}</li>
          </ul>
        </article>
      </div>
    </div>
  );
}
