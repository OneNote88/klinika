const express = require('express');
const path = require('path');
const PDFDocument = require('pdfkit');
const { vTranzakcii, sayt } = require('../server/sreda');
const { nuzhno } = require('../server/zashita');

const SHRIFT = path.join(__dirname, '..', '..', 'baza', 'shrift', 'PTSans-Regular.ttf');

function pdfBuffer(text) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 56, size: 'A4' });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.font(SHRIFT);
    doc.fillColor('#6d1528').fontSize(18).text('Юсуповская больница');
    doc.fillColor('#6b6560').fontSize(10).text('Учебная информационная система. г. Москва, ул. Нагорная, д. 17, корп. 6');
    doc.moveDown();
    doc.fillColor('#1c1a19').fontSize(12);
    String(text).split('\n').forEach((line) => doc.text(line || ' '));
    doc.end();
  });
}

function router() {
  const r = express.Router();

  async function dostup(c, user, patientId, registrarOk) {
    if (user.role === 'registrar' && registrarOk && user.permissions.includes('documents.read')) return;
    const see = await c.query(`SELECT vidit_meddannye($1, $2) AS ok`, [user.id, patientId]);
    if (!see.rows[0].ok) throw sayt(403, 'NET_PRAV', 'Нет доступа к документу');
    if (user.role === 'admin') throw sayt(403, 'NET_PRAV', 'Администратор не открывает медицинские документы');
  }

  r.get('/', nuzhno(), async (req, res, next) => {
    try {
      const rows = await vTranzakcii(req, async (c) => {
        const params = [];
        let where = 'd.status = \'active\'';
        if (req.user.role === 'patient') {
          params.push(req.user.patient_id);
          where += ` AND d.patient_id = $${params.length}`;
        } else if (req.user.role === 'doctor') {
          params.push(req.user.id);
          where += ` AND vidit_meddannye($${params.length}, d.patient_id)`;
        } else if (req.user.role === 'registrar' && req.user.permissions.includes('documents.read')) {
          if (req.query.patient_id) {
            params.push(Number(req.query.patient_id));
            where += ` AND d.patient_id = $${params.length}`;
          }
        } else if (req.user.role === 'nurse') {
          throw sayt(403, 'NET_PRAV', 'Документы выдаёт врач');
        } else {
          throw sayt(403, 'NET_PRAV', 'Нет доступа к документам');
        }
        const q = await c.query(
          `SELECT d.id, d.patient_id, d.doc_type, d.title, d.version, d.status, d.created_at, p.full_name AS pacient
           FROM documents d
           JOIN patients p ON p.id = d.patient_id
           WHERE ${where}
           ORDER BY d.created_at DESC
           LIMIT 200`,
          params
        );
        return q.rows;
      });
      res.json(rows);
    } catch (e) { next(e); }
  });

  r.get('/:id/pdf', nuzhno(), async (req, res, next) => {
    try {
      const docRow = await vTranzakcii(req, async (c) => {
        const q = await c.query(`SELECT * FROM documents WHERE id = $1 AND status = 'active'`, [req.params.id]);
        if (!q.rows[0]) throw sayt(404, 'NET', 'Документ не найден');
        await dostup(c, req.user, q.rows[0].patient_id, true);
        return q.rows[0];
      });
      const buf = await pdfBuffer(`${docRow.title}\nВерсия ${docRow.version}\n\n${docRow.body}`);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="dokument-${docRow.id}.pdf"`);
      res.send(buf);
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router, pdfBuffer };
