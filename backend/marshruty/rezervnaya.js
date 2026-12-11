const fs = require('fs');
const path = require('path');
const express = require('express');
const { pool, vTranzakcii, sayt } = require('../server/sreda');
const { nuzhno } = require('../server/zashita');

const PAPKA = path.join(__dirname, '..', '..', 'baza', 'rezervnoe', 'kopii');
const TABLICY = [
  'lookups', 'roles', 'permissions', 'role_permissions', 'departments', 'users', 'user_settings',
  'sessions', 'rooms', 'staff', 'patients', 'medical_cards', 'services', 'studies', 'diagnoses',
  'equipment', 'contracts', 'schedule_slots', 'appointments', 'medical_records', 'record_diagnoses',
  'orders', 'study_results', 'procedure_acts', 'invoices', 'invoice_items', 'payments', 'documents', 'audit_log',
];
const SCHET = ['users', 'patients', 'medical_cards', 'medical_records', 'documents', 'appointments', 'orders', 'study_results', 'invoices', 'payments'];
const IMYA = /^kopiya-[\w-]+\.json$/;

function seriya(value) {
  if (Buffer.isBuffer(value)) return { __bytea: value.toString('hex') };
  if (value instanceof Date) return value.toISOString();
  return value;
}

async function snyat(client) {
  const tables = {};
  for (const name of TABLICY) {
    const q = await client.query(`SELECT * FROM ${name} ORDER BY 1`);
    tables[name] = q.rows.map((row) => {
      const o = {};
      for (const [k, v] of Object.entries(row)) o[k] = seriya(v);
      return o;
    });
  }
  return { sozdano: new Date().toISOString(), tables };
}

function znachenie(v) {
  if (v && typeof v === 'object' && v.__bytea) return Buffer.from(v.__bytea, 'hex');
  if (Array.isArray(v) || (v && typeof v === 'object')) return JSON.stringify(v);
  return v;
}

function mesto(v, index) {
  if (Array.isArray(v) || (v && typeof v === 'object' && !v.__bytea)) return `$${index}::jsonb`;
  return `$${index}`;
}

function kolonka(name) {
  return `"${String(name).replace(/"/g, '')}"`;
}

async function vlozhit(client, name, row) {
  const keys = Object.keys(row);
  const vals = keys.map((k) => znachenie(row[k]));
  const places = keys.map((k, i) => mesto(row[k], i + 1)).join(', ');
  await client.query(
    `INSERT INTO ${name} (${keys.map(kolonka).join(', ')}) VALUES (${places})`,
    vals
  );
}

function sRoditelemSnachala(name, rows) {
  if (name !== 'documents') return rows;
  const est = new Set(rows.map((row) => row.id));
  const gotovo = new Set();
  const itog = [];
  let hvost = rows.slice();
  while (hvost.length) {
    const eshche = [];
    for (const row of hvost) {
      const parent = row.parent_id;
      if (parent == null || !est.has(parent) || gotovo.has(parent)) {
        itog.push(row);
        gotovo.add(row.id);
      } else {
        eshche.push(row);
      }
    }
    if (eshche.length === hvost.length) break;
    hvost = eshche;
  }
  return itog.concat(hvost);
}

async function schet(client) {
  const out = {};
  for (const name of SCHET) {
    const q = await client.query(`SELECT count(*)::int AS n FROM ${name}`);
    out[name] = q.rows[0].n;
  }
  return out;
}

async function bezTriggerov(client, fn) {
  for (const name of TABLICY) {
    await client.query(`ALTER TABLE ${name} DISABLE TRIGGER USER`);
  }
  try {
    await fn();
  } finally {
    for (const name of TABLICY) {
      await client.query(`ALTER TABLE ${name} ENABLE TRIGGER USER`);
    }
  }
}

async function vosstanovit(client, dump) {
  if (!dump || !dump.tables) throw sayt(400, 'KOPIYA', 'Файл копии повреждён');
  const doVersij = (dump.tables.medical_records || []).length;
  await bezTriggerov(client, async () => {
    await client.query(`TRUNCATE ${TABLICY.join(', ')} RESTART IDENTITY CASCADE`);
    for (const name of TABLICY) {
      for (const row of sRoditelemSnachala(name, dump.tables[name] || [])) {
        await vlozhit(client, name, row);
      }
      const seq = await client.query(
        `SELECT pg_get_serial_sequence($1, 'id') AS seq
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1 AND column_name = 'id'
           AND column_default LIKE 'nextval%'`,
        [name]
      );
      if (seq.rows[0] && seq.rows[0].seq) {
        await client.query(
          `SELECT setval($1, COALESCE((SELECT max(id) FROM ${name}), 1), (SELECT max(id) FROM ${name}) IS NOT NULL)`,
          [seq.rows[0].seq]
        );
      }
    }
  });
  const posle = await schet(client);
  if (posle.medical_records !== doVersij) {
    throw sayt(500, 'VERSIYA', 'После восстановления число версий медицинских записей не совпало с копией');
  }
  return posle;
}

async function tablitsaKopij() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS rezervnye_kopii (
      imya text PRIMARY KEY,
      sozdano timestamptz NOT NULL DEFAULT now(),
      telo jsonb NOT NULL
    )
  `);
  if (!fs.existsSync(PAPKA)) return;
  for (const name of fs.readdirSync(PAPKA)) {
    if (!IMYA.test(name)) continue;
    const raw = fs.readFileSync(path.join(PAPKA, name), 'utf8');
    await pool.query(
      `INSERT INTO rezervnye_kopii (imya, telo) VALUES ($1, $2::jsonb) ON CONFLICT (imya) DO NOTHING`,
      [name, raw]
    );
  }
}

function router() {
  const r = express.Router();

  r.get('/', nuzhno('backup.manage'), async (req, res, next) => {
    try {
      await tablitsaKopij();
      const q = await pool.query(
        `SELECT imya, octet_length(telo::text)::int AS razmer
         FROM rezervnye_kopii ORDER BY sozdano DESC, imya DESC`
      );
      res.json(q.rows.map((row) => ({ file: row.imya, razmer: row.razmer })));
    } catch (e) { next(e); }
  });

  r.post('/', nuzhno('backup.manage'), async (req, res, next) => {
    try {
      await tablitsaKopij();
      const dump = await vTranzakcii(req, (c) => snyat(c));
      const name = `kopiya-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      await pool.query(
        `INSERT INTO rezervnye_kopii (imya, telo) VALUES ($1, $2::jsonb)`,
        [name, JSON.stringify(dump)]
      );
      res.status(201).json({ file: name, stroki: SCHET.reduce((o, key) => { o[key] = (dump.tables[key] || []).length; return o; }, {}) });
    } catch (e) { next(e); }
  });

  r.post('/vosstanovit', nuzhno('backup.manage'), async (req, res, next) => {
    try {
      await tablitsaKopij();
      const name = path.basename(String(req.body.file || ''));
      if (!IMYA.test(name)) throw sayt(404, 'NET_KOPII', 'Копия не найдена');
      const found = await pool.query(`SELECT telo FROM rezervnye_kopii WHERE imya = $1`, [name]);
      if (!found.rows[0]) throw sayt(404, 'NET_KOPII', 'Копия не найдена');
      const stroki = await vTranzakcii(req, (c) => vosstanovit(c, found.rows[0].telo));
      res.json({
        ok: true,
        stroki,
        soobshenie: 'База восстановлена: пациенты, визиты, счета и версии медицинских записей совпадают с копией. Если вход сбросился, войдите снова. Сами копии сохранены.',
      });
    } catch (e) { next(e); }
  });

  r.get('/csv', nuzhno('backup.manage'), async (req, res, next) => {
    try {
      await tablitsaKopij();
      const name = path.basename(String(req.query.file || ''));
      if (!IMYA.test(name)) throw sayt(404, 'NET_KOPII', 'Копия не найдена');
      const found = await pool.query(`SELECT telo FROM rezervnye_kopii WHERE imya = $1`, [name]);
      if (!found.rows[0]) throw sayt(404, 'NET_KOPII', 'Копия не найдена');
      const dump = found.rows[0].telo;
      const lines = ['tablitsa;id;stroka'];
      for (const [table, rows] of Object.entries(dump.tables || {})) {
        for (const row of rows) {
          const json = JSON.stringify(row).replaceAll('"', '""');
          lines.push(`${table};${row.id ?? ''};"${json}"`);
        }
      }
      res.set('Content-Type', 'text/csv; charset=utf-8');
      res.set('Content-Disposition', `attachment; filename="${name.replace(/\.json$/, '')}.csv"`);
      res.send(`\uFEFF${lines.join('\n')}`);
    } catch (e) { next(e); }
  });

  r.delete('/', nuzhno('backup.manage'), async (req, res, next) => {
    try {
      const name = path.basename(String(req.body.file || ''));
      if (!IMYA.test(name)) throw sayt(404, 'NET_KOPII', 'Копия не найдена');
      const q = await pool.query(`DELETE FROM rezervnye_kopii WHERE imya = $1`, [name]);
      if (!q.rowCount) throw sayt(404, 'NET_KOPII', 'Копия не найдена');
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.get('/vygruzka', nuzhno('backup.manage'), async (req, res, next) => {
    try {
      const nabor = String(req.query.nabor || '');
      const karty = {
        polzovateli: `SELECT u.login, r.name AS rol, u.status FROM users u JOIN roles r ON r.id = u.role_id ORDER BY u.login`,
        zapisi: `SELECT a.id, a.status, sl.slot_date, to_char(sl.starts_at, 'HH24:MI') AS vremya
                 FROM appointments a LEFT JOIN schedule_slots sl ON sl.id = a.slot_id ORDER BY a.id`,
        scheta: `SELECT id, status, discount, created_at FROM invoices ORDER BY id`,
      };
      if (!karty[nabor]) throw sayt(400, 'NABOR', 'Набор: polzovateli, zapisi или scheta');
      const q = await pool.query(karty[nabor]);
      const keys = q.rows[0] ? Object.keys(q.rows[0]) : ['pusto'];
      const lines = [keys.join(';')];
      for (const row of q.rows) lines.push(keys.map((k) => String(row[k] ?? '')).join(';'));
      res.set('Content-Type', 'text/csv; charset=utf-8');
      res.set('Content-Disposition', `attachment; filename="${nabor}.csv"`);
      res.send(`\uFEFF${lines.join('\n')}`);
    } catch (e) { next(e); }
  });

  r.get('/sostoyanie', nuzhno('backup.manage'), async (req, res, next) => {
    try {
      const q = await pool.query(`
        SELECT
          (SELECT count(*)::int FROM users) AS polzovateli,
          (SELECT count(*)::int FROM users WHERE status = 'active') AS rabochie,
          (SELECT count(*)::int FROM users WHERE status = 'blocked') AS zablokirovannye,
          (SELECT count(*)::int FROM patients) AS pacienty,
          (SELECT count(*)::int FROM appointments) AS zapisi,
          (SELECT count(*)::int FROM invoices) AS scheta,
          (SELECT count(*)::int FROM rezervnye_kopii) AS kopii,
          (SELECT count(DISTINCT user_id)::int FROM sessions WHERE expires_at > now()) AS v_seti
      `);
      const online = await pool.query(
        `SELECT DISTINCT u.login, r.name AS rol
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         JOIN roles r ON r.id = u.role_id
         WHERE s.expires_at > now() AND u.status = 'active'
         ORDER BY u.login`
      );
      res.json({ ...q.rows[0], online: online.rows });
    } catch (e) { next(e); }
  });

  r.post('/proverit', nuzhno('backup.manage'), async (req, res, next) => {
    try {
      const itog = await vTranzakcii(req, async (c) => {
        const doDump = await snyat(c);
        const doSchet = {};
        for (const name of SCHET) doSchet[name] = (doDump.tables[name] || []).length;
        await c.query(
          `INSERT INTO patients (full_name, birth_date, sex, consent) VALUES ('ТЕСТ ВОССТАНОВЛЕНИЯ', DATE '1991-01-01', 'm', true)`
        );
        const est = await c.query(`SELECT count(*)::int AS n FROM patients WHERE full_name = 'ТЕСТ ВОССТАНОВЛЕНИЯ'`);
        const posle = await vosstanovit(c, doDump);
        const marker = await c.query(`SELECT count(*)::int AS n FROM patients WHERE full_name = 'ТЕСТ ВОССТАНОВЛЕНИЯ'`);
        const svyazi = await c.query(`
          SELECT
            (SELECT count(*) FROM appointments a LEFT JOIN patients p ON p.id = a.patient_id WHERE p.id IS NULL) AS sirot,
            (SELECT count(*) FROM medical_records mr LEFT JOIN appointments a ON a.id = mr.appointment_id WHERE a.id IS NULL) AS versii_bez_zapisi
        `);
        const sovpalo = SCHET.every((name) => doSchet[name] === posle[name]);
        return {
          marker_do: est.rows[0].n,
          marker_posle: marker.rows[0].n,
          sirot: Number(svyazi.rows[0].sirot),
          versii_bez_zapisi: Number(svyazi.rows[0].versii_bez_zapisi),
          do: doSchet,
          posle,
          celostnost: est.rows[0].n === 1 && marker.rows[0].n === 0 && Number(svyazi.rows[0].sirot) === 0 && Number(svyazi.rows[0].versii_bez_zapisi) === 0 && sovpalo,
        };
      });
      res.json(itog);
    } catch (e) { next(e); }
  });

  return r;
}

async function snyatEzhednevnuyu(prinuditelno) {
  const now = new Date();
  if (!prinuditelno && now.getHours() < 12) return;
  await tablitsaKopij();
  const den = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const est = await pool.query(`SELECT 1 FROM rezervnye_kopii WHERE imya LIKE $1 LIMIT 1`, [`kopiya-${den}%`]);
  if (est.rows[0]) return;
  const client = await pool.connect();
  try {
    await client.query('begin');
    const dump = await snyat(client);
    await client.query('commit');
    const name = `kopiya-${den}T12-00-00-000Z.json`;
    await pool.query(
      `INSERT INTO rezervnye_kopii (imya, telo) VALUES ($1, $2::jsonb) ON CONFLICT (imya) DO NOTHING`,
      [name, JSON.stringify(dump)]
    );
  } catch (e) {
    try { await client.query('rollback'); } catch (_) { /* транзакция уже закрыта */ }
  } finally {
    client.release();
  }
}

function zapuskEzhednevno() {
  snyatEzhednevnuyu().catch(() => {});
  setInterval(() => { snyatEzhednevnuyu().catch(() => {}); }, 15 * 60 * 1000);
}

module.exports = { router, pool, zapuskEzhednevno, snyatEzhednevnuyu };
