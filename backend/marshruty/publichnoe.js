const express = require('express');
const { pool } = require('../server/sreda');

function router() {
  const r = express.Router();

  r.get('/otdeleniya', async (req, res, next) => {
    try {
      const q = await pool.query(
        `SELECT d.id, d.name, d.profile,
                (SELECT count(*) FROM staff s WHERE s.department_id = d.id AND s.staff_kind = 'doctor' AND s.status = 'active') AS vrachey
         FROM departments d ORDER BY d.name`
      );
      res.json(q.rows);
    } catch (e) { next(e); }
  });

  r.get('/vrachi', async (req, res, next) => {
    try {
      const q = await pool.query(
        `SELECT s.id, s.full_name, s.position, s.category, s.department_id,
                d.name AS otdelenie, l.name AS specialnost, rm.number AS kabinet
         FROM staff s
         JOIN departments d ON d.id = s.department_id
         JOIN lookups l ON l.id = s.specialty_id
         LEFT JOIN rooms rm ON rm.id = s.room_id
         WHERE s.staff_kind = 'doctor' AND s.status = 'active'
           AND ($1::int IS NULL OR s.department_id = $1)
         ORDER BY s.full_name`,
        [req.query.otdelenie ? Number(req.query.otdelenie) : null]
      );
      res.json(q.rows);
    } catch (e) { next(e); }
  });

  r.get('/vrachi/:id', async (req, res, next) => {
    try {
      const q = await pool.query(
        `SELECT s.id, s.full_name, s.position, s.category, s.department_id,
                d.name AS otdelenie, d.profile, l.name AS specialnost, rm.number AS kabinet
         FROM staff s
         JOIN departments d ON d.id = s.department_id
         JOIN lookups l ON l.id = s.specialty_id
         LEFT JOIN rooms rm ON rm.id = s.room_id
         WHERE s.id = $1 AND s.staff_kind = 'doctor'`,
        [req.params.id]
      );
      if (!q.rows[0]) return res.status(404).json({ kod: 'NET', soobshenie: 'Врач не найден' });
      res.json(q.rows[0]);
    } catch (e) { next(e); }
  });

  r.get('/uslugi', async (req, res, next) => {
    try {
      const q = await pool.query(
        `SELECT s.id, s.name, s.service_type, s.price, s.duration_min, s.department_id, d.name AS otdelenie
         FROM services s
         LEFT JOIN departments d ON d.id = s.department_id
         WHERE s.active
           AND ($1::int IS NULL OR s.department_id = $1)
         ORDER BY d.name NULLS LAST, s.name`,
        [req.query.otdelenie ? Number(req.query.otdelenie) : null]
      );
      res.json(q.rows);
    } catch (e) { next(e); }
  });

  r.get('/sloty', async (req, res, next) => {
    try {
      const q = await pool.query(
        `SELECT id, slot_date, to_char(starts_at, 'HH24:MI') AS starts_at, duration_min, status,
                staff_id, vrach, specialnost, department_id, otdelenie, kabinet
         FROM v_sloty
         WHERE status = 'free'
           AND slot_date >= CURRENT_DATE
           AND slot_date <= CURRENT_DATE + 14
           AND ($1::int IS NULL OR staff_id = $1)
           AND ($2::date IS NULL OR slot_date = $2)
           AND ($3::int IS NULL OR department_id = $3)
         ORDER BY slot_date, starts_at, vrach
         LIMIT 500`,
        [
          req.query.vrach ? Number(req.query.vrach) : null,
          req.query.data || null,
          req.query.otdelenie ? Number(req.query.otdelenie) : null,
        ]
      );
      res.json(q.rows);
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
