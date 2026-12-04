import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../obshchee/api';
import { data } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';

export function Zapisnapriem() {
  const { user, t } = useKlinika();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [otdeleniya, setOtdeleniya] = useState([]);
  const [vrachi, setVrachi] = useState([]);
  const [uslugi, setUslugi] = useState([]);
  const [sloty, setSloty] = useState([]);
  const [pacienty, setPacienty] = useState([]);
  const [otd, setOtd] = useState('');
  const [vrach, setVrach] = useState(params.get('vrach') || '');
  const [slot, setSlot] = useState(params.get('slot') || '');
  const [usluga, setUsluga] = useState('');
  const [patientId, setPatientId] = useState('');
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => { api('/api/publichnoe/otdeleniya').then(setOtdeleniya); }, []);
  useEffect(() => { api(`/api/publichnoe/vrachi${otd ? `?otdelenie=${otd}` : ''}`).then(setVrachi); }, [otd]);
  useEffect(() => {
    const q = new URLSearchParams();
    if (vrach) q.set('vrach', vrach);
    if (otd) q.set('otdelenie', otd);
    api(`/api/publichnoe/sloty?${q}`).then(setSloty);
    api(`/api/publichnoe/uslugi${otd ? `?otdelenie=${otd}` : ''}`).then(setUslugi);
  }, [vrach, otd]);
  useEffect(() => {
    if (user?.role === 'registrar') api('/api/pacienty?razmer=50').then((d) => setPacienty(d.rows)).catch(() => {});
    if (user?.role === 'patient') setPatientId(String(user.patient_id));
  }, [user]);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    if (!user) { nav('/vhod'); return; }
    const osh = proverka.zapis({ patient_id: patientId, slot_id: slot, service_id: usluga, comment }, user.role);
    if (osh) { setErr(osh); return; }
    try {
      const id = await api('/api/zapisi', {
        method: 'POST',
        body: { patient_id: Number(patientId), slot_id: Number(slot), service_id: Number(usluga), comment },
      });
      setOk(`Запись №${id.id} создана`);
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div className="ramka sekciya" style={{ maxWidth: 760 }}>
      <h1>{t('bookVisit')}</h1>
      <form className="panel" onSubmit={submit}>
        <div className="shagi">
          <span className="shag seychas">1. Специальность</span>
          <span className="shag seychas">2. Врач и время</span>
          <span className="shag seychas">3. Услуга</span>
        </div>
        <Oshibka text={err} />
        {ok && <p>{ok}</p>}
        <Pole label="Отделение">
          <select value={otd} onChange={(e) => setOtd(e.target.value)}>
            <option value="">Все</option>
            {otdeleniya.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </Pole>
        <Pole label="Врач">
          <select value={vrach} onChange={(e) => setVrach(e.target.value)} required>
            <option value="">Выберите</option>
            {vrachi.map((v) => <option key={v.id} value={v.id}>{v.full_name} · {v.specialnost}</option>)}
          </select>
        </Pole>
        <Pole label="Свободное время">
          <select data-filtr value={slot} onChange={(e) => setSlot(e.target.value)} required>
            <option value="">Выберите слот</option>
            {sloty.map((s) => <option key={s.id} value={s.id}>{data(s.slot_date)} {s.starts_at} · {s.vrach}</option>)}
          </select>
        </Pole>
        <Pole label="Услуга">
          <select value={usluga} onChange={(e) => setUsluga(e.target.value)} required>
            <option value="">Выберите</option>
            {uslugi.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.price} ₽</option>)}
          </select>
        </Pole>
        {user?.role === 'registrar' && (
          <Pole label="Пациент">
            <select value={patientId} onChange={(e) => setPatientId(e.target.value)} required>
              <option value="">Выберите</option>
              {pacienty.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </select>
          </Pole>
        )}
        <Pole label="Комментарий"><textarea value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} /></Pole>
        {!user && <p>Чтобы подтвердить запись, <button className="knopka-mal knopka" type="button" onClick={() => nav('/vhod')}>войдите</button> или зарегистрируйтесь.</p>}
        <button className="knopka" data-save type="submit">Создать запись</button>
      </form>
    </div>
  );
}
