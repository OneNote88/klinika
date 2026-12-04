import { useEffect, useState } from 'react';
import { api } from '../obshchee/api';
import { useKlinika } from '../obshchee/kontekst';
import { Oshibka, Pole } from '../obshchee/komponenty';
import { proverka } from '../obshchee/proverka';

export function Nastroyki() {
  const { user, obnovit, t, primenitYazyk } = useKlinika();
  const [err, setErr] = useState('');
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (user) setForm({ language: 'ru', ...user.settings });
  }, [user]);
  if (!user || !form) return <p>{t('loading')}</p>;
  async function save(e) {
    e.preventDefault();
    const osh = proverka.nastroiki(form);
    if (osh) { setErr(osh); return; }
    try {
      await api('/api/nastroyki', { method: 'PATCH', body: { ...form, page_size: Number(form.page_size) } });
      primenitYazyk(form.language);
      await obnovit();
      document.documentElement.dataset.tema = form.theme;
    } catch (ex) { setErr(ex.message); }
  }
  return (
    <form className="panel" onSubmit={save} style={{ maxWidth: 560 }}>
      <h1>{t('settings')}</h1>
      <p className="tihiy">{t('settingsLead')}</p>
      <Oshibka text={err} />
      <Pole label={t('language')}>
        <select value={form.language || 'ru'} onChange={(e) => setForm({ ...form, language: e.target.value })}>
          <option value="ru">Русский</option>
          <option value="en">English</option>
        </select>
      </Pole>
      <Pole label={t('theme')}>
        <select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })}>
          <option value="light">{t('themeLight')}</option>
          <option value="dark">{t('themeDark')}</option>
        </select>
      </Pole>
      <Pole label={t('dateFormat')}>
        <select value={form.date_format} onChange={(e) => setForm({ ...form, date_format: e.target.value })}>
          <option value="dd.MM.yyyy">ДД.ММ.ГГГГ</option>
          <option value="yyyy-MM-dd">YYYY-MM-DD</option>
        </select>
      </Pole>
      <Pole label={t('numberFormat')}>
        <select value={form.number_format} onChange={(e) => setForm({ ...form, number_format: e.target.value })}>
          <option value="ru">1 200 ₽</option>
          <option value="en">RUB 1,200</option>
        </select>
      </Pole>
      <Pole label={t('pageSize')}>
        <select value={form.page_size} onChange={(e) => setForm({ ...form, page_size: Number(e.target.value) })}>
          <option value={10}>10</option>
          <option value={20}>20</option>
          <option value={50}>50</option>
        </select>
      </Pole>
      <button className="knopka" data-save type="submit">{t('save')}</button>
    </form>
  );
}
