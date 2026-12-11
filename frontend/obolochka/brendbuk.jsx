import { useKlinika } from '../obshchee/kontekst';
import { hotkeyName } from '../obshchee/perevod';
import { KLAVISHI } from '../obshchee/goryachie';

const CVETA = [
  ['colorBg', 'var(--fon)'],
  ['colorPaper', 'var(--bumaga)'],
  ['colorAccent', '#7a2436'],
  ['colorText', 'var(--tekst)'],
  ['colorMuted', 'var(--tihiy)'],
  ['colorLine', 'var(--liniya)'],
];

export function Brendbuk() {
  const { t, yazyk } = useKlinika();
  return (
    <div className="ramka sekciya">
      <h1>{t('styleTitle')}</h1>
      <div className="setka">
        <article className="panel">
          <h2>{t('palette')}</h2>
          <div className="palitra">
            {CVETA.map(([key, cvet]) => (
              <div key={key}>
                <div className="obrazec" style={{ background: cvet }} />
                <div className="tihiy">{t(key)}</div>
              </div>
            ))}
          </div>
        </article>
        <article className="panel">
          <h2>{t('fonts')}</h2>
          <p>Manrope</p>
        </article>
        <article className="panel">
          <h2>{t('grid12')}</h2>
          <div className="setka-brend">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>
          <p className="tihiy">8 px</p>
        </article>
      </div>
      <article className="panel">
        <h2>{t('icons')}</h2>
        <div className="ryad">
          <button className="knopka" type="button">{t('primaryAction')}</button>
          <button className="knopka-tihaya" type="button">{t('secondaryAction')}</button>
          <span className="metka">{t('statusWord')}</span>
        </div>
      </article>
      <article className="panel">
        <h2>{t('hotkeys')}</h2>
        <table className="tablitsa">
          <tbody>{KLAVISHI.map(([k, key]) => <tr key={k}><td data-label={t('keysButton')}>{k}</td><td data-label={t('hotkeys')}>{hotkeyName(yazyk, key)}</td></tr>)}</tbody>
        </table>
      </article>
    </div>
  );
}
