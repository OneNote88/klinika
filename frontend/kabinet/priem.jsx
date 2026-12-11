import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { data } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';
import { katalog } from '../obshchee/perevod';
import { estPravo } from '../obshchee/bloki';

export function Priem() {
  const { user, t, yazyk } = useKlinika();
  const [zapisi, setZapisi] = useState([]);
  const [q, setQ] = useState('');
  const [diag, setDiag] = useState([]);
  const [studies, setStudies] = useState([]);
  const [id, setId] = useState('');
  const [form, setForm] = useState({ complaints: '', exam: '', conclusion: '', recommendations: '', diagnoses: [], reason: '' });
  const [order, setOrder] = useState({ order_kind: 'lab', title: '', study_id: '', dosage: '', period_text: '' });
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [versii, setVersii] = useState([]);

  function zagruzit() {
    Promise.all([
      api('/api/zapisi?status=arrived&razmer=50'),
      api('/api/zapisi?status=in_progress&razmer=50'),
    ]).then(([a, b]) => {
      const map = new Map();
      [...a.rows, ...b.rows].forEach((row) => map.set(row.id, row));
      setZapisi([...map.values()]);
    }).catch((e) => setErr(e.message));
  }

  useEffect(() => {
    zagruzit();
    api('/api/spravochniki').then((d) => {
      setDiag(d.diagnoses || []);
      setStudies(d.studies || []);
    }).catch((e) => setErr(e.message));
  }, []);

  useEffect(() => {
    if (!id) { setVersii([]); return; }
    api(`/api/priem/${id}`).then(setVersii).catch(() => setVersii([]));
  }, [id]);

  async function podpis(e) {
    e.preventDefault();
    setErr('');
    setOk('');
    const osh = proverka.medzapis({ ...form, appointment_id: id }, versii.length > 0);
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/priem', {
        method: 'POST',
        body: { ...form, appointment_id: Number(id), diagnoses: form.diagnoses.map(Number) },
      });
      setOk('Версия медицинской записи подписана');
      setVersii(await api(`/api/priem/${id}`));
      zagruzit();
    } catch (ex) { setErr(ex.message); }
  }

  async function naznachit(e) {
    e.preventDefault();
    setErr('');
    setOk('');
    const osh = proverka.naznachenie({ ...order, appointment_id: id });
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/naznacheniya', {
        method: 'POST',
        body: {
          ...order,
          appointment_id: Number(id),
          study_id: order.order_kind === 'lab' && order.study_id ? Number(order.study_id) : null,
        },
      });
      setOk('Назначение создано');
      setOrder({ ...order, title: '', dosage: '', period_text: '' });
    } catch (ex) { setErr(ex.message); }
  }

  if (!user) return null;
  const chtenie = estPravo(user, 'records.read');
  const podpisPrava = estPravo(user, 'records.write');
  const naznachenie = estPravo(user, 'orders.create');
  return (
    <div>
      <h1>{t('visit')}</h1>
      <Oshibka text={err} />
      {ok && <p>{ok}</p>}
      <input data-filtr placeholder="Поиск по пациенту" value={q} onChange={(e) => setQ(e.target.value)} />
      <Pole label={t('patientOnVisit')}>
        <select value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">{t('choose')}</option>
          {zapisi.filter((z) => !q || String(z.pacient).toLowerCase().includes(q.toLowerCase())).map((z) => <option key={z.id} value={z.id}>{data(z.slot_date, user.settings.date_format)} {z.starts_at} · {z.pacient}</option>)}
        </select>
      </Pole>
      {!zapisi.length && <p className="tihiy">{t('noQueue')}</p>}
      {podpisPrava && <form className="panel" onSubmit={podpis}>
        <h2>{t('medicalNote')}</h2>
        <Pole label={t('complaints')}><textarea value={form.complaints} onChange={(e) => setForm({ ...form, complaints: e.target.value })} required /></Pole>
        <Pole label={t('exam')}><textarea value={form.exam} onChange={(e) => setForm({ ...form, exam: e.target.value })} /></Pole>
        <Pole label={t('conclusion')}><textarea value={form.conclusion} onChange={(e) => setForm({ ...form, conclusion: e.target.value })} required /></Pole>
        <Pole label={t('recommendations')}><textarea value={form.recommendations} onChange={(e) => setForm({ ...form, recommendations: e.target.value })} /></Pole>
        <Pole label={t('diagnoses')}>
          <select multiple value={form.diagnoses} onChange={(e) => setForm({ ...form, diagnoses: [...e.target.selectedOptions].map((o) => o.value) })}>
            {diag.map((d) => <option key={d.id} value={d.id}>{d.code} {d.name}</option>)}
          </select>
        </Pole>
        <Pole label={t('versionReason')}><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Pole>
        <button className="knopka" data-save type="submit" disabled={!id}>{t('signVersion')}</button>
      </form>}
      {chtenie && !!versii.length && (
        <div className="panel">
          {versii.map((v) => (
            <p key={v.id}><b>{t('version')} {v.version}.</b> {v.conclusion} {t('diagnosisWord')}: {v.diagnozy || '—'}</p>
          ))}
        </div>
      )}
      {naznachenie && <form className="panel" onSubmit={naznachit}>
        <h2>{t('orderTitle')}</h2>
        <Pole label={t('kind')}>
          <select value={order.order_kind} onChange={(e) => setOrder({ ...order, order_kind: e.target.value })}>
            <option value="lab">{t('study')}</option>
            <option value="procedure">{t('procedureOpt')}</option>
            <option value="treatment">{t('treatmentOpt')}</option>
            <option value="repeat">{t('repeatVisit')}</option>
          </select>
        </Pole>
        <Pole label={t('title')}><input value={order.title} onChange={(e) => setOrder({ ...order, title: e.target.value })} required /></Pole>
        {order.order_kind === 'lab' && (
          <Pole label={t('study')}>
            <select value={order.study_id} onChange={(e) => setOrder({ ...order, study_id: e.target.value, title: order.title || studies.find((s) => String(s.id) === e.target.value)?.name || '' })} required>
              <option value="">{t('choose')}</option>
              {studies.map((s) => <option key={s.id} value={s.id}>{katalog(yazyk, s.name)}{s.unit ? `, ${s.unit}` : ''}</option>)}
            </select>
          </Pole>
        )}
        <Pole label={t('dosage')}><input value={order.dosage} onChange={(e) => setOrder({ ...order, dosage: e.target.value })} /></Pole>
        <button className="knopka" type="submit" disabled={!id}>{t('assign')}</button>
      </form>}
    </div>
  );
}
