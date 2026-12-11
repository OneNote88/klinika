const crypto = require('crypto');
const { pool, sayt } = require('./sreda');

async function sessia(req, res, next) {
  try {
    const token = req.cookies && req.cookies.sessiya;
    if (!token) return next();
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const q = await pool.query(
      `SELECT u.id, u.login, u.full_name, u.status, r.code AS role, r.name AS role_name, s.expires_at,
              (SELECT id FROM patients WHERE user_id = u.id) AS patient_id,
              (SELECT id FROM staff WHERE user_id = u.id) AS staff_id,
              us.theme, us.date_format, us.number_format, us.page_size, us.saved_filters, us.language
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN user_settings us ON us.user_id = u.id
       WHERE s.token_hash = $1`,
      [hash]
    );
    const row = q.rows[0];
    if (!row || row.status !== 'active' || new Date(row.expires_at) < new Date()) return next();
    const perms = await pool.query(
      `SELECT p.code
       FROM users u
       JOIN role_permissions rp ON rp.role_id = u.role_id
       JOIN permissions p ON p.id = rp.permission_id
       WHERE u.id = $1`,
      [row.id]
    );
    req.user = {
      id: row.id,
      login: row.login,
      full_name: row.full_name,
      role: row.role,
      role_name: row.role_name,
      patient_id: row.patient_id,
      staff_id: row.staff_id,
      permissions: perms.rows.map((r) => r.code),
      page_size: row.page_size || 10,
      settings: {
        theme: row.theme || 'light',
        date_format: row.date_format || 'dd.MM.yyyy',
        number_format: row.number_format || 'ru',
        page_size: row.page_size || 10,
        saved_filters: Array.isArray(row.saved_filters) ? row.saved_filters : [],
        language: row.language === 'en' ? 'en' : 'ru',
      },
    };
    next();
  } catch (e) {
    next(e);
  }
}

function csrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.path === '/api/openapi.json') return next();
  if (req.get('x-klinika') !== '1') {
    return res.status(403).json({ kod: 'CSRF', soobshenie: 'Запрос отклонён: нет признака интерфейса клиники' });
  }
  next();
}

function nuzhno(code) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ kod: 'NET_VHODA', soobshenie: 'Нужно войти в систему' });
    if (code && !req.user.permissions.includes(code)) {
      pool.query(
        `INSERT INTO audit_log (user_id, action, outcome, object_type, object_id, new_value, ip, correlation_id)
         VALUES ($1, 'DENY', 'denied', 'permission', $2, $3::jsonb, $4, $5)`,
        [req.user.id, code, JSON.stringify({ path: req.path }), (req.ip || '').slice(0, 80), req.correlation || null]
      ).catch(() => {});
      return res.status(403).json({ kod: 'NET_PRAV', soobshenie: 'Недостаточно прав' });
    }
    next();
  };
}

function vhodObyazatelen(req, res, next) {
  if (!req.user) return next(sayt(401, 'NET_VHODA', 'Нужно войти в систему'));
  next();
}

function cookieSessii(res, token) {
  res.cookie('sessiya', token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 12 * 60 * 60 * 1000,
  });
}

module.exports = { sessia, csrf, nuzhno, vhodObyazatelen, cookieSessii };
