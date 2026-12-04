import { useKlinika } from '../obshchee/kontekst';
export function Kontakty() {
  const { t } = useKlinika();
  return (
    <div className="ramka sekciya">
      <h1>{t('contacts')}</h1>
      <div className="setka-2">
        <article className="panel">
          <p>г. Москва, ул. Нагорная, д. 17, корп. 6</p>
          <p>Телефон: <a href="tel:+74950237038">+7 (495) 023-70-38</a></p>
          <p>Почта: <a href="mailto:vip@yusupovs.com">vip@yusupovs.com</a></p>
          <p>Госпитализация и стационар — круглосуточно. Амбулаторная запись — по расписанию врачей.</p>
          <p><a href="https://yandex.ru/maps/?text=Москва%20Нагорная%20улица%2017к6" target="_blank" rel="noreferrer">Открыть карту</a></p>
        </article>
        <article className="panel">
          <h2>От метро</h2>
          <p>м. Нагорная, последний вагон из центра. Далее по Электролитному проезду и улице Ремизова, вход со стороны Ремизова.</p>
        </article>
      </div>
    </div>
  );
}
