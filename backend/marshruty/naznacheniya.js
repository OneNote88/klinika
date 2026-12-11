const express = require('express');
const { vTranzakcii, sayt } = require('../server/sreda');
const prov = require('../server/proverka');
const { nuzhno } = require('../server/zashita');

function router() {
  const r = express.Router();

  r.get('/', nuzhno(), async (req, res, next) => {
    try {
      if (!req.user.permissions.includes('orders.read') && !req.user.permissions.includes('orders.create') && req.user.role !== 'patient') {
        throw sayt(403, 'NET_PRAV', 'Нет доступа к назначениям');
      }
      const rows = await vTranzakcii(req, async (c) => {
        const params = [];
        let where = 'TRUE';
        if (req.user.role === 'patient') {
          params.push(req.user.patient_id);
          where = `o.patient_id = $${params.length}`;
        } else if (req.user.role === 'doctor') {
          params.push(req.user.id);
          where = `s.user_id = $${params.length}`;
        } else if (req.user.role === 'nurse') {
          where = `o.status IN ('assigned', 'in_progress', 'done', 'impossible')`;
        }
        if (req.query.status) {
          params.push(req.query.status);
          where += ` AND o.status = $${params.length}`;
        }
        if (req.query.q) {
          params.push(`%${String(req.query.q).trim()}%`);
          where += ` AND (p.full_name ILIKE $${params.length} OR o.title ILIKE $${params.length})`;
        }
        const q = await c.query(
          `SELECT o.id, o.patient_id, o.status, o.order_kind, o.title, o.dosage, o.period_text, o.fail_reason,
                  o.study_id, o.appointment_id, p.full_name AS pacient, s.full_name AS vrach, st.name AS issledovanie
           FROM orders o
           JOIN patients p ON p.id = o.patient_id
           JOIN staff s ON s.id = o.doctor_staff_id
           LEFT JOIN studies st ON st.id = o.study_id
           WHERE ${where}
           ORDER BY o.id DESC
           LIMIT 200`,
          params
        );
        return q.rows;
      });
      res.json(rows);
    } catch (e) { next(e); }
  });

  r.get('/spravka', nuzhno('orders.create'), async (req, res, next) => {
    try {
      const data = await vTranzakcii(req, async (c) => {
        const zapisi = await c.query(
          `SELECT a.id, p.full_name AS pacient, s.full_name AS vrach,
                  sl.slot_date, to_char(sl.starts_at, 'HH24:MI') AS starts_at, a.status
           FROM appointments a
           JOIN patients p ON p.id = a.patient_id
           JOIN staff s ON s.id = a.staff_id
           LEFT JOIN schedule_slots sl ON sl.id = a.slot_id
           WHERE a.status NOT IN ('cancelled', 'noshow', 'rescheduled')
           ORDER BY sl.slot_date DESC NULLS LAST, a.id DESC
           LIMIT 100`
        );
        const studies = await c.query(`SELECT id, name, unit FROM studies ORDER BY name`);
        return { zapisi: zapisi.rows, studies: studies.rows };
      });
      res.json(data);
    } catch (e) { next(e); }
  });

  r.post('/', nuzhno('orders.create'), async (req, res, next) => {
    try {
      if (req.user.role !== 'doctor') throw sayt(403, 'NET_PRAV', 'Назначение создаёт врач');
      const b = req.body || {};
      const kinds = ['lab', 'diag', 'procedure', 'treatment', 'consult', 'repeat'];
      prov.trebovat(prov.celoe(b.appointment_id, 'пациент на приёме'));
      if (!kinds.includes(b.order_kind)) throw sayt(400, 'PROVERKA', 'Выберите вид назначения');
      prov.trebovat(prov.text(b.title, 'Название назначения', 2));
      if (b.order_kind === 'lab') prov.trebovat(prov.celoe(b.study_id, 'исследование'));
      prov.trebovat(prov.dlina(b.dosage, 'Дозировка', 200));
      prov.trebovat(prov.dlina(b.period_text, 'Период', 200));
      const id = await vTranzakcii(req, async (c) => {
        const q = await c.query(
          `SELECT sozdat_naznachenie($1, $2, $3, $4, $5, $6, $7, $8) AS id`,
          [req.user.id, Number(b.appointment_id), b.order_kind, b.title || '', b.study_id || null, b.service_id || null, b.dosage || '', b.period_text || '']
        );
        return q.rows[0].id;
      });
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.post('/:id/vypolnit', nuzhno('orders.perform'), async (req, res, next) => {
    try {
      const b = req.body || {};
      if (b.impossible) prov.trebovat(prov.text(b.reason, 'Причина', 3));
      else if (String(b.indicators || '').trim().length < 2 && String(b.result || '').trim().length < 2) {
        throw sayt(400, 'PROVERKA', 'Укажите показатели или результат процедуры');
      }
      await vTranzakcii(req, (c) => c.query(
        `SELECT vypolnit_naznachenie($1, $2, $3, $4, $5, $6, $7)`,
        [req.user.id, Number(req.params.id), !!b.impossible, b.reason || '', b.indicators || '', b.result || '', b.comment || '']
      ));
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
