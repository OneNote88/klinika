const S = {
  loading: { ru: 'Загрузка…', en: 'Loading…' },
  login: { ru: 'Вход', en: 'Sign in' },
  logout: { ru: 'Выйти', en: 'Sign out' },
  signin: { ru: 'Войти', en: 'Sign in' },
  needLogin: { ru: 'Нужен вход', en: 'Sign in required' },
  save: { ru: 'Сохранить', en: 'Save' },
  close: { ru: 'Закрыть', en: 'Close' },
  cabinet: { ru: 'Кабинет', en: 'Account' },
  appointments: { ru: 'Записи', en: 'Appointments' },
  patients: { ru: 'Пациенты', en: 'Patients' },
  newAppointment: { ru: 'Новая запись', en: 'New appointment' },
  schedule: { ru: 'Расписание', en: 'Schedule' },
  visit: { ru: 'Приём', en: 'Visit' },
  orders: { ru: 'Назначения', en: 'Orders' },
  results: { ru: 'Результаты', en: 'Results' },
  documents: { ru: 'Документы', en: 'Documents' },
  invoices: { ru: 'Счета', en: 'Invoices' },
  reports: { ru: 'Отчёты', en: 'Reports' },
  dictionaries: { ru: 'Справочники', en: 'Directories' },
  users: { ru: 'Пользователи', en: 'Users' },
  roles: { ru: 'Роли и права', en: 'Roles and rights' },
  departments: { ru: 'Отделения', en: 'Departments' },
  audit: { ru: 'Аудит', en: 'Audit' },
  backups: { ru: 'Резервные копии', en: 'Backups' },
  import: { ru: 'Импорт', en: 'Import' },
  settings: { ru: 'Настройки', en: 'Settings' },
  brand: { ru: 'Брендбук', en: 'Brand book' },
  about: { ru: 'О клинике', en: 'About' },
  doctors: { ru: 'Врачи', en: 'Doctors' },
  prices: { ru: 'Услуги и цены', en: 'Services and prices' },
  contacts: { ru: 'Контакты', en: 'Contacts' },
  book: { ru: 'Записаться', en: 'Book' },
  bookVisit: { ru: 'Записаться на приём', en: 'Book a visit' },
  role_admin: { ru: 'Администратор БД', en: 'Database administrator' },
  role_registrar: { ru: 'Регистратор', en: 'Registrar' },
  role_doctor: { ru: 'Врач', en: 'Doctor' },
  role_nurse: { ru: 'Медицинская сестра', en: 'Nurse' },
  role_patient: { ru: 'Пациент', en: 'Patient' },
  settingsLead: { ru: 'Хранятся на сервере и подхватываются при следующем входе.', en: 'Stored on the server and applied at the next sign-in.' },
  theme: { ru: 'Тема', en: 'Theme' },
  themeLight: { ru: 'Светлая', en: 'Light' },
  themeDark: { ru: 'Тёмная', en: 'Dark' },
  dateFormat: { ru: 'Формат даты', en: 'Date format' },
  numberFormat: { ru: 'Формат чисел', en: 'Number format' },
  pageSize: { ru: 'Размер страницы', en: 'Page size' },
  language: { ru: 'Язык', en: 'Language' },
  hotkeys: { ru: 'Горячие клавиши', en: 'Shortcuts' },
  keysButton: { ru: 'Клавиши', en: 'Keys' },
  notFound: { ru: 'Страница не найдена', en: 'Page not found' },
  howToGet: { ru: 'Как добраться', en: 'How to get here' },
  homeTitle: { ru: 'Запись на приём и личный кабинет', en: 'Appointments and patient account' },
  homeLead: { ru: 'Консультации, диагностика и документы пациента. Запись доступна после входа.', en: 'Consultations, diagnostics and patient documents. Booking is available after sign-in.' },
  allDoctors: { ru: 'Все врачи', en: 'All doctors' },
  inpatient: { ru: 'Стационар работает круглосуточно.', en: 'The inpatient unit is open 24 hours.' },
  metro: { ru: 'м. Нагорная, последний вагон из центра, далее по улице Ремизова.', en: 'Nagornaya metro, last car from the centre, then along Remizova Street.' },
  fromMetro: { ru: 'От метро', en: 'From the metro' },
  footerNote: { ru: 'Учебный проект, группа П-4-23. Не официальный сайт клиники.', en: 'Student project, group P-4-23. Not the official clinic website.' },
  loginHint: { ru: 'Пароль всех учебных пользователей: Klinika2026. Основные входы: pacient, registrator, vrach, vrach2, medsestra, admin.', en: 'Password for every training account: Klinika2026. Main logins: pacient, registrator, vrach, vrach2, medsestra, admin.' },
  noAccount: { ru: 'Нет кабинета?', en: 'No account?' },
  register: { ru: 'Регистрация пациента', en: 'Patient registration' },
  loginField: { ru: 'Логин', en: 'Login' },
  password: { ru: 'Пароль', en: 'Password' },
  menu: { ru: 'Меню', en: 'Menu' },
  styleTitle: { ru: 'Стиль интерфейса', en: 'Interface style' },
  structureTitle: { ru: 'Отделения, кабинеты, оборудование', en: 'Departments, rooms and equipment' },
  auditTitle: { ru: 'Журнал аудита', en: 'Audit log' },
  importPatients: { ru: 'Импорт пациентов', en: 'Import patients' },
  nearest: { ru: 'Ближайшие окна', en: 'Next openings' },
  aboutTitle: { ru: 'Как устроена учебная клиника', en: 'How the training clinic works' },
  fiveRoles: { ru: 'Пять ролей', en: 'Five roles' },
  doctorLoad: { ru: 'Загрузка врачей', en: 'Doctor workload' },
  queueTitle: { ru: 'Очередь по статусам', en: 'Queue by status' },
  incomeTitle: { ru: 'Доходы по дням', en: 'Income by day' },
  noRows: { ru: 'Нет строк для выгрузки', en: 'Nothing to export' },
};

const STATUS = {
  planned: { ru: 'Запланирована', en: 'Planned' },
  confirmed: { ru: 'Подтверждена', en: 'Confirmed' },
  arrived: { ru: 'Пациент прибыл', en: 'Patient arrived' },
  in_progress: { ru: 'На приёме', en: 'In consultation' },
  completed: { ru: 'Завершена', en: 'Completed' },
  cancelled: { ru: 'Отменена', en: 'Cancelled' },
  noshow: { ru: 'Неявка', en: 'No-show' },
  rescheduled: { ru: 'Перенесена', en: 'Rescheduled' },
  assigned: { ru: 'Назначено', en: 'Assigned' },
  done: { ru: 'Выполнено', en: 'Done' },
  impossible: { ru: 'Невозможно', en: 'Impossible' },
  issued: { ru: 'Выставлен', en: 'Issued' },
  paid: { ru: 'Оплачен', en: 'Paid' },
  partial: { ru: 'Частично', en: 'Partial' },
  draft: { ru: 'Черновик', en: 'Draft' },
  held: { ru: 'Задержан', en: 'Held' },
  verified: { ru: 'Проверен', en: 'Verified' },
  released: { ru: 'Выдан пациенту', en: 'Released' },
  normal: { ru: 'Норма', en: 'Normal' },
  abnormal: { ru: 'Отклонение', en: 'Abnormal' },
  critical: { ru: 'Критический', en: 'Critical' },
};

const HOTKEYS = {
  h: { ru: 'Главная', en: 'Home' },
  n: { ru: 'Запись на приём', en: 'Book a visit' },
  p: { ru: 'Пациенты', en: 'Patients' },
  r: { ru: 'Расписание записей', en: 'Appointments' },
  o: { ru: 'Отчёты', en: 'Reports' },
  i: { ru: 'Импорт', en: 'Import' },
  e: { ru: 'Экспорт на странице', en: 'Export on this page' },
  b: { ru: 'Брендбук', en: 'Brand book' },
  f: { ru: 'Фокус на фильтре', en: 'Focus the filter' },
  s: { ru: 'Сохранить форму', en: 'Save the form' },
  zero: { ru: 'Эта подсказка', en: 'This list' },
  esc: { ru: 'Закрыть окно', en: 'Close the window' },
};

function langOf(lang) {
  return lang === 'en' ? 'en' : 'ru';
}

export function t(lang, key) {
  const row = S[key];
  if (!row) return key;
  return row[langOf(lang)];
}

export function statusName(lang, code) {
  const row = STATUS[code];
  if (!row) return code;
  return row[langOf(lang)];
}

export function hotkeyName(lang, code) {
  const row = HOTKEYS[code];
  if (!row) return code;
  return row[langOf(lang)];
}
