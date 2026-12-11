import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { api } from '../obshchee/api';
import { Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';
import { estPravo } from '../obshchee/bloki';

export function Struktura() {
  const { user, t } = useKlinika();
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [ob, setOb] = useState([]);
  const [err, setErr] = useState('');
  const [dep, setDep] = useState({ name: '', profile: '' });
  const [room, setRoom] = useState({ department_id: '', number: '', room_type: 'Кабинет' });
  const [eq, setEq] = useState({ name: '', inventory_no: '', department_id: '', state: 'ok' });
  function zagruzit() {
    if (estPravo(user, 'departments.manage')) {
      api('/api/struktura/otdeleniya').then(setRows).catch((e) => setErr(e.message));
    } else {
      api('/api/publichnoe/otdeleniya').then(setRows).catch(() => setRows([]));
    }
    if (estPravo(user, 'equipment.manage')) {
      api('/api/struktura/oborudovanie').then(setOb).catch((e) => setErr(e.message));
    }
  }
  useEffect(() => { if (user) zagruzit(); }, [user]);
  const estOtdel = estPravo(user, 'departments.manage');
  const estOborud = estPravo(user, 'equipment.manage');
  return (
    <div>
      <h1>{t('structureTitle')}</h1>
      <input data-filtr placeholder="Фильтр по отделению" value={q} onChange={(e) => setQ(e.target.value)} />
      <Oshibka text={err} />
      {estOtdel && rows.filter((d) => !q || String(d.name).toLowerCase().includes(q.toLowerCase())).map((d) => (
        <article key={d.id} className="panel">
          <h2>{d.name}</h2>
          <p>{d.profile}</p>
          <p>{(d.rooms || []).map((r) => `каб. ${r.number} (${r.room_type})`).join(', ') || 'Кабинетов нет'}</p>
        </article>
      ))}
      {estOtdel && <form className="panel" onSubmit={async (e) => {
        e.preventDefault();
        const osh = proverka.otdelenie(dep);
        if (osh) { setErr(osh); return; }
        try { setErr(''); await api('/api/struktura/otdeleniya', { method: 'POST', body: dep }); zagruzit(); }
        catch (ex) { setErr(ex.message); }
      }}>
        <h2>Новое отделение</h2>
        <Pole label="Название"><input value={dep.name} maxLength={120} onChange={(e) => setDep({ ...dep, name: e.target.value })} required /></Pole>
        <Pole label="Профиль"><input value={dep.profile} maxLength={200} onChange={(e) => setDep({ ...dep, profile: e.target.value })} required /></Pole>
        <button className="knopka" type="submit">Добавить</button>
      </form>}
      {estOtdel && <form className="panel" onSubmit={async (e) => {
        e.preventDefault();
        const osh = proverka.kabinet(room);
        if (osh) { setErr(osh); return; }
        try { setErr(''); await api('/api/struktura/kabinety', { method: 'POST', body: { ...room, department_id: Number(room.department_id) } }); zagruzit(); }
        catch (ex) { setErr(ex.message); }
      }}>
        <h2>Кабинет</h2>
        <Pole label="Отделение">
          <select value={room.department_id} onChange={(e) => setRoom({ ...room, department_id: e.target.value })} required>
            <option value="">Выберите</option>
            {rows.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Pole>
        <Pole label="Номер"><input value={room.number} maxLength={20} onChange={(e) => setRoom({ ...room, number: e.target.value })} required /></Pole>
        <button className="knopka" type="submit">Добавить кабинет</button>
      </form>}
      {estOborud && <h2>Оборудование</h2>}
      {estOborud && <table className="tablitsa">
        <tbody>{ob.filter((o) => !q || `${o.name} ${o.otdelenie}`.toLowerCase().includes(q.toLowerCase())).map((o) => <tr key={o.id}><td data-label="Инв. номер">{o.inventory_no}</td><td data-label="Название">{o.name}</td><td data-label="Отделение">{o.otdelenie}</td><td data-label="Состояние">{o.state}</td></tr>)}</tbody>
      </table>}
      {estOborud && <form className="panel" onSubmit={async (e) => {
        e.preventDefault();
        const osh = proverka.oborudovanie(eq);
        if (osh) { setErr(osh); return; }
        try { setErr(''); await api('/api/struktura/oborudovanie', { method: 'POST', body: { ...eq, department_id: Number(eq.department_id) } }); zagruzit(); }
        catch (ex) { setErr(ex.message); }
      }}>
        <Pole label="Название"><input value={eq.name} maxLength={120} onChange={(e) => setEq({ ...eq, name: e.target.value })} required /></Pole>
        <Pole label="Инвентарный номер"><input value={eq.inventory_no} maxLength={40} onChange={(e) => setEq({ ...eq, inventory_no: e.target.value })} required /></Pole>
        <Pole label="Отделение">
          <select value={eq.department_id} onChange={(e) => setEq({ ...eq, department_id: e.target.value })} required>
            <option value="">Выберите</option>
            {rows.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </Pole>
        <button className="knopka" data-save type="submit">Поставить на учёт</button>
      </form>}
    </div>
  );
}
