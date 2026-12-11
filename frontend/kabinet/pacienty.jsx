import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../obshchee/api';
import { KnopkiIzCsv } from '../obshchee/vygruzka';
import { proverka } from '../obshchee/proverka';
import { data } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { Oshibka, Pole, Telefon } from '../obshchee/komponenty';
import { estPravo } from '../obshchee/bloki';

export function Pacienty() {
  const { user, soobshchit, t } = useKlinika();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('full_name');
  const [pol, setPol] = useState('');
  const [page, setPage] = useState(1);
  const [dataRows, setData] = useState({ rows: [], total: 0, limit: 10 });
  const [form, setForm] = useState({ full_name: '', birth_date: '', sex: 'm', phone: '', email: '', address: '', consent: true });
  const [err, setErr] = useState('');
  const fmt = user?.settings?.date_format;

  function zagruzit(p = page) {
    if (!user?.permissions.includes('patients.read')) return;
    const qs = new URLSearchParams({ q, sort, stranica: String(p), razmer: String(user?.settings?.page_size || 10) });
    api(`/api/pacienty?${qs}`).then(setData).catch((e) => setErr(e.message));
  }
  useEffect(() => { if (user?.permissions.includes('patients.read')) zagruzit(1); }, [user, q, sort]);

  async function sozdat(e) {
    e.preventDefault();
    setErr('');
    const osh = proverka.pacient(form);
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/pacienty', { method: 'POST', body: form });
      soobshchit(t('patientSaved'));
      zagruzit(1);
    } catch (ex) { setErr(ex.message); }
  }

  async function filtr() {
    const filters = [...(user.settings.saved_filters || []), { name: q || 'пациенты', page: 'pacienty', query: { q, sort } }];
    await api('/api/nastroyki', { method: 'PATCH', body: { saved_filters: filters } });
    soobshchit(t('filterSaved'));
  }

  if (!user) return null;
  const spisok = estPravo(user, 'patients.read');
  const registraciya = estPravo(user, 'patients.write');
  return (
    <div>
      <div className="ryad" style={{ justifyContent: 'space-between' }}>
        <h1>{t('patients')}</h1>
        {user.permissions.includes('export.run') && <KnopkiIzCsv put="/api/eksport/pacienty.csv" imya="pacienty" onOshibka={setErr} />}
      </div>
      <Oshibka text={err} />
      {spisok && <>
      <div className="ryad">
        <input data-filtr placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={pol} onChange={(e) => setPol(e.target.value)}>
          <option value="">Любой пол</option>
          <option value="m">Мужской</option>
          <option value="f">Женский</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="full_name">{t('byName')}</option>
          <option value="birth_date">{t('byBirth')}</option>
        </select>
        <button className="knopka-tihaya" type="button" onClick={filtr}>{t('saveFilter')}</button>
      </div>
      {(Array.isArray(user.settings?.saved_filters) ? user.settings.saved_filters : []).filter((f) => f.page === 'pacienty').map((f) => (
        <button key={f.name} className="knopka-mal knopka-tihaya" type="button" onClick={() => { setQ(f.query.q || ''); setSort(f.query.sort || 'full_name'); }}>{f.name}</button>
      ))}
      <table className="tablitsa">
        <thead><tr><th>{t('fullName')}</th><th>{t('birth')}</th><th>{t('phone')}</th><th>{t('passport')}</th></tr></thead>
        <tbody>
          {dataRows.rows.filter((p) => !pol || p.sex === pol).map((p) => (
            <tr key={p.id}>
              <td data-label={t('fullName')}><Link to={`/pacienty/${p.id}`}>{p.full_name}</Link></td>
              <td data-label={t('birth')}>{data(p.birth_date, fmt)}</td>
              <td data-label={t('phone')}>{p.phone}</td>
              <td data-label={t('passport')}>{p.passport_mask || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="ryad">
        <button className="knopka-tihaya knopka-mal" type="button" disabled={page <= 1} onClick={() => { setPage(page - 1); zagruzit(page - 1); }}>{t('back')}</button>
        <span>{page} / {Math.max(1, Math.ceil(dataRows.total / dataRows.limit))}</span>
        <button className="knopka-tihaya knopka-mal" type="button" disabled={page >= Math.max(1, Math.ceil(dataRows.total / dataRows.limit))} onClick={() => { setPage(page + 1); zagruzit(page + 1); }}>{t('next')}</button>
      </div>
      </>}
      {registraciya && (
        <form className="panel" onSubmit={sozdat} style={{ marginTop: 16 }}>
          <h2>{t('newPatient')}</h2>
          <Pole label={t('fullName')}><input value={form.full_name} maxLength={120} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></Pole>
          <Pole label={t('birthDate')}><input type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} required /></Pole>
          <Pole label={t('sex')}><select value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })}><option value="m">{t('male')}</option><option value="f">{t('female')}</option></select></Pole>
          <Pole label={t('phone')}><Telefon value={form.phone} onChange={(phone) => setForm({ ...form, phone })} /></Pole>
          <Pole label={t('mail')}><input value={form.email} maxLength={120} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Pole>
          <Pole label={t('address')}><input value={form.address} maxLength={300} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Pole>
          <button className="knopka" data-save type="submit">{t('registerBtn')}</button>
        </form>
      )}
    </div>
  );
}
