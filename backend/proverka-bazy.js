const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const pool = new Pool({ host: '127.0.0.1', port: 5433, user: 'klinika', password: 'klinika', database: 'klinika' });

(async () => {
  const u = await pool.query("select login, password_hash from users where login = 'pacient'");
  console.log(u.rows[0].password_hash);
  console.log('match', await bcrypt.compare('Klinika2026', u.rows[0].password_hash));
  const c = await pool.query('select (select count(*) from schedule_slots) slots, (select count(*) from appointments) appts, (select count(*) from users) users');
  console.log(c.rows[0]);
  await pool.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
