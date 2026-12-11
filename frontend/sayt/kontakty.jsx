import { useKlinika } from '../obshchee/kontekst';
export function Kontakty() {
  const { t } = useKlinika();
  return (
    <div className="ramka sekciya">
      <h1>{t('contacts')}</h1>
      <div className="setka-2">
        <article className="panel">
          <p>{t('addressCity')}</p>
          <p>{t('phoneLabel')}: <a href="tel:+74950237038">+7 (495) 023-70-38</a></p>
          <p>{t('mailLabel')}: <a href="mailto:vip@yusupovs.com">vip@yusupovs.com</a></p>
          <p>{t('hospitalHours')}</p>
          <p><a href="https://yandex.ru/maps/?text=Москва%20Нагорная%20улица%2017к6" target="_blank" rel="noreferrer">{t('openMap')}</a></p>
        </article>
        <article className="panel">
          <h2>{t('fromMetro')}</h2>
          <p>{t('fromMetroBody')}</p>
        </article>
      </div>
    </div>
  );
}
