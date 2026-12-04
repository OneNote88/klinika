const express = require('express');
const { vTranzakcii, sayt } = require('../server/sreda');
const prov = require('../server/proverka');
const { nuzhno } = require('../server/zashita');

const ALIAS = {
  фио: 'full_name',
  full_name: 'full_name',
  'дата рождения': 'birth_date',
  birth_date: 'birth_date',
  пол: 'sex',
  sex: 'sex',
  телефон: 'phone',
  phone: 'phone',
  адрес: 'address',
  address: 'address',
};

function razobrat(csv) {
  const lines = String(csv || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { header: [], rows: [] };
  const header = lines[0].split(';').map((s) => s.trim().toLowerCase());
  const rows = lines.slice(1).map((line, index) => {
    const cells = line.split(';');
    const obj = { stroka: index + 2 };
    header.forEach((h, i) => {
      const key = ALIAS[h];
      if (key) obj[key] = (cells[i] || '').trim();
    });
    return obj;
  });
  return { header, rows };
}

function dataIso(value) {
  const v = String(value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return null;
}

function proverit(rows) {
  const oshibki = [];
  const gotovye = [];
  rows.forEach((row) => {
    const stroka = [];
    const fio = prov.fio(row.full_name);
    if (fio) stroka.push({ stroka: row.stroka, pole: 'ФИО', znachenie: row.full_name || '', opisanie: fio });
    const birth = dataIso(row.birth_date);
    if (!birth) {
      stroka.push({ stroka: row.stroka, pole: 'Дата рождения', znachenie: row.birth_date || '', opisanie: 'Ожидается ГГГГ-ММ-ДД или ДД.ММ.ГГГГ' });
    } else {
      const data = prov.birth(birth);
      if (data) stroka.push({ stroka: row.stroka, pole: 'Дата рождения', znachenie: row.birth_date || '', opisanie: data });
    }
    const sex = String(row.sex || '').toLowerCase();
    if (!['m', 'f', 'м', 'ж', 'муж', 'жен'].includes(sex)) {
      stroka.push({ stroka: row.stroka, pole: 'Пол', znachenie: row.sex || '', opisanie: 'Ожидается м или ж' });
    }
    const phone = prov.maskTelefon(row.phone);
    const tel = prov.phone(phone);
    if (tel) stroka.push({ stroka: row.stroka, pole: 'Телефон', znachenie: row.phone || '', opisanie: tel });
    const adres = prov.dlina(row.address, 'Адрес', 300);
    if (adres) stroka.push({ stroka: row.stroka, pole: 'Адрес', znachenie: row.address || '', opisanie: adres });
    oshibki.push(...stroka);
    if (!stroka.length) {
      gotovye.push({
        full_name: String(row.full_name).trim(),
        birth_date: birth,
        sex: ['f', 'ж', 'жен'].includes(sex) ? 'f' : 'm',
        phone,
        address: row.address || '',
      });
    }
  });
  return { oshibki, gotovye };
}

function router() {
  const r = express.Router();

  r.post('/predprosmotr', nuzhno('import.run'), (req, res) => {
    const parsed = razobrat(req.body.csv);
    const check = proverit(parsed.rows);
    res.json({
      sopostavlenie: [
        { kolonka: 'ФИО', pole: 'full_name' },
        { kolonka: 'Дата рождения', pole: 'birth_date' },
        { kolonka: 'Пол', pole: 'sex' },
        { kolonka: 'Телефон', pole: 'phone' },
        { kolonka: 'Адрес', pole: 'address' },
      ],
      vsego: parsed.rows.length,
      gotovo: check.gotovye.length,
      oshibki: check.oshibki,
      mozhno: check.oshibki.length === 0 && check.gotovye.length > 0,
    });
  });

  r.post('/pacienty', nuzhno('import.run'), async (req, res, next) => {
    try {
      const parsed = razobrat(req.body.csv);
      const check = proverit(parsed.rows);
      if (check.oshibki.length || !check.gotovye.length) {
        throw sayt(400, 'IMPORT', 'Импорт остановлен: есть ошибки или нет годных строк. Данные не записаны');
      }
      const n = await vTranzakcii(req, async (c) => {
        const q = await c.query(`SELECT import_pacientov($1, $2::jsonb) AS n`, [req.user.id, JSON.stringify(check.gotovye)]);
        return q.rows[0].n;
      });
      res.json({ zagruzheno: n, otchet: `Импортировано пациентов: ${n}` });
    } catch (e) { next(e); }
  });

  return r;
}

module.exports = { router };
