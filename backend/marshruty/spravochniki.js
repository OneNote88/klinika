const express = require('express');
const { vTranzakcii, sayt } = require('../server/sreda');
const prov = require('../server/proverka');
const { nuzhno } = require('../server/zashita');

function router() {
  const r = express.Router();

  r.get('/', nuzhno(), async (req, res, next) => {
    try {
      const kind = req.query.kind || null;
      const data = await vTranzakcii(req, async (c) => {
        const rows = await c.query(
          `SELECT id, kind, code, name FROM lookups WHERE ($1::text IS NULL OR kind = $1) ORDER BY kind, name`,
          [kind]
        );
        const diag = await c.query(`SELECT id, code, name FROM diagnoses ORDER BY code`);
        const studies = await c.query(`SELECT id, name, unit, ref_low, ref_high FROM studies ORDER BY name`);
        return { lookups: rows.rows, diagnoses: diag.rows, studies: studies.rows };
      });
      res.json(data);
    } catch (e) { next(e); }
  });

  r.post('/lookups', nuzhno('dictionaries.write'), async (req, res, next) => {
    try {
      const b = req.body || {};
      const kind = String(b.kind || '').trim();
      const code = String(b.code || '').trim();
      if (!/^[a-z_]+$/.test(kind)) throw sayt(400, 'PROVERKA', 'Вид справочника: латиница и подчёркивание');
      if (!/^[a-z0-9_]{1,40}$/.test(code)) throw sayt(400, 'PROVERKA', 'Код: латиница, цифры или подчёркивание, до 40 символов');
      prov.trebovat(prov.text(b.name, 'Название', 2));
      const id = await vTranzakcii(req, async (c) => (await c.query(
        `INSERT INTO lookups (kind, code, name) VALUES ($1, $2, $3) RETURNING id`,
        [kind, code, String(b.name || '').trim()]
      )).rows[0].id);
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.post('/diagnozy', nuzhno('dictionaries.write'), async (req, res, next) => {
    try {
      const code = String(req.body.code || '').trim().toUpperCase();
      if (!/^[A-Z][0-9]{2}(\.[0-9]{1,2})?$/.test(code)) throw sayt(400, 'PROVERKA', 'Код диагноза: как в МКБ, например J06.9');
      prov.trebovat(prov.text(req.body.name, 'Название диагноза', 3));
      const id = await vTranzakcii(req, async (c) => (await c.query(
        `INSERT INTO diagnoses (code, name) VALUES ($1, $2) RETURNING id`,
        [code, String(req.body.name || '').trim()]
      )).rows[0].id);
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.get('/audit', nuzhno('audit.read'), async (req, res, next) => {
    try {
      const object = String(req.query.object || '').trim();
      if (object && !/^[a-z_]{1,40}$/.test(object)) throw sayt(400, 'PROVERKA', 'Имя таблицы: латиница и подчёркивание');
      if ((req.query.from && !prov.razobratDatu(String(req.query.from).slice(0, 10))) || (req.query.to && !prov.razobratDatu(String(req.query.to).slice(0, 10)))) {
        throw sayt(400, 'PROVERKA', 'Период аудита содержит несуществующую дату');
      }
      if (req.query.from && req.query.to && String(req.query.from) > String(req.query.to)) {
        throw sayt(400, 'PROVERKA', 'Дата окончания не может быть раньше даты начала');
      }
      const rows = await vTranzakcii(req, async (c) => (await c.query(
        `SELECT a.id, a.happened_at, a.action, a.outcome, a.object_type, a.object_id,
                a.old_value - 'full_name' - 'phone' - 'email' - 'address' - 'password_hash' - 'passport_enc' - 'passport_last4' - 'policy_number' AS old_value,
                a.new_value - 'full_name' - 'phone' - 'email' - 'address' - 'password_hash' - 'passport_enc' - 'passport_last4' - 'policy_number' AS new_value,
                a.ip, a.correlation_id, u.login
         FROM audit_log a
         LEFT JOIN users u ON u.id = a.user_id
         WHERE ($1::text IS NULL OR a.object_type = $1)
           AND ($2::timestamptz IS NULL OR a.happened_at >= $2)
           AND ($3::timestamptz IS NULL OR a.happened_at < ($3::date + 1))
           AND ($4::text IS NULL OR a.outcome = $4)
           AND ($5::text IS NULL OR u.login ILIKE $5)
         ORDER BY a.id DESC
         LIMIT 100`,
        [
          object || null,
          req.query.from || null,
          req.query.to || null,
          req.query.outcome === 'denied' || req.query.outcome === 'allowed' ? req.query.outcome : null,
          req.query.user ? `%${String(req.query.user).trim()}%` : null,
        ]
      )).rows);
      res.json(rows);
    } catch (e) { next(e); }
  });

  r.get('/dogovory', nuzhno(), async (req, res, next) => {
    try {
      if (req.user.role !== 'registrar' && req.user.role !== 'patient') throw sayt(403, 'NET_PRAV', 'Нет доступа к договорам');
      const rows = await vTranzakcii(req, async (c) => (await c.query(
        `SELECT * FROM contracts WHERE ($1::int IS NULL OR patient_id = $1) ORDER BY id DESC`,
        [req.user.role === 'patient' ? req.user.patient_id : (req.query.patient_id || null)]
      )).rows);
      res.json(rows);
    } catch (e) { next(e); }
  });

  r.post('/dogovory', nuzhno('patients.write'), async (req, res, next) => {
    try {
      const b = req.body || {};
      prov.trebovat(prov.celoe(b.patient_id, 'пациент'));
      prov.trebovat(prov.text(b.insurer || b.org_name, 'Страховая или организация', 2));
      prov.trebovat(prov.period(b.valid_from, b.valid_to));
      const id = await vTranzakcii(req, async (c) => (await c.query(
        `INSERT INTO contracts (patient_id, org_name, insurer, terms, tariff, valid_from, valid_to)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [b.patient_id || null, b.org_name || null, b.insurer || null, b.terms || null, b.tariff || null, b.valid_from, b.valid_to]
      )).rows[0].id);
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
