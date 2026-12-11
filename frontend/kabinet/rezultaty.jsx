import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { useKlinika } from '../obshchee/kontekst';
import { Metka, Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';
import { estPravo } from '../obshchee/bloki';

export function Rezultaty() {
  const { user, t } = useKlinika();
  const [rows, setRows] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderId, setOrderId] = useState('');
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState('ммоль/л');
  const [comment, setComment] = useState('');
  const [vybran, setVybran] = useState(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [flag, setFlag] = useState('');
  function zagruzit() {
    api(`/api/rezultaty${q ? `?q=${encodeURIComponent(q)}` : ''}`).then(setRows).catch((e) => setErr(e.message));
    if (estPravo(user, 'results.enter')) api('/api/naznacheniya').then(setOrders).catch(() => {});
  }
  useEffect(() => { if (user) zagruzit(); }, [user, q]);
  async function vnesti(e) {
    e.preventDefault();
    setErr('');
    const osh = proverka.rezultat(orderId, value);
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/rezultaty', { method: 'POST', body: { order_id: Number(orderId), value_num: String(value).replace(',', '.'), unit } });
      setValue('');
      zagruzit();
    } catch (ex) { setErr(ex.message); }
  }
  function vybrat(row) {
    setVybran(row);
    setComment(row.doctor_comment || '');
    setErr('');
  }
  async function vypustit(e) {
    e.preventDefault();
    setErr('');
    if (!vybran) { setErr(t('clickPatient')); return; }
    if (vybran.flag === 'critical' && comment.trim().length < 3) { setErr(t('commentRequired')); return; }
    try {
      await api(`/api/rezultaty/${vybran.id}/vypustit`, { method: 'POST', body: { comment } });
      setVybran(null);
      setComment('');
      zagruzit();
    } catch (ex) { setErr(ex.message); }
  }
  if (!user) return null;
  const vvod = estPravo(user, 'results.enter');
  const vypusk = estPravo(user, 'results.release');
  return (
    <div>
      <h1>{t('results')}</h1>
      <div className="ryad">
        <input data-filtr placeholder="Поиск по пациенту или исследованию" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={flag} onChange={(e) => setFlag(e.target.value)}>
          <option value="">Все оценки</option>
          <option value="normal">Норма</option>
          <option value="abnormal">Отклонение</option>
          <option value="critical">Критическое</option>
        </select>
      </div>
      <Oshibka text={err} />
      {vvod && (
        <form className="panel" onSubmit={vnesti}>
          <Pole label="Назначение с исследованием">
            <select value={orderId} onChange={(e) => setOrderId(e.target.value)} required>
              <option value="">Выберите</option>
              {orders.filter((o) => o.study_id).map((o) => <option key={o.id} value={o.id}>{o.pacient}: {o.title}</option>)}
            </select>
          </Pole>
          <Pole label="Числовое значение"><input value={value} onChange={(e) => setValue(e.target.value)} required /></Pole>
          <Pole label="Единица измерения">
            <select value={unit} onChange={(e) => setUnit(e.target.value)}>
              {['ммоль/л', 'г/л', '%', 'мм рт. ст.', '°C', 'ед/л', 'без единицы'].map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </Pole>
          <button className="knopka" data-save type="submit">{t('enterValue')}</button>
        </form>
      )}
      {vypusk && <p className="tihiy">{t('clickPatient')}</p>}
      {(vvod || vypusk) && <table className="tablitsa">
        <thead><tr><th>{t('patient')}</th><th>{t('study')}</th><th>{t('value')}</th><th>{t('flag')}</th><th>{t('statusWord')}</th></tr></thead>
        <tbody>
          {rows.filter((r) => !flag || r.flag === flag).map((r) => (
            <tr
              key={r.id}
              className={`${vypusk && r.status !== 'released' ? 'mozhno' : ''} ${vybran?.id === r.id ? 'vybrana' : ''}`}
              onClick={() => { if (vypusk && r.status !== 'released') vybrat(r); }}
            >
              <td data-label={t('patient')}>{r.pacient}</td>
              <td data-label={t('study')}>{r.issledovanie}</td>
              <td data-label={t('value')}>{r.value_num ?? r.value_text} {r.unit}</td>
              <td data-label={t('flag')}><Metka kod={r.flag} /></td>
              <td data-label={t('statusWord')}><Metka kod={r.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>}
      {vypusk && vybran && (
        <form className="panel" onSubmit={vypustit}>
          <h2>{vybran.pacient}</h2>
          <p className="tihiy">{vybran.issledovanie}: {vybran.value_num ?? vybran.value_text} {vybran.unit}</p>
          <Pole label={vybran.flag === 'critical' ? t('commentRequired') : t('comment')}>
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} required={vybran.flag === 'critical'} />
          </Pole>
          <button className="knopka" data-save type="submit">{t('release')}</button>
        </form>
      )}
    </div>
  );
}
