import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { api } from '../obshchee/api';
import { Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';

export function Spravochniki() {
  const { t } = useKlinika();
  const [data, setData] = useState({ lookups: [], diagnoses: [] });
  const [err, setErr] = useState('');
  const [diag, setDiag] = useState({ code: '', name: '' });
  const [look, setLook] = useState({ kind: 'cancel_reason', code: '', name: '' });
  function zagruzit() { api('/api/spravochniki').then(setData).catch((e) => setErr(e.message)); }
  useEffect(() => { zagruzit(); }, []);
  return (
    <div>
      <h1>{t('dictionaries')}</h1>
      <p className="tihiy">Справочники ведёт врач. Изменение попадает в аудит.</p>
      <Oshibka text={err} />
      <h2>Диагнозы</h2>
      <ul>{data.diagnoses.map((d) => <li key={d.id}>{d.code} — {d.name}</li>)}</ul>
      <form className="panel" onSubmit={async (e) => {
        e.preventDefault();
        const osh = proverka.diagnoz(diag);
        if (osh) { setErr(osh); return; }
        try { setErr(''); await api('/api/spravochniki/diagnozy', { method: 'POST', body: { ...diag, code: diag.code.toUpperCase() } }); zagruzit(); }
        catch (ex) { setErr(ex.message); }
      }}>
        <Pole label="Код"><input value={diag.code} maxLength={8} placeholder="J06.9" onChange={(e) => setDiag({ ...diag, code: e.target.value })} required /></Pole>
        <Pole label="Название"><input value={diag.name} maxLength={200} onChange={(e) => setDiag({ ...diag, name: e.target.value })} required /></Pole>
        <button className="knopka" data-save type="submit">Добавить диагноз</button>
      </form>
      <form className="panel" onSubmit={async (e) => {
        e.preventDefault();
        const osh = proverka.spravochnik(look);
        if (osh) { setErr(osh); return; }
        try { setErr(''); await api('/api/spravochniki/lookups', { method: 'POST', body: look }); zagruzit(); }
        catch (ex) { setErr(ex.message); }
      }}>
        <h2>Причина отмены</h2>
        <Pole label="Код"><input value={look.code} maxLength={40} placeholder="otkaz" onChange={(e) => setLook({ ...look, code: e.target.value })} required /></Pole>
        <Pole label="Название"><input value={look.name} maxLength={120} onChange={(e) => setLook({ ...look, name: e.target.value })} required /></Pole>
        <button className="knopka" type="submit">Добавить</button>
      </form>
    </div>
  );
}
