import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { KnopkiIzCsv } from '../obshchee/vygruzka';
import { proverka } from '../obshchee/proverka';
import { statusName } from '../obshchee/perevod';
import { data } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { Metka, Oshibka, Pole } from '../obshchee/komponenty';

export function Zapisi() {
  const { user, t, yazyk } = useKlinika();
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const [err, setErr] = useState('');
  const [reason, setReason] = useState('Отказ пациента');
  const [slot, setSlot] = useState('');
  const [svobodnye, setSvobodnye] = useState([]);

  function zagruzit() {
    const q = new URLSearchParams({ razmer: '50' });
    if (status) q.set('status', status);
    api(`/api/zapisi?${q}`).then((d) => setRows(d.rows)).catch((e) => setErr(e.message));
  }
  useEffect(() => { if (user) zagruzit(); }, [user, status]);
  useEffect(() => { api('/api/publichnoe/sloty').then(setSvobodnye).catch(() => {}); }, []);

  async function smena(id, st) {
    setErr('');
    if (st === 'cancelled') {
      const osh = proverka.otmena(reason);
      if (osh) { setErr(osh); return; }
    }
    try {
      await api(`/api/zapisi/${id}/status`, { method: 'POST', body: { status: st, reason } });
      zagruzit();
    } catch (e) { setErr(e.message); }
  }
  async function perenos(id) {
    setErr('');
    const osh = proverka.perenos(slot);
    if (osh) { setErr(osh); return; }
    try {
      await api(`/api/zapisi/${id}/perenos`, { method: 'POST', body: { slot_id: Number(slot) } });
      zagruzit();
    } catch (e) { setErr(e.message); }
  }

  if (!user) return null;
  const fmt = user.settings?.date_format;
  return (
    <div>
      <div className="ryad" style={{ justifyContent: 'space-between' }}>
        <h1>{t('appointments')}</h1>
        {user.permissions.includes('export.run') && <KnopkiIzCsv put="/api/eksport/zapisi.csv" imya="zapisi" onOshibka={setErr} />}
      </div>
      <Pole label="Фильтр статуса">
        <select data-filtr value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Все</option>
          {['planned', 'confirmed', 'arrived', 'in_progress', 'completed', 'cancelled', 'noshow'].map((s) => <option key={s} value={s}>{statusName(yazyk, s)}</option>)}
        </select>
      </Pole>
      <Oshibka text={err} />
      {(user.role === 'registrar' || user.role === 'patient') && (
        <div className="panel">
          <Pole label="Причина отмены или возврата">
            <input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Pole>
          <Pole label="Новый слот для переноса">
            <select value={slot} onChange={(e) => setSlot(e.target.value)}>
              <option value="">Выберите</option>
              {svobodnye.map((s) => <option key={s.id} value={s.id}>{data(s.slot_date, fmt)} {s.starts_at} {s.vrach}</option>)}
            </select>
          </Pole>
        </div>
      )}
      <table className="tablitsa">
        <thead><tr><th>Когда</th><th>Пациент</th><th>Врач</th><th>Услуга</th><th>Статус</th><th></th></tr></thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id}>
              <td data-label="Когда">{data(a.slot_date, fmt)} {a.starts_at}</td>
              <td data-label="Пациент">{a.pacient}</td>
              <td data-label="Врач">{a.vrach}</td>
              <td data-label="Услуга">{a.usluga}</td>
              <td data-label="Статус"><Metka kod={a.status} /></td>
              <td className="yacheyka-knopka">
                {user.role === 'registrar' && a.status === 'planned' && <button className="knopka-mal knopka" type="button" onClick={() => smena(a.id, 'confirmed')}>Подтвердить</button>}
                {user.role === 'registrar' && ['planned', 'confirmed'].includes(a.status) && <button className="knopka-mal knopka" type="button" onClick={() => smena(a.id, 'arrived')}>Прибыл</button>}
                {user.role === 'registrar' && ['planned', 'confirmed'].includes(a.status) && <button className="knopka-mal knopka-tihaya" type="button" onClick={() => smena(a.id, 'noshow')}>Неявка</button>}
                {(user.role === 'registrar' || user.role === 'patient') && ['planned', 'confirmed'].includes(a.status) && <button className="knopka-mal knopka-tihaya" type="button" onClick={() => smena(a.id, 'cancelled')}>Отменить</button>}
                {(user.role === 'registrar' || user.role === 'patient') && ['planned', 'confirmed'].includes(a.status) && <button className="knopka-mal knopka-tihaya" type="button" onClick={() => perenos(a.id)}>Перенести</button>}
                {user.role === 'doctor' && a.status === 'in_progress' && <button className="knopka-mal knopka" type="button" onClick={() => smena(a.id, 'completed')}>Завершить</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
