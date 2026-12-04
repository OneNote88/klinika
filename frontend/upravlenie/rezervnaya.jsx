import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { api } from '../obshchee/api';
import { Oshibka } from '../obshchee/komponenty';

export function Rezervnaya() {
  const { t } = useKlinika();
  const [files, setFiles] = useState([]);
  const [err, setErr] = useState('');
  const [otchet, setOtchet] = useState(null);
  function zagruzit() { api('/api/rezervnaya').then(setFiles).catch((e) => setErr(e.message)); }
  useEffect(() => { zagruzit(); }, []);
  return (
    <div>
      <h1>{t('backups')}</h1>
      <p className="tihiy">Полная копия и проверка восстановления: в базу временно пишется маркер, затем копия возвращается, маркер исчезает.</p>
      <Oshibka text={err} />
      <div className="ryad">
        <button className="knopka" type="button" onClick={async () => { await api('/api/rezervnaya', { method: 'POST' }); zagruzit(); }}>Снять копию</button>
        <button className="knopka-tihaya" type="button" onClick={async () => {
          try { setOtchet(await api('/api/rezervnaya/proverit', { method: 'POST' })); }
          catch (e) { setErr(e.message); }
        }}>Проверить восстановление</button>
      </div>
      {otchet && <p>{otchet.celostnost ? 'Целостность подтверждена: маркер удалён восстановлением, связи на месте.' : 'Проверка не сошлась.'}</p>}
      <table className="tablitsa">
        <tbody>
          {files.map((f) => (
            <tr key={f.file}>
              <td>{f.file}</td>
              <td>{f.razmer} байт</td>
              <td><button className="knopka-mal knopka-tihaya" type="button" onClick={() => api('/api/rezervnaya/vosstanovit', { method: 'POST', body: { file: f.file } }).then(() => setErr('')).catch((e) => setErr(e.message))}>Восстановить</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
