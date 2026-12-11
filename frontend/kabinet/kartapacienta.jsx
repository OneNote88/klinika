import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../obshchee/api';
import { data } from '../obshchee/format';
import { useKlinika } from '../obshchee/kontekst';
import { Oshibka, Pole, Telefon } from '../obshchee/komponenty';
import { maskTelefon, proverka } from '../obshchee/proverka';
import { estPravo } from '../obshchee/bloki';

export function Kartapacienta() {
  const { id } = useParams();
  const { user, t } = useKlinika();
  const [p, setP] = useState(null);
  const [err, setErr] = useState('');
  const [pasport, setPasport] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [dogovory, setDogovory] = useState([]);
  const [dogovor, setDogovor] = useState({ insurer: '', tariff: 'Базовый', valid_from: '', valid_to: '' });
  function zagruzitDogovory() {
    api(`/api/spravochniki/dogovory?patient_id=${id}`).then(setDogovory).catch(() => setDogovory([]));
  }
  useEffect(() => {
    api(`/api/pacienty/${id}`).then((row) => { setP(row); setPhone(maskTelefon(row.phone || '')); setEmail(row.email || ''); setAddress(row.address || ''); }).catch((e) => setErr(e.message));
    zagruzitDogovory();
  }, [id]);
  async function save(e) {
    e.preventDefault();
    const osh = proverka.kontakty({ phone, email, address });
    if (osh) { setErr(osh); return; }
    try {
      await api(`/api/pacienty/${id}`, { method: 'PATCH', body: { phone, address, email } });
      setErr('');
    } catch (ex) { setErr(ex.message); }
  }
  if (err && !p) return <Oshibka text={err} />;
  if (!p) return <p>Загрузка…</p>;
  return (
    <div className="panel">
      <h1>{p.full_name}</h1>
      <p>Дата рождения: {data(p.birth_date, user?.settings?.date_format)}</p>
      <p>Полис: {p.policy_number || '—'}</p>
      <p>Паспорт: {p.passport_mask || 'не указан'}</p>
      {user?.permissions.includes('patients.write') && (
        <button className="knopka-tihaya" type="button" onClick={() => api(`/api/pacienty/${id}/pasport`).then((d) => setPasport(d.nomer || 'нет номера')).catch((e) => setErr(e.message))}>{t('showPassport')}</button>
      )}
      {pasport && <p>Номер: {pasport}</p>}
      <Oshibka text={err} />
      {estPravo(user, 'contacts.write') ? (
        <form onSubmit={save}>
          <Pole label="Телефон"><Telefon value={phone} onChange={setPhone} /></Pole>
          <Pole label="Почта"><input value={email} maxLength={120} onChange={(e) => setEmail(e.target.value)} /></Pole>
          <Pole label="Адрес"><input value={address} maxLength={300} onChange={(e) => setAddress(e.target.value)} /></Pole>
          <button className="knopka" data-save type="submit">{t('saveContacts')}</button>
        </form>
      ) : (
        <>
          <p>Телефон: {phone || '—'}</p>
          <p>Почта: {email || '—'}</p>
          <p>Адрес: {address || '—'}</p>
        </>
      )}
      <div>
        <h2>{t('contracts')}</h2>
        {dogovory.map((d) => (
          <p key={d.id}>{d.insurer || d.org_name || 'Договор'}: {d.tariff || 'без тарифа'}, {data(d.valid_from, user?.settings?.date_format)} — {data(d.valid_to, user?.settings?.date_format)}</p>
        ))}
        {!dogovory.length && <p className="tihiy">Договоров нет.</p>}
        {user?.permissions.includes('patients.write') && (
          <form onSubmit={async (e) => {
            e.preventDefault();
            const osh = proverka.dogovor(dogovor);
            if (osh) { setErr(osh); return; }
            try {
              await api('/api/spravochniki/dogovory', { method: 'POST', body: { ...dogovor, patient_id: Number(id), terms: 'Амбулаторная помощь' } });
              setDogovor({ insurer: '', tariff: 'Базовый', valid_from: '', valid_to: '' });
              zagruzitDogovory();
            } catch (ex) { setErr(ex.message); }
          }}>
            <Pole label="Страховая или организация"><input value={dogovor.insurer} onChange={(e) => setDogovor({ ...dogovor, insurer: e.target.value })} required /></Pole>
            <Pole label="Тариф"><input value={dogovor.tariff} onChange={(e) => setDogovor({ ...dogovor, tariff: e.target.value })} /></Pole>
            <Pole label="Действует с"><input type="date" value={dogovor.valid_from} onChange={(e) => setDogovor({ ...dogovor, valid_from: e.target.value })} required /></Pole>
            <Pole label="Действует по"><input type="date" value={dogovor.valid_to} onChange={(e) => setDogovor({ ...dogovor, valid_to: e.target.value })} required /></Pole>
            <button className="knopka" type="submit">{t('addContract')}</button>
          </form>
        )}
      </div>
    </div>
  );
}
