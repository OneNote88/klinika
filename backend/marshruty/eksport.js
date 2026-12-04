const express = require('express');
const { vTranzakcii } = require('../server/sreda');
const { nuzhno } = require('../server/zashita');

function den(value) {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function csv(res, name, header, rows) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  res.send('\uFEFF' + [header, ...rows].join('\n'));
}

function router() {
  const r = express.Router();

  r.get('/pacienty.csv', nuzhno('export.run'), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => (await c.query(
        `SELECT full_name, birth_date, sex, coalesce(phone, '') AS phone, coalesce(address, '') AS address
         FROM patients ORDER BY id`
      )).rows);
      csv(res, 'pacienty.csv', 'ФИО;Дата рождения;Пол;Телефон;Адрес', rows.map((r) =>
        [r.full_name, den(r.birth_date), r.sex, r.phone, r.address].join(';')));
    } catch (e) { next(e); }
  });

  r.get('/zapisi.csv', nuzhno('export.run'), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => (await c.query(
        `SELECT a.id, p.full_name AS pacient, s.full_name AS vrach, a.status, sl.slot_date, to_char(sl.starts_at, 'HH24:MI') AS vremya
         FROM appointments a
         JOIN patients p ON p.id = a.patient_id
         JOIN staff s ON s.id = a.staff_id
         LEFT JOIN schedule_slots sl ON sl.id = a.slot_id
         ORDER BY a.id`
      )).rows);
      csv(res, 'zapisi.csv', 'id;пациент;врач;статус;дата;время', rows.map((r) =>
        [r.id, r.pacient, r.vrach, r.status, den(r.slot_date), r.vremya || ''].join(';')));
    } catch (e) { next(e); }
  });

  r.get('/finansy.csv', nuzhno('export.run'), async (req, res, next) => {
    try {
      if (!req.user.permissions.includes('reports.finance')) {
        return res.status(403).json({ kod: 'NET_PRAV', soobshenie: 'Финансовый экспорт ограничен' });
      }
      const rows = await vTranzakcii(req, async (c) => (await c.query(
        `SELECT p.id, p.invoice_id, p.amount, p.method, p.kind, p.created_at FROM payments p ORDER BY p.id`
      )).rows);
      csv(res, 'finansy.csv', 'id;schet;summa;sposob;vid;data', rows.map((r) =>
        [r.id, r.invoice_id, r.amount, r.method, r.kind, r.created_at.toISOString()].join(';')));
    } catch (e) { next(e); }
  });

  r.get('/skript.sql', nuzhno('export.run'), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => (await c.query(
        `SELECT id, name, service_type, price, duration_min, department_id, active FROM services ORDER BY id`
      )).rows);
      const lines = [
        '-- Учебный SQL-дамп справочника услуг. Паспортные данные в выгрузку не входят.',
        'BEGIN;',
      ];
      for (const s of rows) {
        const name = String(s.name).replace(/'/g, "''");
        lines.push(
          `INSERT INTO services (id, name, service_type, price, duration_min, department_id, active) VALUES (${Number(s.id)}, '${name}', '${s.service_type}', ${s.price}, ${s.duration_min}, ${s.department_id || 'NULL'}, ${s.active}) ON CONFLICT (id) DO NOTHING;`
        );
      }
      lines.push('COMMIT;');
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="uslugi.sql"');
      res.send(lines.join('\n'));
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
