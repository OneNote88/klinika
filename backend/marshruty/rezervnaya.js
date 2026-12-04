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

async function vosstanovit(client, dump) {
  await client.query(`SET session_replication_role = replica`);
  await client.query(`TRUNCATE ${TABLICY.join(', ')} RESTART IDENTITY CASCADE`);
  for (const name of TABLICY) {
    const rows = dump.tables[name] || [];
    for (const row of rows) {
      const keys = Object.keys(row);
      const vals = keys.map((k) => znachenie(row[k]));
      const places = keys.map((k, i) => mesto(row[k], i + 1)).join(', ');
      await client.query(
        `INSERT INTO ${name} (${keys.join(', ')}) VALUES (${places})`,
        vals
      );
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
  await client.query(`SET session_replication_role = DEFAULT`);
}

function router() {
  const r = express.Router();

  r.get('/', nuzhno('backup.manage'), (req, res) => {
    fs.mkdirSync(PAPKA, { recursive: true });
    const files = fs.readdirSync(PAPKA).filter((f) => f.endsWith('.json')).sort().reverse();
    res.json(files.map((f) => ({ file: f, razmer: fs.statSync(path.join(PAPKA, f)).size })));
  });

  r.post('/', nuzhno('backup.manage'), async (req, res, next) => {
    try {
      const dump = await vTranzakcii(req, (c) => snyat(c));
      fs.mkdirSync(PAPKA, { recursive: true });
      const name = `kopiya-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      fs.writeFileSync(path.join(PAPKA, name), JSON.stringify(dump));
      res.status(201).json({ file: name });
    } catch (e) { next(e); }
  });

  r.post('/vosstanovit', nuzhno('backup.manage'), async (req, res, next) => {
    try {
      const name = path.basename(String(req.body.file || ''));
      const full = path.join(PAPKA, name);
      if (!/^kopiya-[\w-]+\.json$/.test(name) || !fs.existsSync(full)) throw sayt(404, 'NET_KOPII', 'Копия не найдена');
      const dump = JSON.parse(fs.readFileSync(full, 'utf8'));
      await vTranzakcii(req, (c) => vosstanovit(c, dump));
      res.json({ ok: true, soobshenie: 'База восстановлена. Целостность будет видна после повторного входа, если сессия была в копии.' });
    } catch (e) { next(e); }
  });

  r.post('/proverit', nuzhno('backup.manage'), async (req, res, next) => {
    try {
      const itog = await vTranzakcii(req, async (c) => {
        const doDump = await snyat(c);
        await c.query(
          `INSERT INTO patients (full_name, birth_date, sex, consent) VALUES ('ТЕСТ ВОССТАНОВЛЕНИЯ', DATE '1991-01-01', 'm', true)`
        );
        const est = await c.query(`SELECT count(*)::int AS n FROM patients WHERE full_name = 'ТЕСТ ВОССТАНОВЛЕНИЯ'`);
        await vosstanovit(c, doDump);
        const posle = await c.query(`SELECT count(*)::int AS n FROM patients WHERE full_name = 'ТЕСТ ВОССТАНОВЛЕНИЯ'`);
        const svyazi = await c.query(`
          SELECT
            (SELECT count(*) FROM appointments a LEFT JOIN patients p ON p.id = a.patient_id WHERE p.id IS NULL) AS sirot,
            (SELECT count(*) FROM invoice_items) AS stroki
        `);
        return {
          marker_do: est.rows[0].n,
          marker_posle: posle.rows[0].n,
          sirot: Number(svyazi.rows[0].sirot),
          celostnost: est.rows[0].n === 1 && posle.rows[0].n === 0 && Number(svyazi.rows[0].sirot) === 0,
        };
      });
      res.json(itog);
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router, pool };
