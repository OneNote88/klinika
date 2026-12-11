const express = require('express');
const { vTranzakcii, sayt } = require('../server/sreda');
const EDINICY = ['ммоль/л', 'г/л', '%', 'мм рт. ст.', '°C', 'ед/л', 'без единицы'];
const prov = require('../server/proverka');
const { nuzhno } = require('../server/zashita');

function router() {
  const r = express.Router();

  r.get('/', nuzhno(), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => {
        const params = [];
        let where = 'TRUE';
        if (req.user.role === 'patient') {
          params.push(req.user.patient_id);
          where = `r.patient_id = $${params.length} AND r.status = 'released'`;
        } else if (req.user.role === 'doctor') {
          params.push(req.user.id);
          where = `EXISTS (
            SELECT 1 FROM staff s WHERE s.user_id = $${params.length}
              AND (EXISTS (SELECT 1 FROM appointments a WHERE a.patient_id = r.patient_id AND a.staff_id = s.id)
                OR EXISTS (SELECT 1 FROM orders o WHERE o.patient_id = r.patient_id AND o.doctor_staff_id = s.id))
          )`;
        } else if (req.user.role === 'nurse') {
          where = 'TRUE';
        } else if (req.user.role === 'registrar') {
          throw sayt(403, 'NET_PRAV', 'Регистратор не открывает лабораторные значения');
        } else {
          throw sayt(403, 'NET_PRAV', 'Нет доступа к результатам');
        }
        if (req.query.q) {
          params.push(`%${String(req.query.q).trim()}%`);
          where += ` AND (p.full_name ILIKE $${params.length} OR st.name ILIKE $${params.length})`;
        }
        const q = await c.query(
          `SELECT r.id, r.order_id, r.patient_id, r.value_num, r.value_text, r.unit, r.ref_low, r.ref_high,
                  r.flag, r.status, r.doctor_comment, r.created_at, st.name AS issledovanie, p.full_name AS pacient
           FROM study_results r
           JOIN studies st ON st.id = r.study_id
           JOIN patients p ON p.id = r.patient_id
           WHERE ${where}
           ORDER BY r.id DESC
           LIMIT 200`,
          params
        );
        return q.rows;
      });
      res.json(rows);
    } catch (e) { next(e); }
  });

  r.post('/', nuzhno('results.enter'), async (req, res, next) => {
    try {
      const b = req.body || {};
      const raw = String(b.value_num ?? '').trim().replace(',', '.');
      prov.trebovat(prov.celoe(b.order_id, 'назначение'));
      if (raw) {
        if (!/^-?\d+(\.\d+)?$/.test(raw) || Math.abs(Number(raw)) > 1000000) {
          throw sayt(400, 'PROVERKA', 'Числовое значение вне допустимого диапазона');
        }
      } else if (String(b.value_text || '').trim().length < 1) {
        throw sayt(400, 'PROVERKA', 'Укажите числовое значение');
      }
      const unit = String(b.unit || 'без единицы');
      if (!EDINICY.includes(unit)) throw sayt(400, 'PROVERKA', 'Выберите единицу измерения из списка');
      const id = await vTranzakcii(req, async (c) => {
        const q = await c.query(
          `SELECT vnesti_rezultat($1, $2, $3, $4) AS id`,
          [req.user.id, Number(b.order_id), raw ? Number(raw) : null, b.value_text || '']
        );
        await c.query(`UPDATE study_results SET unit = $2 WHERE id = $1`, [q.rows[0].id, unit === 'без единицы' ? null : unit]);
        return q.rows[0].id;
      });
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  r.post('/:id/vypustit', nuzhno('results.release'), async (req, res, next) => {
    try {
      const comment = String((req.body || {}).comment || '');
      if (comment.trim() && comment.trim().length < 3) throw sayt(400, 'PROVERKA', 'Комментарий врача: не короче 3 символов');
      await vTranzakcii(req, (c) => c.query(
        `SELECT vypustit_rezultat($1, $2, $3)`,
        [req.user.id, Number(req.params.id), comment]
      ));
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
