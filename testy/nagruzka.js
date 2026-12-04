const { Pool } = require('pg');
const pool = new Pool({ host: '127.0.0.1', port: 5433, user: 'klinika', password: 'klinika', database: 'klinika' });

(async () => {
  const client = await pool.connect();
  const rows = [];
  for (let i = 1; i <= 10000; i += 1) {
    rows.push({ full_name: `Нагрузка ${i}`, birth_date: '1990-01-01', sex: i % 2 ? 'm' : 'f', phone: '', address: '' });
  }
  const started = Date.now();
  try {
    await client.query('begin');
    const q = await client.query('SELECT import_pacientov($1, $2::jsonb) AS n', [2, JSON.stringify(rows)]);
    const ms = Date.now() - started;
    const count = await client.query("SELECT count(*)::int AS n FROM patients WHERE full_name LIKE 'Нагрузка %'");
    console.log(JSON.stringify({ zagruzheno: q.rows[0].n, v_tranzakcii: count.rows[0].n, ms }));
  } finally {
    await client.query('rollback');
    const left = await client.query("SELECT count(*)::int AS n FROM patients WHERE full_name LIKE 'Нагрузка %'");
    console.log(JSON.stringify({ posle_otkata: left.rows[0].n }));
    client.release();
    await pool.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
