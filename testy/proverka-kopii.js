const path = require('path');
module.paths.unshift(path.join(__dirname, '..', 'backend', 'node_modules'));
const { Pool } = require('pg');

const base = process.env.KLINIKA_URL || 'http://127.0.0.1:4000';
const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://klinika:klinika@127.0.0.1:5433/klinika' });

function assert(name, cond, extra) {
  if (!cond) {
    console.error('FAIL', name, extra || '');
    process.exitCode = 1;
  } else {
    console.log('ok', name);
  }
}

async function vhod(login) {
  const res = await fetch(base + '/api/vhod', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Klinika': '1' },
    body: JSON.stringify({ login, password: 'Klinika2026' }),
  });
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  return { status: res.status, cookie };
}

async function call(cookie, path, opt) {
  const res = await fetch(base + path, {
    method: opt && opt.method ? opt.method : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Klinika': '1', Cookie: cookie },
    body: opt && opt.body ? JSON.stringify(opt.body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

async function podpis() {
  const q = await pool.query(`
    SELECT
      (SELECT count(*)::int FROM patients) AS patients,
      (SELECT count(*)::int FROM medical_records) AS versii,
      (SELECT count(*)::int FROM documents) AS documents,
      (SELECT count(*)::int FROM appointments) AS appointments,
      (SELECT count(*)::int FROM invoices) AS invoices,
      (SELECT count(*)::int FROM payments) AS payments,
      (SELECT md5(coalesce(string_agg(id::text || ':' || version::text || ':' || conclusion, '|' ORDER BY id), '')) FROM medical_records) AS tekst
  `);
  return q.rows[0];
}

(async () => {
  const admin = await vhod('admin');
  assert('вход администратора', admin.status === 200);
  const spisok = await call(admin.cookie, '/api/rezervnaya');
  assert('список копий читается из базы', spisok.status === 200 && Array.isArray(spisok.data) && spisok.data.length >= 1, JSON.stringify(spisok.data).slice(0, 180));

  const doPodpis = await podpis();
  const proverka = await call(admin.cookie, '/api/rezervnaya/proverit', { method: 'POST', body: {} });
  assert('проверка восстановления', proverka.status === 200 && proverka.data.celostnost, JSON.stringify(proverka.data));
  const posleProverki = await podpis();
  assert('проверка не меняет версии и пациентов', posleProverki.versii === doPodpis.versii && posleProverki.patients === doPodpis.patients && posleProverki.tekst === doPodpis.tekst, JSON.stringify({ doPodpis, posleProverki }));

  const snimok = await call(admin.cookie, '/api/rezervnaya', { method: 'POST', body: {} });
  assert('новая копия создана', snimok.status === 201 && snimok.data.file, JSON.stringify(snimok.data));

  await pool.query(`
    INSERT INTO medical_records (card_id, appointment_id, author_staff_id, version, complaints, conclusion, signed, change_reason)
    SELECT card_id, appointment_id, author_staff_id, version + 1, complaints, conclusion || ' ЛИШНЯЯ ВЕРСИЯ', true, 'проверка копии'
    FROM medical_records
    ORDER BY id DESC
    LIMIT 1
  `);
  await pool.query(`INSERT INTO patients (full_name, birth_date, sex, consent) VALUES ('Лишний Пациент Копии', DATE '1992-02-02', 'f', true)`);
  const isporcheno = await podpis();
  assert('перед восстановлением данные изменились', isporcheno.versii === doPodpis.versii + 1 && isporcheno.patients === doPodpis.patients + 1);

  const vozvrat = await call(admin.cookie, '/api/rezervnaya/vosstanovit', { method: 'POST', body: { file: snimok.data.file } });
  assert('восстановление проходит', vozvrat.status === 200 && vozvrat.data.ok, JSON.stringify(vozvrat.data));
  const posle = await podpis();
  assert('лишняя версия и пациент исчезли', posle.versii === doPodpis.versii && posle.patients === doPodpis.patients && posle.tekst === doPodpis.tekst, JSON.stringify({ doPodpis, posle }));
  assert('счета и документы на месте', posle.documents === doPodpis.documents && posle.appointments === doPodpis.appointments && posle.invoices === doPodpis.invoices && posle.payments === doPodpis.payments);

  const eshche = await call(admin.cookie, '/api/rezervnaya');
  assert('копия осталась в списке', eshche.status === 200 && eshche.data.some((f) => f.file === snimok.data.file), JSON.stringify(eshche.data.map((f) => f.file)));

  await pool.end();
  if (process.exitCode) process.exit(process.exitCode);
})().catch(async (e) => {
  console.error(e);
  try { await pool.end(); } catch { /* уже закрыт */ }
  process.exit(1);
});
