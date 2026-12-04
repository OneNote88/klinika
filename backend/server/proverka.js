const { sayt } = require('./sreda');

function razobratDatu(value) {
  const v = String(value || '').trim();
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  dt.setHours(0, 0, 0, 0);
  return dt;
}

function segodnya() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function first(list) {
  return list.find(Boolean) || '';
}

function fio(value) {
  const v = String(value || '').trim();
  if (v.length < 3 || v.length > 120) return 'ФИО: от 3 до 120 символов';
  if (!/^[\p{L}\s.'-]+$/u.test(v)) return 'ФИО: только буквы, пробел, дефис или точка';
  return '';
}

function maskTelefon(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits[0] === '8') digits = `7${digits.slice(1)}`;
  if (digits[0] !== '7') digits = `7${digits}`;
  digits = digits.slice(0, 11);
  const rest = digits.slice(1);
  let out = '+7';
  if (rest.length) out += ` ${rest.slice(0, 3)}`;
  if (rest.length > 3) out += ` ${rest.slice(3, 6)}`;
  if (rest.length > 6) out += ` ${rest.slice(6, 8)}`;
  if (rest.length > 8) out += ` ${rest.slice(8, 10)}`;
  return out;
}

function phone(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  if (!/^\+7 \d{3} \d{3} \d{2} \d{2}$/.test(v)) return 'Телефон введите полностью: +7 901 500 31 81';
  return '';
}

function email(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  if (v.length > 120 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return 'Почта указана неверно';
  return '';
}

function birth(value) {
  const d = razobratDatu(value);
  if (!d) return 'Дата рождения: укажите существующую дату';
  if (d > segodnya()) return 'Дата рождения не может быть в будущем';
  if (d.getFullYear() < 1900) return 'Дата рождения не раньше 1900 года';
  return '';
}

function login(value) {
  const v = String(value || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(v)) return 'Логин: 3–40 символов, латиница, цифры, точка или дефис';
  return '';
}

function password(value) {
  const v = String(value || '');
  if (v.length < 8 || v.length > 72) return 'Пароль: от 8 до 72 символов';
  return '';
}

function timeHM(value) {
  if (!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(value || '').trim())) return 'Время укажите как ЧЧ:ММ';
  return '';
}

function dateNotPast(value, label) {
  const d = razobratDatu(value);
  if (!d) return `Поле «${label}»: укажите существующую дату`;
  if (d < segodnya()) return `Поле «${label}»: нельзя выбрать прошедшую дату`;
  return '';
}

function period(from, to) {
  const a = razobratDatu(from);
  const b = razobratDatu(to);
  if (!a || !b) return 'Укажите существующие даты начала и окончания';
  if (a > b) return 'Дата окончания не может быть раньше даты начала';
  return '';
}

function summa(value) {
  const n = typeof value === 'number' ? value : Number(String(value ?? '').trim().replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return 'Сумма оплаты должна быть больше нуля';
  const kop = Math.round(n * 100);
  if (Math.abs(n * 100 - kop) > 0.001) return 'Сумма: не больше двух знаков после запятой';
  return '';
}

function text(value, label, min) {
  if (String(value || '').trim().length < min) return `${label}: не короче ${min} символов`;
  return '';
}

function dlina(value, label, max) {
  if (String(value || '').length > max) return `${label}: не длиннее ${max} символов`;
  return '';
}

function celoe(value, label) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) return `Выберите «${label}»`;
  return '';
}

function trebovat(message) {
  if (message) throw sayt(400, 'PROVERKA', message);
}

module.exports = {
  fio, phone, email, birth, login, password, timeHM, dateNotPast, period, summa, text, dlina, celoe, first, trebovat, razobratDatu, maskTelefon,
};
