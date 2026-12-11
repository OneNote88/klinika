const express = require('express');
const { vTranzakcii, sayt, stranica } = require('../server/sreda');
const prov = require('../server/proverka');
const { nuzhno } = require('../server/zashita');

function router() {
  const r = express.Router();

  r.get('/', nuzhno('patients.read'), async (req, res, next) => {
    try {
      const { limit, offset, page } = stranica(req);
      const q = String(req.query.q || '').trim();
      const sort = req.query.sort === 'birth_date' ? 'birth_date' : 'full_name';
      const dir = req.query.dir === 'desc' ? 'DESC' : 'ASC';
      const data = await vTranzakcii(req, async (c) => {
        const where = [];
        const params = [];
        if (req.user.role === 'doctor') {
          params.push(req.user.id);
          where.push(`(
            EXISTS (SELECT 1 FROM appointments a JOIN staff s ON s.id = a.staff_id
                    WHERE a.patient_id = p.id AND s.user_id = $${params.length})
            OR EXISTS (SELECT 1 FROM orders o JOIN staff s ON s.id = o.doctor_staff_id
                       WHERE o.patient_id = p.id AND s.user_id = $${params.length})
          )`);
        }
        if (q) {
          params.push(`%${q.toLowerCase()}%`);
          where.push(`(lower(p.full_name) LIKE $${params.length} OR p.phone LIKE $${params.length})`);
        }
        const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
        const total = await c.query(`SELECT count(*)::int AS n FROM patients p ${clause}`, params);
        params.push(limit, offset);
        const rows = await c.query(
          `SELECT p.id, p.full_name, p.birth_date, p.sex, p.phone, p.email, p.address,
                  p.policy_number, CASE WHEN p.passport_last4 IS NULL THEN NULL ELSE '****' || p.passport_last4 END AS passport_mask
           FROM patients p ${clause}
           ORDER BY p.${sort} ${dir}
           LIMIT $${params.length - 1} OFFSET $${params.length}`,
          params
        );
        const spisok = req.user.role === 'admin'
          ? rows.rows.map((row) => ({ ...row, phone: null, email: null, address: null, policy_number: null, passport_mask: null }))
          : rows.rows;
        return { rows: spisok, total: total.rows[0].n, page, limit };
      });
      res.json(data);
    } catch (e) { next(e); }
  });

  r.get('/:id', nuzhno(), async (req, res, next) => {
    try {
      const row = await vTranzakcii(req, async (c) => {
        const ok = await c.query(`SELECT vidit_meddannye($1, $2) AS ok`, [req.user.id, req.params.id]);
        const reg = req.user.permissions.includes('patients.read') && req.user.role === 'registrar';
        if (!ok.rows[0].ok && !reg) throw sayt(403, 'NET_PRAV', 'Нет доступа к данным этого пациента');
        const q = await c.query(
          `SELECT id, full_name, birth_date, sex, phone, email, address, policy_number, consent,
                  CASE WHEN passport_last4 IS NULL THEN NULL ELSE '****' || passport_last4 END AS passport_mask,
                  user_id
           FROM patients WHERE id = $1`,
          [req.params.id]
        );
        if (!q.rows[0]) throw sayt(404, 'NET', 'Пациент не найден');
        return q.rows[0];
      });
      res.json(row);
    } catch (e) { next(e); }
  });

  r.get('/:id/pasport', nuzhno('patients.write'), async (req, res, next) => {
    try {
      const row = await vTranzakcii(req, async (c) => {
        const q = await c.query(
          `SELECT CASE WHEN passport_enc IS NULL THEN NULL ELSE convert_from(pgp_sym_decrypt(passport_enc, $2), 'UTF8') END AS nomer
           FROM patients WHERE id = $1`,
          [req.params.id, process.env.APP_KEY]
        );
        return q.rows[0];
      });
      if (!row) return next(sayt(404, 'NET', 'Пациент не найден'));
      res.json({ nomer: row.nomer });
    } catch (e) { next(e); }
  });

  r.post('/', nuzhno('patients.write'), async (req, res, next) => {
    try {
      const b = req.body || {};
      prov.trebovat(prov.fio(b.full_name));
      prov.trebovat(prov.birth(b.birth_date));
      prov.trebovat(prov.phone(b.phone));
      prov.trebovat(prov.email(b.email));
      prov.trebovat(prov.dlina(b.address, 'Адрес', 300));
      if (!b.consent) throw sayt(400, 'SOGLASIE', 'Нужно согласие на обработку данных');
      if (!['m', 'f'].includes(b.sex)) throw sayt(400, 'POL', 'Укажите пол');
      const passport = String(b.passport || '').replace(/\s/g, '');
      const last4 = passport ? passport.slice(-4) : null;
      const id = await vTranzakcii(req, async (c) => {
        const q = await c.query(
          `INSERT INTO patients (full_name, birth_date, sex, passport_enc, passport_last4, phone, email, address, policy_number, consent)
           VALUES ($1, $2, $3, CASE WHEN $4 = '' THEN NULL ELSE pgp_sym_encrypt($4, $5) END, $6, $7, NULLIF($8, ''), $9, $10, true)
           RETURNING id`,
          [String(b.full_name || '').trim(), b.birth_date, b.sex, passport, process.env.APP_KEY, last4, b.phone || null, b.email || '', b.address || null, b.policy_number || null]
        );
        await c.query(`INSERT INTO medical_cards (patient_id, anamnesis) VALUES ($1, $2)`, [q.rows[0].id, b.anamnesis || null]);
        return q.rows[0].id;
      });
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.patch('/:id', nuzhno(), async (req, res, next) => {
    try {
      const b = req.body || {};
      await vTranzakcii(req, async (c) => {
        prov.trebovat(prov.phone(b.phone));
        prov.trebovat(prov.email(b.email));
        prov.trebovat(prov.dlina(b.address, 'Адрес', 300));
        const own = req.user.role === 'patient' && Number(req.user.patient_id) === Number(req.params.id);
        const reg = req.user.permissions.includes('contacts.write');
        if (!own && !reg) throw sayt(403, 'NET_PRAV', 'Контакты меняет регистратор или сам пациент');
        if (own) {
          await c.query(
            `UPDATE patients SET phone = COALESCE($2, phone), address = COALESCE($3, address), email = COALESCE(NULLIF($4, ''), email)
             WHERE id = $1`,
            [req.params.id, b.phone ?? null, b.address ?? null, b.email ?? '']
          );
        } else {
          await c.query(
            `UPDATE patients SET phone = $2, email = NULLIF($3, ''), address = $4, policy_number = $5
             WHERE id = $1`,
            [req.params.id, b.phone || null, b.email || '', b.address || null, b.policy_number || null]
          );
        }
      });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
