import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../obshchee/api';
import { data } from '../obshchee/format';
import { katalog } from '../obshchee/perevod';
import { useKlinika } from '../obshchee/kontekst';
import { Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';

export function Zapisnapriem() {
  const { user, t, yazyk } = useKlinika();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [otdeleniya, setOtdeleniya] = useState([]);
  const [vrachi, setVrachi] = useState([]);
  const [uslugi, setUslugi] = useState([]);
  const [sloty, setSloty] = useState([]);
  const [pacienty, setPacienty] = useState([]);
  const [otd, setOtd] = useState('');
  const [vrach, setVrach] = useState(params.get('vrach') || '');
  const [den, setDen] = useState('');
  const [slot, setSlot] = useState(params.get('slot') || '');
  const [usluga, setUsluga] = useState('');
  const [patientId, setPatientId] = useState('');
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => { api('/api/publichnoe/otdeleniya').then(setOtdeleniya); }, []);
  useEffect(() => { api(`/api/publichnoe/vrachi${otd ? `?otdelenie=${otd}` : ''}`).then(setVrachi); }, [otd]);
  useEffect(() => {
    if (!den) { setSloty([]); return; }
    const q = new URLSearchParams({ data: den });
    if (vrach) q.set('vrach', vrach);
    if (otd) q.set('otdelenie', otd);
    api(`/api/publichnoe/sloty?${q}`).then(setSloty);
  }, [vrach, otd, den]);
  useEffect(() => {
    const vrachOtdel = vrachi.find((item) => String(item.id) === String(vrach))?.department_id;
    const q = vrachOtdel || otd;
    api(`/api/publichnoe/uslugi${q ? `?otdelenie=${q}` : ''}`).then(setUslugi);
  }, [vrach, otd, vrachi]);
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
      setOk(`${t('appointmentCreated')} №${id.id}`);
    } catch (ex) { setErr(ex.message); }
  }

  return (
    <div className="ramka sekciya" style={{ maxWidth: 760 }}>
      <h1>{t('bookVisit')}</h1>
      <form className="panel" onSubmit={submit}>
        <div className="shagi">
          <span className="shag seychas">{t('stepDate')}</span>
          <span className="shag seychas">{t('stepSlot')}</span>
          <span className="shag seychas">{t('stepService')}</span>
        </div>
        <Oshibka text={err} />
        {ok && <p>{ok}</p>}
        <Pole label={t('date')}>
          <input type="date" value={den} min={new Date().toISOString().slice(0, 10)} onChange={(e) => { setDen(e.target.value); setSlot(''); }} required />
        </Pole>
        <Pole label={t('department')}>
          <select value={otd} onChange={(e) => { setOtd(e.target.value); setSlot(''); }}>
            <option value="">{t('all')}</option>
            {otdeleniya.map((o) => <option key={o.id} value={o.id}>{katalog(yazyk, o.name)}</option>)}
          </select>
        </Pole>
        <Pole label={t('doctor')}>
          <select value={vrach} onChange={(e) => { setVrach(e.target.value); setSlot(''); }}>
            <option value="">{t('allOnDate')}</option>
            {vrachi.map((v) => <option key={v.id} value={v.id}>{v.full_name} · {katalog(yazyk, v.specialnost)}</option>)}
          </select>
        </Pole>
        {!den && <p className="tihiy">{t('pickDateFirst')}</p>}
        {den && (
          <div className="pole">
            <span>{t('slotsOn')} {data(den)}</span>
            {!sloty.length && <p className="tihiy">{t('noSlotsDate')}</p>}
            <div className="ryad">
              {sloty.map((s) => (
                <button
                  key={s.id}
                  className={String(slot) === String(s.id) ? 'knopka knopka-mal' : 'knopka-tihaya knopka-mal'}
                  type="button"
                  onClick={() => setSlot(String(s.id))}
                >
                  {s.starts_at} · {s.vrach} · {katalog(yazyk, s.otdelenie)}
                </button>
              ))}
            </div>
          </div>
        )}
        <Pole label={t('service')}>
          <select value={usluga} onChange={(e) => setUsluga(e.target.value)} required>
            <option value="">{t('choose')}</option>
            {uslugi.filter((s) => {
              const okno = sloty.find((item) => String(item.id) === String(slot));
              return !okno || Number(s.department_id) === Number(okno.department_id);
            }).map((s) => <option key={s.id} value={s.id}>{katalog(yazyk, s.name)} · {s.price} ₽</option>)}
          </select>
        </Pole>
        {user?.role === 'registrar' && (
          <Pole label={t('patient')}>
            <select value={patientId} onChange={(e) => setPatientId(e.target.value)} required>
              <option value="">{t('choose')}</option>
              {pacienty.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </select>
          </Pole>
        )}
        <Pole label={t('comment')}><textarea value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} /></Pole>
        {!user && <p>{t('signInToBook')} <button className="knopka-mal knopka" type="button" onClick={() => nav('/vhod')}>{t('signin')}</button> {t('orRegister')}</p>}
        <button className="knopka" data-save type="submit">{t('createRecord')}</button>
      </form>
    </div>
  );
}
