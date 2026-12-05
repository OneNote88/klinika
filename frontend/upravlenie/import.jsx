import { useRef, useState } from 'react';
import { api } from '../obshchee/api';
import { Oshibka, Pole, Telefon } from '../obshchee/komponenty';
import { maskTelefon, proverka } from '../obshchee/proverka';

const PRIMER = {
  full_name: 'Новикова Ольга Петровна',
  birth_date: '1992-05-01',
  sex: 'ж',
  phone: '+7 901 500 31 81',
  address: 'Москва',
};
const PUSTAYA = { full_name: '', birth_date: '', sex: 'ж', phone: '', address: '' };

function dataIso(value) {
  const v = String(value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : v;
}

function razobratCsv(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const header = lines[0].split(';').map((s) => s.trim().toLowerCase());
  const estZagolovok = header.some((h) => ['фио', 'full_name', 'дата рождения', 'birth_date'].includes(h));
  const stolbec = (imena, zapas) => {
    const i = header.findIndex((h) => imena.includes(h));
    return i >= 0 ? i : zapas;
  };
  const fio = estZagolovok ? stolbec(['фио', 'full_name'], 0) : 0;
  const data = estZagolovok ? stolbec(['дата рождения', 'birth_date'], 1) : 1;
  const pol = estZagolovok ? stolbec(['пол', 'sex'], 2) : 2;
  const tel = estZagolovok ? stolbec(['телефон', 'phone'], 3) : 3;
  const adres = estZagolovok ? stolbec(['адрес', 'address'], 4) : 4;
  return lines.slice(estZagolovok ? 1 : 0).map((line) => {
    const c = line.split(';').map((s) => s.trim());
    const sex = String(c[pol] || 'ж').toLowerCase();
    return {
      full_name: c[fio] || '',
      birth_date: dataIso(c[data] || ''),
      sex: ['f', 'ж', 'жен'].includes(sex) ? 'ж' : 'м',
      phone: maskTelefon(c[tel] || ''),
      address: c[adres] || '',
    };
  });
}

function csvIz(rows) {
  return [
    'ФИО;Дата рождения;Пол;Телефон;Адрес',
    ...rows.map((r) => [r.full_name, r.birth_date, r.sex, r.phone, r.address].join(';')),
  ].join('\n');
}

function oshibkiSpiska(rows) {
  return rows.flatMap((row, index) => {
    const nomer = index + 1;
    const sex = ['м', 'ж', 'm', 'f'].includes(String(row.sex || '').toLowerCase()) ? '' : 'Пол: укажите м или ж';
    return [proverka.fio(row.full_name), proverka.birth(row.birth_date), sex, proverka.phone(row.phone)]
      .filter(Boolean)
      .map((opisanie) => ({ stroka: nomer, opisanie }));
  });
}

export function Import() {
  const fileRef = useRef(null);
  const [rows, setRows] = useState([PRIMER]);
  const [form, setForm] = useState(PUSTAYA);
  const [err, setErr] = useState('');
  const [otchet, setOtchet] = useState('');

  function dobavit(e) {
    e.preventDefault();
    const osh = oshibkiSpiska([form]);
    if (osh.length) {
      setErr(`Строка не добавлена. ${osh[0].opisanie}`);
      return;
    }
    setErr('');
    setOtchet('');
    setRows([...rows, { ...form }]);
    setForm(PUSTAYA);
  }

  async function vybratFail(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const spisok = razobratCsv(text);
    setOtchet('');
    if (!spisok.length) {
      setErr('В файле нет строк');
      return;
    }
    setErr('');
    setRows(spisok);
  }

  async function importirovat() {
    setErr('');
    setOtchet('');
    if (!rows.length) {
      setErr('Добавьте пациента или выберите файл');
      return;
    }
    const osh = oshibkiSpiska(rows);
    if (osh.length) {
      setErr(osh.map((o) => `Строка ${o.stroka}: ${o.opisanie}`).join(' '));
      return;
    }
    try {
      const r = await api('/api/import/pacienty', { method: 'POST', body: { csv: csvIz(rows) } });
      setOtchet(r.otchet);
      setRows([]);
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <div>
      <h1>Импорт</h1>
      <p className="tihiy">Добавьте человека в список или выберите файл CSV. Кнопка «Импортировать» записывает весь список. Если в строке ошибка, база не меняется.</p>
      <form className="panel" onSubmit={dobavit}>
        <div className="ryad">
          <Pole label="ФИО"><input value={form.full_name} maxLength={120} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Pole>
          <Pole label="Дата рождения"><input type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} /></Pole>
          <Pole label="Пол">
            <select value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })}>
              <option value="ж">Женский</option>
              <option value="м">Мужской</option>
            </select>
          </Pole>
          <Pole label="Телефон"><Telefon value={form.phone} onChange={(phone) => setForm({ ...form, phone })} /></Pole>
          <Pole label="Адрес"><input value={form.address} maxLength={300} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Pole>
        </div>
        <div className="ryad">
          <button className="knopka-tihaya" type="submit">Добавить в список</button>
          <button className="knopka-tihaya" type="button" onClick={() => fileRef.current?.click()}>Выбрать файл CSV</button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={vybratFail} />
        </div>
      </form>
      <Oshibka text={err} />
      {otchet && <p>{otchet}</p>}
      <table className="tablitsa">
        <thead><tr><th>ФИО</th><th>Рождение</th><th>Пол</th><th>Телефон</th><th>Адрес</th><th></th></tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={`${row.full_name}-${index}`}>
              <td data-label="ФИО">{row.full_name}</td>
              <td data-label="Рождение">{row.birth_date}</td>
              <td data-label="Пол">{row.sex}</td>
              <td data-label="Телефон">{row.phone}</td>
              <td data-label="Адрес">{row.address}</td>
              <td className="yacheyka-knopka"><button className="knopka-tihaya knopka-mal" type="button" onClick={() => setRows(rows.filter((_, i) => i !== index))}>Убрать</button></td>
            </tr>
          ))}
          {!rows.length && <tr><td className="yacheyka-knopka" colSpan={6}>Список пуст</td></tr>}
        </tbody>
      </table>
      <button className="knopka" data-save type="button" onClick={importirovat}>Импортировать</button>
    </div>
  );
}
