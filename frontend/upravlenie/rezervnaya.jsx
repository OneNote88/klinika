import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { api, skachat } from '../obshchee/api';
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
      <p className="tihiy">Копия хранится в базе и не пропадает при перезапуске сервера. Восстановление возвращает пациентов, визиты, счета и версии медицинских записей к моменту снятия. Проверка пишет временную строку и тут же возвращает прежние данные.</p>
      <Oshibka text={err} />
      <div className="ryad">
        <button className="knopka" type="button" onClick={async () => { await api('/api/rezervnaya', { method: 'POST' }); zagruzit(); }}>Снять копию</button>
        <button className="knopka-tihaya" type="button" onClick={async () => {
          try { setOtchet(await api('/api/rezervnaya/proverit', { method: 'POST' })); }
          catch (e) { setErr(e.message); }
        }}>Проверить восстановление</button>
      </div>
      {otchet && <p>{otchet.tekst || (otchet.celostnost ? 'Целостность подтверждена: маркер удалён восстановлением, связи и версии на месте.' : 'Проверка не сошлась.')}</p>}
      <table className="tablitsa">
        <tbody>
          {files.map((f) => (
            <tr key={f.file}>
              <td data-label="Файл">{f.file}</td>
              <td data-label="Размер">{f.razmer} байт</td>
              <td className="yacheyka-knopka">
                <button className="knopka-mal knopka-tihaya" type="button" onClick={() => skachat(`/api/rezervnaya/csv?file=${encodeURIComponent(f.file)}`, f.file.replace(/\.json$/, '.csv')).catch((e) => setErr(e.message))}>CSV</button>
                <button className="knopka-mal knopka-tihaya" type="button" onClick={async () => {
                  try { await api('/api/rezervnaya', { method: 'DELETE', body: { file: f.file } }); zagruzit(); }
                  catch (e) { setErr(e.message); }
                }}>Удалить</button>
                <button className="knopka-mal knopka-tihaya" type="button" onClick={async () => {
                try {
                  const otvet = await api('/api/rezervnaya/vosstanovit', { method: 'POST', body: { file: f.file } });
                  setErr('');
                  setOtchet({ celostnost: true, tekst: otvet.soobshenie });
                  try { setFiles(await api('/api/rezervnaya')); } catch { /* сессия из старой копии могла закончиться */ }
                } catch (e) { setErr(e.message); }
              }}>Восстановить</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
