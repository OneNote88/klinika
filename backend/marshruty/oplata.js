const express = require('express');
const { vTranzakcii, sayt } = require('../server/sreda');
const prov = require('../server/proverka');
const { nuzhno } = require('../server/zashita');

function router() {
  const r = express.Router();

  r.get('/', nuzhno('invoices.read'), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => {
        const params = [];
        let where = 'TRUE';
        if (req.user.role === 'patient') {
          params.push(req.user.patient_id);
          where = `v.patient_id = $${params.length}`;
        } else if (req.user.role !== 'registrar') {
          throw sayt(403, 'NET_PRAV', 'Счета смотрят пациент и регистратор');
        }
        if (req.query.patient_id && req.user.role === 'registrar') {
          params.push(Number(req.query.patient_id));
          where += ` AND v.patient_id = $${params.length}`;
        }
        const q = await c.query(
          `SELECT v.id, v.patient_id, v.appointment_id, v.status, v.discount, v.nachisleno, v.oplacheno,
                  (v.nachisleno - v.discount - v.oplacheno) AS dolg, p.full_name AS pacient, v.created_at
           FROM v_schet v
           JOIN patients p ON p.id = v.patient_id
           WHERE ${where}
           ORDER BY v.id DESC
           LIMIT 200`,
          params
        );
        return q.rows;
      });
      res.json(rows);
    } catch (e) { next(e); }
  });

  r.get('/:id/platezhi', nuzhno('invoices.read'), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => {
        const inv = await c.query(`SELECT patient_id FROM invoices WHERE id = $1`, [req.params.id]);
        if (!inv.rows[0]) throw sayt(404, 'NET', 'Счёт не найден');
        if (req.user.role === 'patient' && Number(req.user.patient_id) !== Number(inv.rows[0].patient_id)) {
          throw sayt(403, 'NET_PRAV', 'Пациент видит только свои счета');
        }
        const q = await c.query(
          `SELECT id, amount, method, kind, reason, created_at FROM payments WHERE invoice_id = $1 ORDER BY id`,
          [req.params.id]
        );
        return q.rows;
      });
      res.json(rows);
    } catch (e) { next(e); }
  });

  r.post('/:id/oplata', nuzhno('invoices.pay'), async (req, res, next) => {
    try {
      prov.trebovat(prov.summa(req.body.amount));
      if (req.body.method && !/^[a-z_]{1,20}$/.test(String(req.body.method))) {
        throw sayt(400, 'PROVERKA', 'Неизвестный способ оплаты');
      }
      const id = await vTranzakcii(req, async (c) => {
        const q = await c.query(
          `SELECT oplatit_schet($1, $2, $3, $4) AS id`,
          [req.user.id, Number(req.params.id), Number(req.body.amount), req.body.method || 'card']
        );
        return q.rows[0].id;
      });
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
