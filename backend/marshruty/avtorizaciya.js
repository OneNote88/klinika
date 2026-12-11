const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const express = require('express');
const { pool, vTranzakcii, sayt } = require('../server/sreda');
const prov = require('../server/proverka');
const { cookieSessii, nuzhno } = require('../server/zashita');

const DUMMY = bcrypt.hashSync('ne-tot-parol', 6);

function router() {
  const r = express.Router();

  r.post('/vhod', async (req, res, next) => {
    try {
      const login = String(req.body.login || '').trim().toLowerCase();
      const password = String(req.body.password || '');
      if (!login || !password) throw sayt(400, 'VHOD', 'Введите логин и пароль');
      const q = await pool.query(
        `SELECT u.id, u.password_hash, u.status, u.block_reason FROM users u WHERE u.login = $1`,
        [login]
      );
      const row = q.rows[0];
      const ok = await bcrypt.compare(password, row ? row.password_hash : DUMMY);
      if (row && ok && row.status === 'blocked') {
        const prichina = String(row.block_reason || '').trim() || 'не указана';
        return next(sayt(403, 'BLOK', `Учётная запись заблокирована. Причина: ${prichina}`));
      }
      if (!row || !ok || row.status !== 'active') {
        return next(sayt(401, 'VHOD', 'Неверный логин или пароль'));
      }
      const token = crypto.randomBytes(32).toString('hex');
      const hash = crypto.createHash('sha256').update(token).digest('hex');
      req.user = { id: row.id };
      await vTranzakcii(req, async (c) => {
        await c.query(
          `INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '12 hours')`,
          [row.id, hash]
        );
        await c.query(`UPDATE users SET last_login = now() WHERE id = $1`, [row.id]);
      });
      cookieSessii(res, token);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/vyhod', async (req, res, next) => {
    try {
      const token = req.cookies && req.cookies.sessiya;
      if (token) {
        const hash = crypto.createHash('sha256').update(token).digest('hex');
        await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hash]);
      }
      res.clearCookie('sessiya', { path: '/' });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.get('/ya', (req, res) => {
    if (!req.user) return res.json({ user: null });
    res.json({ user: req.user });
  });

  r.post('/registraciya', async (req, res, next) => {
    try {
      const b = req.body || {};
      const login = String(b.login || '').trim().toLowerCase();
      const password = String(b.password || '');
      const fullName = String(b.full_name || '').trim();
      const sex = String(b.sex || '').toLowerCase();
      prov.trebovat(prov.login(login));
      prov.trebovat(prov.password(password));
      prov.trebovat(prov.fio(fullName));
      prov.trebovat(prov.phone(b.phone));
      prov.trebovat(prov.email(b.email));
      prov.trebovat(prov.birth(b.birth_date));
      prov.trebovat(prov.dlina(b.address, 'Адрес', 300));
      if (!['m', 'f'].includes(sex)) throw sayt(400, 'POL', 'Укажите пол');
      if (!b.consent) throw sayt(400, 'SOGLASIE', 'Нужно согласие на обработку данных');
      const hash = await bcrypt.hash(password, 6);
      const passport = String(b.passport || '').replace(/\s/g, '');
      const last4 = passport ? passport.slice(-4) : null;
      if (last4 && !/^\d{4}$/.test(last4)) throw sayt(400, 'PASPORT', 'В номере паспорта должны быть цифры');
      const id = await vTranzakcii(req, async (c) => {
        const role = await c.query(`SELECT id FROM roles WHERE code = 'patient'`);
        const u = await c.query(
          `INSERT INTO users (login, password_hash, full_name, phone, email, role_id)
           VALUES ($1, $2, $3, $4, NULLIF($5, ''), $6) RETURNING id`,
          [login, hash, fullName, b.phone || null, b.email || '', role.rows[0].id]
        );
        await c.query(`INSERT INTO user_settings (user_id) VALUES ($1)`, [u.rows[0].id]);
        const phoneDigits = String(b.phone || '').replace(/\D/g, '');
        const nashli = await c.query(
          `SELECT p.id
           FROM patients p
           WHERE p.user_id IS NULL
             AND lower(regexp_replace(trim(p.full_name), '\\s+', ' ', 'g')) = lower(regexp_replace(trim($1), '\\s+', ' ', 'g'))
             AND p.birth_date = $2::date
             AND p.sex = $3
           ORDER BY (regexp_replace(coalesce(p.phone, ''), '\\D', '', 'g') = $4) DESC,
                    (SELECT count(*) FROM appointments a WHERE a.patient_id = p.id) DESC,
                    p.id`,
          [fullName, b.birth_date, sex, phoneDigits]
        );
        let patientId;
        if (!nashli.rows.length) {
          const p = await c.query(
            `INSERT INTO patients (user_id, full_name, birth_date, sex, passport_enc, passport_last4, phone, email, address, policy_number, consent)
             VALUES ($1, $2, $3, $4, CASE WHEN $5 = '' THEN NULL ELSE pgp_sym_encrypt($5, $6) END, $7, $8, NULLIF($9, ''), $10, $11, true)
             RETURNING id`,
            [u.rows[0].id, fullName, b.birth_date, sex, passport, process.env.APP_KEY, last4, b.phone || null, b.email || '', b.address || null, b.policy_number || null]
          );
          patientId = p.rows[0].id;
          await c.query(`INSERT INTO medical_cards (patient_id) VALUES ($1)`, [patientId]);
        } else {
          patientId = nashli.rows[0].id;
          const drugie = nashli.rows.slice(1).map((row) => row.id);
          if (drugie.length) {
            const tables = ['appointments', 'orders', 'study_results', 'procedure_acts', 'invoices', 'documents', 'contracts'];
            for (const table of tables) {
              await c.query(`UPDATE ${table} SET patient_id = $1 WHERE patient_id = ANY($2::int[])`, [patientId, drugie]);
            }
            const card = await c.query(`SELECT id FROM medical_cards WHERE patient_id = $1`, [patientId]);
            const cardId = card.rows[0]
              ? card.rows[0].id
              : (await c.query(`INSERT INTO medical_cards (patient_id) VALUES ($1) RETURNING id`, [patientId])).rows[0].id;
            await c.query(
              `UPDATE medical_records SET card_id = $1
               WHERE card_id IN (SELECT id FROM medical_cards WHERE patient_id = ANY($2::int[]))`,
              [cardId, drugie]
            );
            await c.query(`DELETE FROM medical_cards WHERE patient_id = ANY($1::int[])`, [drugie]);
            await c.query(`DELETE FROM patients WHERE id = ANY($1::int[])`, [drugie]);
          }
          await c.query(
            `UPDATE patients
             SET user_id = $1,
                 phone = COALESCE($2, phone),
                 email = COALESCE(NULLIF($3, ''), email),
                 address = COALESCE($4, address),
                 passport_enc = CASE WHEN $5 = '' THEN passport_enc ELSE pgp_sym_encrypt($5, $6) END,
                 passport_last4 = COALESCE($7, passport_last4),
                 policy_number = COALESCE($8, policy_number)
             WHERE id = $9`,
            [u.rows[0].id, b.phone || null, b.email || '', b.address || null, passport, process.env.APP_KEY, last4, b.policy_number || null, patientId]
          );
        }
        return u.rows[0].id;
      });
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.patch('/nastroyki', nuzhno(), async (req, res, next) => {
    try {
      const b = req.body || {};
      const theme = b.theme ?? req.user.settings.theme;
      const dateFormat = b.date_format ?? req.user.settings.date_format;
      const numberFormat = b.number_format ?? req.user.settings.number_format;
      const pageSize = Number(req.user.settings.page_size || 10);
      const language = b.language ?? req.user.settings.language ?? 'ru';
      let filters = b.saved_filters ?? req.user.settings.saved_filters;
      if (!['light', 'dark'].includes(theme)) throw sayt(400, 'TEMA', 'Тема: light или dark');
      if (!['dd.MM.yyyy', 'yyyy-MM-dd'].includes(dateFormat)) throw sayt(400, 'DATA', 'Неизвестный формат даты');
      if (!['ru', 'en'].includes(numberFormat)) throw sayt(400, 'CHISLO', 'Неизвестный формат чисел');
      if (![10, 20, 50].includes(pageSize)) throw sayt(400, 'STRANICA', 'Размер страницы: 10, 20 или 50');
      if (!['ru', 'en'].includes(language)) throw sayt(400, 'YAZYK', 'Язык: ru или en');
      if (!Array.isArray(filters)) throw sayt(400, 'FILTR', 'Сохранённые фильтры передаются списком');
      filters = filters.slice(0, 20).map((f) => ({
        name: String(f.name || '').slice(0, 80),
        page: String(f.page || '').slice(0, 40),
        query: f.query && typeof f.query === 'object' ? f.query : {},
      })).filter((f) => f.name && f.page);
      await vTranzakcii(req, (c) => c.query(
        `UPDATE user_settings
         SET theme = $2, date_format = $3, number_format = $4, page_size = $5, saved_filters = $6::jsonb, language = $7
         WHERE user_id = $1`,
        [req.user.id, theme, dateFormat, numberFormat, pageSize, JSON.stringify(filters), language]
      ));
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
