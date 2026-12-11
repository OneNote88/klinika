const path = require('path');
const crypto = require('crypto');
const express = require('express');
const cookieParser = require('cookie-parser');
const { pool, otvetOshibki } = require('./sreda');
const { sessia, csrf } = require('./zashita');
const avtorizaciya = require('../marshruty/avtorizaciya');
const publichnoe = require('../marshruty/publichnoe');
const pacienty = require('../marshruty/pacienty');
const zapis = require('../marshruty/zapis');
const priem = require('../marshruty/priem');
const naznacheniya = require('../marshruty/naznacheniya');
const rezultaty = require('../marshruty/rezultaty');
const dokumenty = require('../marshruty/dokumenty');
const oplata = require('../marshruty/oplata');
const otchety = require('../marshruty/otchety');
const polzovateli = require('../marshruty/polzovateli');
const importCsv = require('../marshruty/import');
const eksport = require('../marshruty/eksport');
const rezervnaya = require('../marshruty/rezervnaya');
const { zapuskEzhednevno } = rezervnaya;
const spravochniki = require('../marshruty/spravochniki');
const { spec } = require('../marshruty/openapi');

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  req.correlation = req.get('x-correlation-id') || crypto.randomUUID();
  res.set('X-Correlation-Id', req.correlation);
  next();
});
app.use(express.json({ limit: '20mb' }));
app.use(cookieParser());
app.use(sessia);
app.use(csrf);

app.get('/api/zdorove', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, baza: true });
  } catch (e) { next(e); }
});
app.get('/api/openapi.json', (req, res) => res.json(spec()));

app.use('/api', avtorizaciya.router());
app.use('/api/publichnoe', publichnoe.router());
app.use('/api/pacienty', pacienty.router());
app.use('/api/zapisi', zapis.router());
app.use('/api/priem', priem.router());
app.use('/api/naznacheniya', naznacheniya.router());
app.use('/api/rezultaty', rezultaty.router());
app.use('/api/dokumenty', dokumenty.router());
app.use('/api/scheta', oplata.router());
app.use('/api/otchety', otchety.router());
app.use('/api/polzovateli', polzovateli.routerPolzovateli());
app.use('/api/roli', polzovateli.routerRoli());
app.use('/api/struktura', polzovateli.routerStruktura());
app.use('/api/import', importCsv.router());
app.use('/api/eksport', eksport.router());
app.use('/api/rezervnaya', rezervnaya.router());
app.use('/api/spravochniki', spravochniki.router());

if (process.env.NODE_ENV === 'production') {
  const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(dist, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  otvetOshibki(res, err);
});

async function zhdatBazu() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const r = await pool.query(`SELECT to_regclass('public.users') AS t`);
      if (r.rows[0].t) return;
    } catch (_) { /* база ещё поднимается */ }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error('PostgreSQL не готова: нет таблицы users');
}

zhdatBazu()
  .then(() => {
    const port = Number(process.env.PORT || 4000);
    app.listen(port, '0.0.0.0', () => {
      console.log(`API слушает http://localhost:${port}`);
      zapuskEzhednevno();
    });
  })
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
