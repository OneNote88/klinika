import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { data } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { proverka } from '../obshchee/proverka';
import { Oshibka } from '../obshchee/komponenty';

export function Audit() {
  const { user, t } = useKlinika();
  const [rows, setRows] = useState([]);
  const [object, setObject] = useState('');
  const [outcome, setOutcome] = useState('');
  const [who, setWho] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    const osh = proverka.obekt(object);
    if (osh) { setErr(osh); return; }
    setErr('');
    const q = new URLSearchParams();
    if (object) q.set('object', object);
    if (outcome) q.set('outcome', outcome);
    if (who) q.set('user', who);
    api(`/api/spravochniki/audit?${q}`).then(setRows).catch((e) => setErr(e.message));
  }, [object, outcome, who]);
  return (
    <div>
      <h1>{t('auditTitle')}</h1>
      <p className="tihiy">Кто изменил данные, когда, какое было значение и какое стало. Пароли и паспорт в журнал не пишутся.</p>
      <Oshibka text={err} />
      <div className="ryad">
        <input data-filtr maxLength={40} placeholder="Таблица, например appointments" value={object} onChange={(e) => setObject(e.target.value)} />
        <select value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          <option value="">Все действия</option>
          <option value="allowed">Допустимые</option>
          <option value="denied">Недопустимые</option>
        </select>
        <input data-filtr placeholder="Пользователь" value={who} onChange={(e) => setWho(e.target.value)} />
      </div>
      <table className="tablitsa">
        <thead><tr><th>Когда</th><th>Кто</th><th>Действие</th><th>Объект</th><th>Было</th><th>Стало</th></tr></thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id}>
              <td data-label="Когда">{data(a.happened_at, user?.settings?.date_format)}</td>
              <td data-label="Кто">{a.login || 'система'}</td>
              <td data-label="Действие">{a.outcome === 'denied' ? 'недопустимо' : 'допустимо'}: {a.action}</td>
              <td data-label="Объект">{a.object_type} #{a.object_id}</td>
              <td data-label="Было"><pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{JSON.stringify(a.old_value)?.slice(0, 180)}</pre></td>
              <td data-label="Стало"><pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{JSON.stringify(a.new_value)?.slice(0, 180)}</pre></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
