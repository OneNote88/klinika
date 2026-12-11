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

function say(ru, en) {
  const lang = typeof localStorage === 'undefined' ? 'ru' : localStorage.getItem('yazyk');
  return lang === 'en' ? en : ru;
}

function fio(value) {
  const v = String(value || '').trim();
  if (v.length < 3 || v.length > 120) return say('ФИО: от 3 до 120 символов', 'Full name: 3 to 120 characters');
  if (!/^[\p{L}\s.'-]+$/u.test(v)) return say('ФИО: только буквы, пробел, дефис или точка', 'Full name: letters, spaces, hyphens or dots only');
  return '';
}

export function maskTelefon(value) {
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
  if (!/^\+7 \d{3} \d{3} \d{2} \d{2}$/.test(v)) return say('Телефон введите полностью: +7 901 500 31 81', 'Enter the full phone number: +7 901 500 31 81');
  return '';
}

function email(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  if (v.length > 120 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return say('Почта указана неверно', 'The email address is invalid');
  return '';
}

function birth(value) {
  const d = razobratDatu(value);
  if (!d) return say('Дата рождения: укажите существующую дату', 'Date of birth: enter a real date');
  if (d > segodnya()) return say('Дата рождения не может быть в будущем', 'Date of birth cannot be in the future');
  if (d.getFullYear() < 1900) return say('Дата рождения не раньше 1900 года', 'Date of birth cannot be before 1900');
  return '';
}

function login(value) {
  const v = String(value || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(v)) return say('Логин: 3–40 символов, латиница, цифры, точка или дефис', 'Login: 3–40 characters, Latin letters, digits, a dot or a hyphen');
  return '';
}

function password(value) {
  const v = String(value || '');
  if (v.length < 8 || v.length > 72) return say('Пароль: от 8 до 72 символов', 'Password: 8 to 72 characters');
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
  if (!Number.isFinite(n) || n <= 0) return 'Сумма должна быть числом больше нуля';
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

function lab(value) {
  const raw = String(value ?? '').trim().replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(raw)) return 'Числовое значение: укажите число';
  const n = Number(raw);
  if (!Number.isFinite(n) || Math.abs(n) > 1000000) return 'Числовое значение вне допустимого диапазона';
  return '';
}

export const proverka = {
  fio, phone, email, birth, login, password, timeHM, period, summa, text, first,
  vhod(loginValue, passwordValue) {
    if (!String(loginValue || '').trim() || !String(passwordValue || '')) return 'Введите логин и пароль';
    return '';
  },
  pacient(form) {
    return first([fio(form.full_name), birth(form.birth_date), phone(form.phone), email(form.email), dlina(form.address, 'Адрес', 300)]);
  },
  registraciya(form) {
    return first([
      fio(form.full_name), birth(form.birth_date), phone(form.phone), email(form.email), dlina(form.address, 'Адрес', 300),
      login(form.login), password(form.password),
      form.consent ? '' : say('Нужно согласие на обработку персональных данных', 'Consent to personal data processing is required'),
    ]);
  },
  polzovatel(form) {
    return first([login(form.login), password(form.password), fio(form.full_name), phone(form.phone), email(form.email)]);
  },
  kontakty(form) {
    return first([phone(form.phone), email(form.email), dlina(form.address, 'Адрес', 300)]);
  },
  slot(form) {
    const n = Number(form.duration_min || 30);
    const dlit = Number.isInteger(n) && n >= 5 && n <= 240 ? '' : 'Длительность слота: от 5 до 240 минут';
    return first([celoe(form.staff_id, 'врач'), dateNotPast(form.slot_date, 'Дата'), timeHM(form.starts_at), dlit]);
  },
  zapis(form, role) {
    return first([
      role === 'registrar' ? celoe(form.patient_id, 'пациент') : '',
      celoe(form.slot_id, 'время'),
      celoe(form.service_id, 'услуга'),
      dlina(form.comment, 'Комментарий', 500),
    ]);
  },
  otmena(reason) {
    return text(reason, 'Причина отмены', 3);
  },
  perenos(slotId) {
    return celoe(slotId, 'новый слот');
  },
  oplata(amount, dolg) {
    const raw = String(amount ?? '').trim();
    if (!raw) return '';
    const msg = summa(raw.replace(',', '.'));
    if (msg) return msg;
    if (Number(raw.replace(',', '.')) > Number(dolg) + 0.001) return 'Сумма больше задолженности по счёту';
    return '';
  },
  medzapis(form, nuzhnaPrichina) {
    const reason = String(form.reason || '').trim();
    return first([
      celoe(form.appointment_id, 'пациент на приёме'),
      text(form.complaints, 'Жалобы', 3),
      text(form.conclusion, 'Заключение', 3),
      dlina(form.complaints, 'Жалобы', 4000),
      dlina(form.exam, 'Осмотр', 4000),
      dlina(form.conclusion, 'Заключение', 4000),
      dlina(form.recommendations, 'Рекомендации', 2000),
      nuzhnaPrichina ? text(reason, 'Причина новой версии', 3) : (reason && reason.length < 3 ? 'Причина новой версии: не короче 3 символов' : ''),
    ]);
  },
  naznachenie(form) {
    const kinds = ['lab', 'diag', 'procedure', 'treatment', 'consult', 'repeat'];
    return first([
      celoe(form.appointment_id, 'пациент на приёме'),
      kinds.includes(form.order_kind) ? '' : 'Выберите вид назначения',
      text(form.title, 'Название назначения', 2),
      form.order_kind === 'lab' ? celoe(form.study_id, 'исследование') : '',
      dlina(form.dosage, 'Дозировка', 200),
    ]);
  },
  vypolnenie(form, impossible) {
    if (impossible) return text(form.reason, 'Причина', 3);
    if (String(form.indicators || '').trim().length < 2 && String(form.result || '').trim().length < 2) {
      return 'Укажите показатели или результат процедуры';
    }
    return '';
  },
  rezultat(orderId, value) {
    return first([celoe(orderId, 'назначение'), lab(value)]);
  },
  otdelenie(form) {
    return first([text(form.name, 'Название отделения', 2), text(form.profile, 'Профиль', 2), dlina(form.name, 'Название отделения', 120), dlina(form.profile, 'Профиль', 200)]);
  },
  kabinet(form) {
    return first([celoe(form.department_id, 'отделение'), text(form.number, 'Номер кабинета', 1), dlina(form.number, 'Номер кабинета', 20)]);
  },
  oborudovanie(form) {
    const inv = String(form.inventory_no || '').trim();
    return first([
      text(form.name, 'Название оборудования', 2),
      /^[A-Za-z0-9-]{3,40}$/.test(inv) ? '' : 'Инвентарный номер: 3–40 символов, латиница, цифры или дефис',
      celoe(form.department_id, 'отделение'),
    ]);
  },
  diagnoz(form) {
    const code = String(form.code || '').trim().toUpperCase();
    return first([
      /^[A-Z][0-9]{2}(\.[0-9]{1,2})?$/.test(code) ? '' : 'Код диагноза: как в МКБ, например J06.9',
      text(form.name, 'Название диагноза', 3),
    ]);
  },
  spravochnik(form) {
    return first([
      /^[a-z0-9_]{1,40}$/.test(String(form.code || '').trim()) ? '' : 'Код: латиница, цифры или подчёркивание, до 40 символов',
      text(form.name, 'Название', 2),
    ]);
  },
  dogovor(form) {
    return first([text(form.insurer, 'Страховая или организация', 2), period(form.valid_from, form.valid_to)]);
  },
  nastroiki(form) {
    return first([
      ['ru', 'en'].includes(form.language) ? '' : say('Язык: русский или английский', 'Language: Russian or English'),
      ['light', 'dark'].includes(form.theme) ? '' : say('Тема: светлая или тёмная', 'Theme: light or dark'),
      ['dd.MM.yyyy', 'yyyy-MM-dd'].includes(form.date_format) ? '' : say('Неизвестный формат даты', 'Unknown date format'),
      ['ru', 'en'].includes(form.number_format) ? '' : say('Неизвестный формат чисел', 'Unknown number format'),
    ]);
  },
  obekt(value) {
    const v = String(value || '').trim();
    if (!v) return '';
    if (!/^[a-z_]{1,40}$/.test(v)) return 'Имя таблицы: латиница и подчёркивание';
    return '';
  },
  otchetPeriod(from, to) {
    if (!from && !to) return '';
    if ((from && !razobratDatu(from)) || (to && !razobratDatu(to))) return 'Период содержит несуществующую дату';
    if (from && to && from > to) return 'Дата окончания не может быть раньше даты начала';
    return '';
  },
};
