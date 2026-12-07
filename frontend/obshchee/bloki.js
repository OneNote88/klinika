export const OKNA = [
  { path: '/polzovateli', name: 'Пользователи', codes: ['users.manage'] },
  { path: '/roli', name: 'Роли и права', codes: ['roles.manage'] },
  { path: '/struktura', name: 'Отделения и кабинеты', codes: ['departments.manage', 'equipment.manage'] },
  { path: '/rezervnaya', name: 'Резервное копирование', codes: ['backup.manage'] },
  { path: '/audit', name: 'Аудит', codes: ['audit.read'] },
  { path: '/pacienty', name: 'Пациенты', codes: ['patients.read', 'patients.write', 'contacts.write'] },
  { path: '/zapisnapriem', name: 'Запись на приём', codes: ['appointments.write'] },
  { path: '/zapisi', name: 'Записи', codes: ['appointments.status'] },
  { path: '/raspisanie', name: 'Расписание', codes: ['schedule.read', 'schedule.write'] },
  { path: '/priem', name: 'Приём', codes: ['records.read', 'records.write', 'orders.create'] },
  { path: '/naznacheniya', name: 'Назначения', codes: ['orders.read', 'orders.perform'] },
  { path: '/rezultaty', name: 'Результаты', codes: ['results.enter', 'results.release'] },
  { path: '/dokumenty', name: 'Документы', codes: ['documents.read', 'documents.write'] },
  { path: '/finansy', name: 'Счета', codes: ['invoices.read', 'invoices.write', 'invoices.pay'] },
  { path: '/otchety', name: 'Отчёты', codes: ['reports.medical', 'reports.finance', 'reports.queue'] },
  { path: '/spravochniki', name: 'Справочники', codes: ['dictionaries.write'] },
  { path: '/import', name: 'Импорт', codes: ['import.run'] },
  { path: '/eksport', name: 'Экспорт', codes: ['export.run'] },
];

export function estPravo(user, code) {
  return Boolean(user && user.permissions.includes(code));
}

export function blokiPolzovatelya(user) {
  if (!user) return [];
  return OKNA
    .filter((okno) => okno.codes.some((code) => user.permissions.includes(code)))
    .map((okno) => ({ code: okno.path, path: okno.path, name: okno.name }));
}

export function stranicaOtkryta(user, path) {
  const okno = OKNA.find((item) => path === item.path || path.startsWith(`${item.path}/`));
  if (!okno) return true;
  return okno.codes.some((code) => user.permissions.includes(code));
}
