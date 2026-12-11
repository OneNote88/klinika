import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { api } from '../obshchee/api';
import { Oshibka } from '../obshchee/komponenty';
import { OKNA } from '../obshchee/bloki';
import { pravoName } from '../obshchee/perevod';

export function Roli() {
  const { t, yazyk, obnovit, soobshchit } = useKlinika();
  const [data, setData] = useState(null);
  const [role, setRole] = useState('');
  const [codes, setCodes] = useState([]);
  const [err, setErr] = useState('');
  const [str, setStr] = useState(0);
  useEffect(() => {
    api('/api/roli').then((d) => {
      setData(d);
      const first = d.roles[0];
      setRole(String(first.id));
      const ids = new Set(d.links.filter((l) => l.role_id === first.id).map((l) => l.permission_id));
      setCodes(d.permissions.filter((p) => ids.has(p.id)).map((p) => p.code));
    }).catch((e) => setErr(e.message));
  }, []);
  function vybrat(id) {
    setRole(String(id));
    const ids = new Set(data.links.filter((l) => l.role_id === id).map((l) => l.permission_id));
    setCodes(data.permissions.filter((p) => ids.has(p.id)).map((p) => p.code));
  }
  async function sohranit(next) {
    setErr('');
    await api(`/api/roli/${role}`, { method: 'PUT', body: { codes: next } });
    const d = await api('/api/roli');
    setData(d);
    await obnovit();
    soobshchit(t('rightsSaved'));
  }
  async function toggle(code) {
    const next = codes.includes(code) ? codes.filter((c) => c !== code) : [...codes, code];
    setCodes(next);
    try {
      await sohranit(next);
    } catch (e) {
      setCodes(codes);
      setErr(e.message);
    }
  }
  async function save() {
    try {
      await sohranit(codes);
    } catch (e) { setErr(e.message); }
  }
  if (!data) return <Oshibka text={err || t('loading')} />;
  return (
    <div>
      <h1>{t('roles')}</h1>
      <Oshibka text={err} />
      <div className="ryad">
        {data.roles.map((r) => <button key={r.id} className={String(r.id) === role ? 'knopka knopka-mal' : 'knopka-tihaya knopka-mal'} type="button" onClick={() => vybrat(r.id)}>{t(`role_${r.code}`)}</button>)}
      </div>
      <div className="panel prava">
        <p className="tihiy">{t('rightsHint')}</p>
        {OKNA.slice(str * 4, str * 4 + 4).map((okno) => (
          <div key={okno.path}>
            <h2>{t(okno.nameKey)}</h2>
            {okno.codes.map((code) => {
              const p = data.permissions.find((item) => item.code === code);
              if (!p) return null;
              return (
                <label key={p.code}>
                  <input type="checkbox" checked={codes.includes(p.code)} onChange={() => toggle(p.code)} />
                  <span>{pravoName(yazyk, p.code, p.name)}</span>
                </label>
              );
            })}
          </div>
        ))}
        <div className="ryad">
          <button className="knopka-tihaya knopka-mal" type="button" disabled={str === 0} onClick={() => setStr(str - 1)}>Назад</button>
          <span>{str + 1} / {Math.ceil(OKNA.length / 4)}</span>
          <button className="knopka-tihaya knopka-mal" type="button" disabled={(str + 1) * 4 >= OKNA.length} onClick={() => setStr(str + 1)}>Дальше</button>
        </div>
        <button className="knopka" data-save type="button" onClick={save}>{t('saveMatrix')}</button>
      </div>
    </div>
  );
}
