const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { vTranzakcii, sayt } = require('../server/sreda');
const prov = require('../server/proverka');
const { nuzhno } = require('../server/zashita');

function routerPolzovateli() {
  const r = express.Router();
  r.get('/', nuzhno('users.manage'), async (req, res, next) => {
    try {
      const data = await vTranzakcii(req, async (c) => {
        const like = String(req.query.q || '').trim();
        const rows = (await c.query(
          `SELECT u.id, u.login, u.full_name, u.phone, u.email, u.status, u.block_reason, r.code AS role, r.name AS role_name
           FROM users u JOIN roles r ON r.id = u.role_id
           WHERE ($1::text IS NULL OR u.login ILIKE $1 OR r.name ILIKE $1)
           ORDER BY u.status, u.login`,
          [like ? `%${like}%` : null]
        )).rows.map((row) => ({
          id: row.id,
          login: row.login,
          role: row.role,
          role_name: row.role_name,
          status: row.status,
          block_reason: row.block_reason,
          lichnoe_hash: crypto.createHash('sha256').update(`${row.full_name}|${row.phone || ''}|${row.email || ''}`).digest('hex'),
        }));
        const itogo = (await c.query(
          `SELECT count(*)::int AS vsego,
                  count(*) FILTER (WHERE status = 'active')::int AS rabochie,
                  count(*) FILTER (WHERE status = 'blocked')::int AS zablokirovannye,
                  (SELECT count(DISTINCT user_id)::int FROM sessions WHERE expires_at > now()) AS v_seti
           FROM users`
        )).rows[0];
        return { rows, itogo };
      });
      res.json(data);
    } catch (e) { next(e); }
  });

  r.post('/', nuzhno('users.manage'), async (req, res, next) => {
    try {
      const b = req.body || {};
      const login = String(b.login || '').trim().toLowerCase();
      const password = String(b.password || '');
      prov.trebovat(prov.login(login));
      prov.trebovat(prov.password(password));
      prov.trebovat(prov.fio(b.full_name));
      prov.trebovat(prov.phone(b.phone));
      prov.trebovat(prov.email(b.email));
      const hash = await bcrypt.hash(password, 6);
      const id = await vTranzakcii(req, async (c) => {
        const role = await c.query(`SELECT id, code FROM roles WHERE code = $1`, [b.role]);
        if (!role.rows[0]) throw sayt(400, 'ROL', 'Неизвестная роль');
        if (role.rows[0].code === 'patient') {
          throw sayt(403, 'PACIENT', 'Администратор БД не создаёт и не изменяет учётные записи пациентов');
        }
        const u = await c.query(
          `INSERT INTO users (login, password_hash, full_name, phone, email, role_id)
           VALUES ($1, $2, $3, $4, NULLIF($5, ''), $6) RETURNING id`,
          [login, hash, String(b.full_name || '').trim(), b.phone || null, b.email || '', role.rows[0].id]
        );
        await c.query(`INSERT INTO user_settings (user_id) VALUES ($1)`, [u.rows[0].id]);
        if (role.rows[0].code === 'patient') {
          if (!b.birth_date || !['m', 'f'].includes(b.sex) || !b.consent) {
            throw sayt(400, 'PACIENT', 'Для пациента нужны дата рождения, пол и согласие');
          }
          const p = await c.query(
            `INSERT INTO patients (user_id, full_name, birth_date, sex, phone, email, consent)
             VALUES ($1, $2, $3, $4, $5, NULLIF($6, ''), true) RETURNING id`,
            [u.rows[0].id, b.full_name, b.birth_date, b.sex, b.phone || null, b.email || '']
          );
          await c.query(`INSERT INTO medical_cards (patient_id) VALUES ($1)`, [p.rows[0].id]);
        }
        if (role.rows[0].code === 'doctor' || role.rows[0].code === 'nurse') {
          const vrach = role.rows[0].code === 'doctor';
          if (vrach && !b.department_id) throw sayt(400, 'OTDEL', 'Для врача выберите отделение');
          const spec = await c.query(`SELECT id FROM lookups WHERE kind = 'specialty' ORDER BY id LIMIT 1`);
          if (!spec.rows[0]) throw sayt(400, 'OTDEL', 'В справочнике нет специальности');
          await c.query(
            `INSERT INTO staff (user_id, full_name, position, specialty_id, category, department_id, room_id, staff_kind)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [u.rows[0].id, b.full_name, b.position || (vrach ? 'Врач' : 'Медицинская сестра'), b.specialty_id || spec.rows[0].id, b.category || null, vrach ? b.department_id : null, b.room_id || null, vrach ? 'doctor' : 'nurse']
          );
        }
        return u.rows[0].id;
      });
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.patch('/:id', nuzhno('users.manage'), async (req, res, next) => {
    try {
      const status = req.body.status;
      const reason = String(req.body.reason || '').trim();
      if (!['active', 'blocked'].includes(status)) throw sayt(400, 'STATUS', 'Статус: active или blocked');
      if (status === 'blocked' && reason.length < 3) throw sayt(400, 'STATUS', 'Укажите причину блокировки');
      if (Number(req.params.id) === req.user.id && status === 'blocked') {
        throw sayt(400, 'STATUS', 'Нельзя заблокировать свою учётную запись');
      }
      await vTranzakcii(req, async (c) => {
        const who = await c.query(
          `SELECT r.code FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`,
          [req.params.id]
        );
        if (!who.rows[0]) throw sayt(404, 'NET', 'Учётная запись не найдена');
        if (who.rows[0].code === 'patient') {
          throw sayt(403, 'PACIENT', 'Администратор БД не изменяет учётные записи пациентов');
        }
        await c.query(
          `UPDATE users SET status = $2, block_reason = CASE WHEN $2 = 'blocked' THEN $3 ELSE NULL END WHERE id = $1`,
          [req.params.id, status, reason]
        );
      });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return r;
}

function routerRoli() {
  const r = express.Router();
  r.get('/', nuzhno('roles.manage'), async (req, res, next) => {
    try {
      const data = await vTranzakcii(req, async (c) => {
        const roles = await c.query(`SELECT id, code, name FROM roles ORDER BY id`);
        const perms = await c.query(`SELECT id, code, name FROM permissions ORDER BY code`);
        const links = await c.query(`SELECT role_id, permission_id FROM role_permissions`);
        return { roles: roles.rows, permissions: perms.rows, links: links.rows };
      });
      res.json(data);
    } catch (e) { next(e); }
  });

  r.put('/:id', nuzhno('roles.manage'), async (req, res, next) => {
    try {
      const codes = Array.isArray(req.body.codes) ? req.body.codes.map(String) : [];
      if (codes.some((code) => !/^[a-z0-9._]+$/.test(code))) throw sayt(400, 'ROL', 'Код права указан неверно');
      await vTranzakcii(req, async (c) => {
        const role = await c.query(`SELECT code FROM roles WHERE id = $1`, [req.params.id]);
        if (!role.rows[0]) throw sayt(404, 'NET', 'Роль не найдена');
        if (role.rows[0].code === 'admin' && !codes.includes('users.manage')) {
          throw sayt(400, 'ROL', 'У администратора остаётся право управлять пользователями');
        }
        await c.query(`DELETE FROM role_permissions WHERE role_id = $1`, [req.params.id]);
        await c.query(
          `INSERT INTO role_permissions (role_id, permission_id)
           SELECT $1, id FROM permissions WHERE code = ANY($2::text[])`,
          [req.params.id, codes]
        );
      });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });
  return r;
}

function routerStruktura() {
  const r = express.Router();
  r.get('/otdeleniya', nuzhno('departments.manage'), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => (await c.query(
        `SELECT d.id, d.name, d.profile,
                COALESCE(json_agg(json_build_object('id', rm.id, 'number', rm.number, 'room_type', rm.room_type, 'equipment_note', rm.equipment_note))
                  FILTER (WHERE rm.id IS NOT NULL), '[]') AS rooms
         FROM departments d
         LEFT JOIN rooms rm ON rm.department_id = d.id
         GROUP BY d.id ORDER BY d.name`
      )).rows);
      res.json(rows);
    } catch (e) { next(e); }
  });
  r.post('/otdeleniya', nuzhno('departments.manage'), async (req, res, next) => {
    try {
      const b = req.body || {};
      prov.trebovat(prov.first([
        prov.text(b.name, 'Название отделения', 2),
        prov.text(b.profile, 'Профиль', 2),
        prov.dlina(b.name, 'Название отделения', 120),
        prov.dlina(b.profile, 'Профиль', 200),
      ]));
      const id = await vTranzakcii(req, async (c) => (await c.query(
        `INSERT INTO departments (name, profile) VALUES ($1, $2) RETURNING id`,
        [String(req.body.name || '').trim(), String(req.body.profile || '').trim()]
      )).rows[0].id);
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });
  r.post('/kabinety', nuzhno('departments.manage'), async (req, res, next) => {
    try {
      const b = req.body || {};
      prov.trebovat(prov.celoe(b.department_id, 'отделение'));
      prov.trebovat(prov.text(b.number, 'Номер кабинета', 1));
      prov.trebovat(prov.dlina(b.number, 'Номер кабинета', 20));
      prov.trebovat(prov.text(b.room_type || 'Кабинет', 'Тип кабинета', 2));
      const id = await vTranzakcii(req, async (c) => (await c.query(
        `INSERT INTO rooms (department_id, number, room_type, equipment_note) VALUES ($1, $2, $3, $4) RETURNING id`,
        [b.department_id, String(b.number), String(b.room_type), b.equipment_note || null]
      )).rows[0].id);
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });
  r.get('/oborudovanie', nuzhno('equipment.manage'), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => (await c.query(
        `SELECT e.id, e.name, e.inventory_no, e.state, e.last_service, d.name AS otdelenie, rm.number AS kabinet
         FROM equipment e
         JOIN departments d ON d.id = e.department_id
         LEFT JOIN rooms rm ON rm.id = e.room_id
         ORDER BY e.inventory_no`
      )).rows);
      res.json(rows);
    } catch (e) { next(e); }
  });
  r.post('/oborudovanie', nuzhno('equipment.manage'), async (req, res, next) => {
    try {
      const b = req.body || {};
      prov.trebovat(prov.text(b.name, 'Название оборудования', 2));
      prov.trebovat(/^[A-Za-z0-9-]{3,40}$/.test(String(b.inventory_no || '').trim()) ? '' : 'Инвентарный номер: 3–40 символов, латиница, цифры или дефис');
      prov.trebovat(prov.celoe(b.department_id, 'отделение'));
      if (b.state && !['ok', 'service', 'broken'].includes(b.state)) throw sayt(400, 'PROVERKA', 'Состояние оборудования: ok, service или broken');
      const id = await vTranzakcii(req, async (c) => (await c.query(
        `INSERT INTO equipment (name, inventory_no, department_id, room_id, state, last_service)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [b.name, b.inventory_no, b.department_id, b.room_id || null, b.state || 'ok', b.last_service || null]
      )).rows[0].id);
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });
  return r;
}

module.exports = { routerPolzovateli, routerRoli, routerStruktura };
