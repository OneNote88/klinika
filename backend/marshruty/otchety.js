const express = require('express');
const { vTranzakcii, sayt } = require('../server/sreda');
const { nuzhno } = require('../server/zashita');

function imeet(user, codes) {
  return codes.some((c) => user.permissions.includes(c));
}

function den(value) {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function router() {
  const r = express.Router();

  r.get('/zagruzka', nuzhno(), async (req, res, next) => {
    try {
      if (!imeet(req.user, ['reports.queue', 'reports.medical', 'reports.finance'])) {
        throw sayt(403, 'NET_PRAV', 'Нет доступа к отчёту загрузки');
      }
      const rows = await vTranzakcii(req, async (c) => (await c.query(
        req.user.role === 'admin'
          ? `SELECT z.staff_id, u.login AS full_name, z.otdelenie, z.priemy, z.svobodno, z.otmeny, z.neyavki
             FROM v_zagruzka z JOIN staff s ON s.id = z.staff_id JOIN users u ON u.id = s.user_id
             ORDER BY u.login`
          : `SELECT * FROM v_zagruzka WHERE ($1::int IS NULL OR staff_id = $1) ORDER BY full_name`,
        req.user.role === 'admin' ? [] : [req.user.role === 'doctor' ? req.user.staff_id : null]
      )).rows);
      res.json(rows);
    } catch (e) { next(e); }
  });

  r.get('/dohody', nuzhno('reports.finance'), async (req, res, next) => {
    try {
      const from = req.query.from || null;
      const to = req.query.to || null;
      const data = await vTranzakcii(req, async (c) => {
        const dni = await c.query(
          `SELECT den, summa FROM v_dohody_dni
           WHERE ($1::date IS NULL OR den >= $1) AND ($2::date IS NULL OR den <= $2)
           ORDER BY den`,
          [from, to]
        );
        const otd = await c.query(`SELECT * FROM v_dohody_otdeleniya ORDER BY otdelenie`);
        return { dni: dni.rows, otdeleniya: otd.rows };
      });
      res.json(data);
    } catch (e) { next(e); }
  });

  r.get('/ochered', nuzhno('reports.queue'), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => (await c.query(`SELECT * FROM v_ochered ORDER BY status`)).rows);
      res.json(rows);
    } catch (e) { next(e); }
  });

  r.get('/kachestvo', nuzhno(), async (req, res, next) => {
    try {
      if (!imeet(req.user, ['reports.medical', 'reports.finance'])) {
        throw sayt(403, 'NET_PRAV', 'Нет доступа к отчёту качества');
      }
      const row = await vTranzakcii(req, async (c) => (await c.query(`SELECT * FROM v_kachestvo`)).rows[0]);
      res.json(row);
    } catch (e) { next(e); }
  });

  r.get('/dohody.csv', nuzhno('reports.finance'), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => (await c.query(
        `SELECT den, summa FROM v_dohody_dni
         WHERE ($1::date IS NULL OR den >= $1) AND ($2::date IS NULL OR den <= $2)
         ORDER BY den`,
        [req.query.from || null, req.query.to || null]
      )).rows);
      const lines = ['Дата;Сумма', ...rows.map((r) => `${den(r.den)};${r.summa}`)];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="dohody.csv"');
      res.send('\uFEFF' + lines.join('\n'));
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
