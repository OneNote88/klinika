const express = require('express');
const { vTranzakcii, sayt } = require('../server/sreda');
const prov = require('../server/proverka');
const { nuzhno } = require('../server/zashita');

function router() {
  const r = express.Router();

  r.get('/:appointmentId', nuzhno('records.read'), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => {
        const ap = await c.query(`SELECT patient_id, staff_id, status FROM appointments WHERE id = $1`, [req.params.appointmentId]);
        if (!ap.rows[0]) throw sayt(404, 'NET', 'Запись не найдена');
        const see = await c.query(`SELECT vidit_meddannye($1, $2) AS ok`, [req.user.id, ap.rows[0].patient_id]);
        if (!see.rows[0].ok) throw sayt(403, 'NET_PRAV', 'Нет доступа к медицинской записи');
        if (req.user.role === 'registrar') {
          throw sayt(403, 'NET_PRAV', 'Регистратор не открывает текст заключения');
        }
        const q = await c.query(
          `SELECT mr.id, mr.version, mr.complaints, mr.exam, mr.conclusion, mr.recommendations,
                  mr.signed, mr.change_reason, mr.created_at, s.full_name AS vrach,
                  COALESCE(array_agg(d.id) FILTER (WHERE d.id IS NOT NULL), '{}') AS diagnosis_ids,
                  COALESCE(string_agg(d.code || ' ' || d.name, ', '), '') AS diagnozy
           FROM medical_records mr
           JOIN staff s ON s.id = mr.author_staff_id
           LEFT JOIN record_diagnoses rd ON rd.record_id = mr.id
           LEFT JOIN diagnoses d ON d.id = rd.diagnosis_id
           WHERE mr.appointment_id = $1
           GROUP BY mr.id, s.full_name
           ORDER BY mr.version`,
          [req.params.appointmentId]
        );
        return q.rows;
      });
      res.json(rows);
    } catch (e) { next(e); }
  });

  r.post('/', nuzhno('records.write'), async (req, res, next) => {
    try {
      const b = req.body || {};
      prov.trebovat(prov.celoe(b.appointment_id, 'пациент на приёме'));
      prov.trebovat(prov.text(b.complaints, 'Жалобы', 3));
      prov.trebovat(prov.text(b.conclusion, 'Заключение', 3));
      prov.trebovat(prov.dlina(b.complaints, 'Жалобы', 4000));
      prov.trebovat(prov.dlina(b.exam, 'Осмотр', 4000));
      prov.trebovat(prov.dlina(b.conclusion, 'Заключение', 4000));
      prov.trebovat(prov.dlina(b.recommendations, 'Рекомендации', 2000));
      if (String(b.reason || '').trim() && String(b.reason).trim().length < 3) {
        throw sayt(400, 'PROVERKA', 'Причина новой версии: не короче 3 символов');
      }
      const id = await vTranzakcii(req, async (c) => {
        const q = await c.query(
          `SELECT podpisat_medzapis($1, $2, $3, $4, $5, $6, $7::int[], $8) AS id`,
          [
            req.user.id,
            Number(b.appointment_id),
            b.complaints || '',
            b.exam || '',
            b.conclusion || '',
            b.recommendations || '',
            Array.isArray(b.diagnoses) ? b.diagnoses.map(Number) : [],
            b.reason || '',
          ]
        );
        return q.rows[0].id;
      });
      res.status(201).json({ id });
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
