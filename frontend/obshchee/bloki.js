export const BLOKI = [
  { code: 'users.manage', path: '/polzovateli', name: 'Управление пользователями' },
  { code: 'roles.manage', path: '/roli', name: 'Управление ролями и правами' },
  { code: 'departments.manage', path: '/struktura', name: 'Отделения и кабинеты' },
  { code: 'backup.manage', path: '/rezervnaya', name: 'Резервное копирование' },
  { code: 'audit.read', path: '/audit', name: 'Просмотр аудита' },
  { code: 'equipment.manage', path: '/struktura', name: 'Оборудование' },
  { code: 'patients.read', path: '/pacienty', name: 'Просмотр пациентов' },
  { code: 'patients.write', path: '/pacienty', name: 'Регистрация пациентов' },
  { code: 'contacts.write', path: '/pacienty', name: 'Контактные данные' },
  { code: 'appointments.write', path: '/zapisnapriem', name: 'Запись на приём' },
  { code: 'appointments.status', path: '/zapisi', name: 'Статусы визита' },
  { code: 'schedule.read', path: '/raspisanie', name: 'Просмотр расписания' },
  { code: 'schedule.write', path: '/raspisanie', name: 'Ведение расписания' },
  { code: 'documents.read', path: '/dokumenty', name: 'Просмотр документов' },
  { code: 'documents.write', path: '/dokumenty', name: 'Медицинские документы' },
  { code: 'records.read', path: '/priem', name: 'Просмотр медзаписей' },
  { code: 'records.write', path: '/priem', name: 'Подпись медзаписи' },
  { code: 'orders.create', path: '/naznacheniya', name: 'Назначения' },
  { code: 'orders.read', path: '/naznacheniya', name: 'Просмотр назначений' },
  { code: 'orders.perform', path: '/naznacheniya', name: 'Выполнение назначений' },
  { code: 'results.enter', path: '/rezultaty', name: 'Ввод результатов' },
  { code: 'results.release', path: '/rezultaty', name: 'Выпуск результатов' },
  { code: 'dictionaries.write', path: '/spravochniki', name: 'Справочники' },
  { code: 'invoices.read', path: '/finansy', name: 'Просмотр счетов' },
  { code: 'invoices.write', path: '/finansy', name: 'Оформление услуг' },
  { code: 'invoices.pay', path: '/finansy', name: 'Оплата' },
  { code: 'reports.medical', path: '/otchety', name: 'Клинические отчёты' },
  { code: 'reports.finance', path: '/otchety', name: 'Финансовые отчёты' },
  { code: 'reports.queue', path: '/otchety', name: 'Очередь' },
  { code: 'import.run', path: '/import', name: 'Импорт' },
  { code: 'export.run', path: '/eksport', name: 'Экспорт' },
];

export function blokiPolzovatelya(user) {
  if (!user) return [];
  return BLOKI.filter((blok) => user.permissions.includes(blok.code));
}

export function stranicaOtkryta(user, path) {
  const nuzhny = BLOKI.filter((blok) => path === blok.path || path.startsWith(`${blok.path}/`));
  if (!nuzhny.length) return true;
  return nuzhny.some((blok) => user.permissions.includes(blok.code));
}
