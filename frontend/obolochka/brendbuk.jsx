import { useKlinika } from '../obshchee/kontekst';
import { hotkeyName } from '../obshchee/perevod';
import { KLAVISHI } from '../obshchee/goryachie';

const CVETA = [
  ['Фон', 'var(--fon)'],
  ['Бумага', 'var(--bumaga)'],
  ['Акцент', '#7a2436'],
  ['Текст', 'var(--tekst)'],
  ['Тихий', 'var(--tihiy)'],
  ['Линия', 'var(--liniya)'],
];

export function Brendbuk() {
  const { t, yazyk } = useKlinika();
  return (
    <div className="ramka sekciya">
      <h1>{t('styleTitle')}</h1>
      <div className="setka">
        <article className="panel">
          <h2>Палитра</h2>
          <div className="palitra">
            {CVETA.map(([name, cvet]) => (
              <div key={name}>
                <div className="obrazec" style={{ background: cvet }} />
                <div className="tihiy">{name}</div>
              </div>
            ))}
          </div>
        </article>
        <article className="panel">
          <h2>Шрифты</h2>
          <p>Manrope</p>
        </article>
        <article className="panel">
          <h2>Сетка из 12 колонок</h2>
          <div className="setka-brend">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>
          <p className="tihiy">8 px</p>
        </article>
      </div>
      <article className="panel">
        <h2>Иконки-кнопки</h2>
        <div className="ryad">
          <button className="knopka" type="button">Основное действие</button>
          <button className="knopka-tihaya" type="button">Второе действие</button>
          <span className="metka">Статус</span>
        </div>
      </article>
      <article className="panel">
        <h2>{t('hotkeys')}</h2>
        <table className="tablitsa">
          <tbody>{KLAVISHI.map(([k, key]) => <tr key={k}><td data-label="Клавиша">{k}</td><td data-label="Действие">{hotkeyName(yazyk, key)}</td></tr>)}</tbody>
        </table>
      </article>
    </div>
  );
}
