import { useEffect, useState } from 'react';
import { useKlinika } from '../obshchee/kontekst';
import { api } from '../obshchee/api';
import { Oshibka } from '../obshchee/komponenty';
import { OKNA } from '../obshchee/bloki';

export function Roli() {
  const { t, obnovit, soobshchit } = useKlinika();
  const [data, setData] = useState(null);
  const [role, setRole] = useState('');
  const [codes, setCodes] = useState([]);
  const [err, setErr] = useState('');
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
    soobshchit('Право сохранено. Раздел окна скрыт, кнопка исчезает, только если в окне не осталось доступных прав');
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
  if (!data) return <Oshibka text={err || 'Загрузка'} />;
  return (
    <div>
      <h1>{t('roles')}</h1>
      <Oshibka text={err} />
      <div className="ryad">
        {data.roles.map((r) => <button key={r.id} className={String(r.id) === role ? 'knopka knopka-mal' : 'knopka-tihaya knopka-mal'} type="button" onClick={() => vybrat(r.id)}>{r.name}</button>)}
      </div>
      <div className="panel prava">
        <p className="tihiy">Галочка скрывает раздел внутри окна. Кнопка этого окна пропадает, только если сняты все его права.</p>
        {OKNA.map((okno) => (
          <div key={okno.path}>
            <h2>{okno.name}</h2>
            {okno.codes.map((code) => {
              const p = data.permissions.find((item) => item.code === code);
              if (!p) return null;
              return (
                <label key={p.code}>
                  <input type="checkbox" checked={codes.includes(p.code)} onChange={() => toggle(p.code)} />
                  <span>{p.name}</span>
                </label>
              );
            })}
          </div>
        ))}
        <button className="knopka" data-save type="button" onClick={save}>Сохранить матрицу</button>
      </div>
    </div>
  );
}
