const fs = require('fs');
const path = require('path');
const { Pool, types } = require('pg');

types.setTypeParser(1082, (value) => value);

function zagruzitEnv() {
  const file = path.join(__dirname, '..', '..', '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i < 0) continue;
    const key = t.slice(0, i).trim();
    if (!process.env[key]) process.env[key] = t.slice(i + 1).trim();
  }
}

zagruzitEnv();

function nastroikiBazy() {
  const connectionString = process.env.DATABASE_URL;
  const lokalno = !connectionString || /localhost|127\.0\.0\.1/.test(connectionString);
  if (lokalno) return { connectionString };
  return { connectionString, ssl: { rejectUnauthorized: false } };
}

const pool = new Pool(nastroikiBazy());

function otvetOshibki(res, e) {
  const err = normalizovat(e);
  if (err.status >= 500) console.error(e);
  res.status(err.status).json({ kod: err.kod, soobshenie: err.soobshenie });
}

function normalizovat(e) {
  if (e.status && e.kod) return { status: e.status, kod: e.kod, soobshenie: e.soobshenie || e.message };
  if (e.code === 'P0001') {
    return {
      status: e.detail === 'NET_PRAV' ? 403 : 400,
      kod: e.detail || 'OSHIBKA',
      soobshenie: e.message,
    };
  }
  if (e.code === '23505') return { status: 409, kod: 'DUBL', soobshenie: 'Такая запись уже существует' };
  if (e.code === '23503') return { status: 400, kod: 'SVYAZ', soobshenie: 'Нарушена связь между данными' };
  if (e.code === '23514') return { status: 400, kod: 'PROVERKA', soobshenie: 'Данные не прошли проверку целостности' };
  if (e.code === '22P02') return { status: 400, kod: 'FORMAT', soobshenie: 'Некорректный формат значения' };
  return { status: 500, kod: 'SERVER', soobshenie: 'Внутренняя ошибка сервера' };
}

function sayt(status, kod, soobshenie) {
  const e = new Error(soobshenie);
  e.status = status;
  e.kod = kod;
  return e;
}

async function vTranzakcii(req, fn) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query(
      `select set_config('app.user_id', $1, true),
              set_config('app.ip', $2, true),
              set_config('app.ua', $3, true),
              set_config('app.correlation', $4, true)`,
      [
        req.user ? String(req.user.id) : '',
        (req.ip || '').slice(0, 80),
        (typeof req.get === 'function' ? req.get('user-agent') || '' : '').slice(0, 300),
        req.correlation || '',
      ]
    );
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (e) {
    try { await client.query('rollback'); } catch (_) { /* уже закрыта */ }
    throw e;
  } finally {
    client.release();
  }
}

function stranica(req) {
  const razmer = Number(req.query.razmer || req.user?.page_size || 10);
  const limit = [10, 20, 50].includes(razmer) ? razmer : 10;
  const page = Math.max(1, Number(req.query.stranica || 1) || 1);
  return { limit, offset: (page - 1) * limit, page };
}

module.exports = { pool, otvetOshibki, sayt, vTranzakcii, stranica };
