const express = require('express');
const { vTranzakcii, sayt, stranica } = require('../server/sreda');
const prov = require('../server/proverka');
const { nuzhno } = require('../server/zashita');

function router() {
  const r = express.Router();

  r.get('/', nuzhno(), async (req, res, next) => {
    try {
      const { limit, offset, page } = stranica(req);
      const data = await vTranzakcii(req, async (c) => {
        const params = [];
        const where = [];
        if (req.user.role === 'patient') {
          params.push(req.user.id);
          where.push(`p.user_id = $${params.length}`);
        } else if (req.user.role === 'doctor') {
          params.push(req.user.id);
          where.push(`s.user_id = $${params.length}`);
        } else if (req.user.role === 'nurse') {
          throw sayt(403, 'NET_PRAV', 'Сестра работает со списком назначений');
        } else if (!req.user.permissions.includes('appointments.write') && !req.user.permissions.includes('appointments.status') && req.user.role !== 'admin') {
          throw sayt(403, 'NET_PRAV', 'Нет доступа к записям');
        }
        if (req.query.status) {
          params.push(req.query.status);
          where.push(`a.status = $${params.length}`);
        }
        if (req.query.data) {
          params.push(req.query.data);
          where.push(`sl.slot_date = $${params.length}`);
        }
        if (req.query.q) {
          params.push(`%${String(req.query.q).trim()}%`);
          where.push(`(p.full_name ILIKE $${params.length} OR s.full_name ILIKE $${params.length})`);
        }
        const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
        const total = await c.query(
          `SELECT count(*)::int AS n
           FROM appointments a
           JOIN patients p ON p.id = a.patient_id
           JOIN staff s ON s.id = a.staff_id
           LEFT JOIN schedule_slots sl ON sl.id = a.slot_id
           ${clause}`,
          params
        );
        params.push(limit, offset);
        const rows = await c.query(
          `SELECT a.id, a.status, a.source, a.comment, a.cancel_reason, a.patient_id, a.staff_id, a.service_id,
                  p.full_name AS pacient, s.full_name AS vrach, sv.name AS usluga, sv.price,
                  sl.slot_date, to_char(sl.starts_at, 'HH24:MI') AS starts_at
           FROM appointments a
           JOIN patients p ON p.id = a.patient_id
           JOIN staff s ON s.id = a.staff_id
           JOIN services sv ON sv.id = a.service_id
           LEFT JOIN schedule_slots sl ON sl.id = a.slot_id
           ${clause}
           ORDER BY sl.slot_date NULLS LAST, sl.starts_at NULLS LAST, a.id DESC
           LIMIT $${params.length - 1} OFFSET $${params.length}`,
          params
        );
        return { rows: rows.rows, total: total.rows[0].n, page, limit };
      });
      res.json(data);
    } catch (e) { next(e); }
  });

  r.post('/', nuzhno(), async (req, res, next) => {
    try {
      const b = req.body || {};
      let patientId = Number(b.patient_id);
      if (req.user.role === 'patient') patientId = req.user.patient_id;
      if (req.user.role === 'registrar') prov.trebovat(prov.celoe(patientId, 'пациент'));
      prov.trebovat(prov.celoe(b.slot_id, 'время'));
      prov.trebovat(prov.celoe(b.service_id, 'услуга'));
      prov.trebovat(prov.dlina(b.comment, 'Комментарий', 500));
      const source = req.user.role === 'patient' ? 'site' : (b.source || 'desk');
      const id = await vTranzakcii(req, async (c) => {
        const q = await c.query(
          `SELECT zapisat_na_priem($1, $2, $3, $4, $5, $6) AS id`,
          [req.user.id, patientId, Number(b.slot_id), Number(b.service_id), source, b.comment || '']
        );
        return q.rows[0].id;
      });
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.post('/:id/status', nuzhno(), async (req, res, next) => {
    try {
      const b = req.body || {};
      const statusy = ['planned', 'confirmed', 'arrived', 'in_progress', 'completed', 'cancelled', 'noshow'];
      if (!statusy.includes(b.status)) throw sayt(400, 'PROVERKA', 'Неизвестный статус записи');
      if (b.status === 'cancelled') prov.trebovat(prov.text(b.reason, 'Причина отмены', 3));
      await vTranzakcii(req, (c) => c.query(
        `SELECT smenit_status_zapisi($1, $2, $3, $4)`,
        [req.user.id, Number(req.params.id), b.status, b.reason || '']
      ));
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/:id/perenos', nuzhno(), async (req, res, next) => {
    try {
      const slotId = (req.body || {}).slot_id;
      prov.trebovat(prov.celoe(slotId, 'новый слот'));
      await vTranzakcii(req, (c) => c.query(
        `SELECT perenesti_zapis($1, $2, $3)`,
        [req.user.id, Number(req.params.id), Number(slotId)]
      ));
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  r.post('/sloty', nuzhno('schedule.write'), async (req, res, next) => {
    try {
      const b = req.body || {};
      const dlit = Number(b.duration_min || 30);
      prov.trebovat(prov.celoe(b.staff_id, 'врач'));
      prov.trebovat(prov.dateNotPast(b.slot_date, 'Дата'));
      prov.trebovat(prov.timeHM(b.starts_at));
      if (!Number.isInteger(dlit) || dlit < 5 || dlit > 240) throw sayt(400, 'PROVERKA', 'Длительность слота: от 5 до 240 минут');
      const id = await vTranzakcii(req, async (c) => {
        const doctor = await c.query(
          `SELECT id, room_id, status, staff_kind FROM staff WHERE id = $1`,
          [b.staff_id]
        );
        if (!doctor.rows[0] || doctor.rows[0].staff_kind !== 'doctor' || doctor.rows[0].status !== 'active') {
          throw sayt(400, 'VRACH', 'Слот создаётся только активному врачу');
        }
        const q = await c.query(
          `INSERT INTO schedule_slots (staff_id, room_id, slot_date, starts_at, duration_min, status)
           VALUES ($1, $2, $3, $4, $5, 'free') RETURNING id`,
          [b.staff_id, b.room_id || doctor.rows[0].room_id, b.slot_date, b.starts_at, dlit]
        );
        return q.rows[0].id;
      });
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.post('/sloty/:id/zakryt', nuzhno('schedule.write'), async (req, res, next) => {
    try {
      await vTranzakcii(req, async (c) => {
        const q = await c.query(`UPDATE schedule_slots SET status = 'blocked' WHERE id = $1 AND status = 'free' RETURNING id`, [req.params.id]);
        if (!q.rows[0]) throw sayt(400, 'SLOT', 'Закрыть можно только свободный слот');
      });
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
