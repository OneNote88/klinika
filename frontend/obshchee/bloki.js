export const OKNA = [
  { path: '/polzovateli', nameKey: 'users', codes: ['users.manage'] },
  { path: '/roli', nameKey: 'roles', codes: ['roles.manage'] },
  { path: '/struktura', nameKey: 'departmentsRooms', codes: ['departments.manage', 'equipment.manage'] },
  { path: '/rezervnaya', nameKey: 'backupRun', codes: ['backup.manage'] },
  { path: '/sostoyanie', nameKey: 'dbState', codes: ['backup.manage'] },
  { path: '/audit', nameKey: 'audit', codes: ['audit.read'] },
  { path: '/pacienty', nameKey: 'patients', codes: ['patients.read', 'patients.write', 'contacts.write'] },
  { path: '/zapisnapriem', nameKey: 'bookVisit', codes: ['appointments.write'] },
  { path: '/zapisi', nameKey: 'appointments', codes: ['appointments.status'] },
  { path: '/raspisanie', nameKey: 'schedule', codes: ['schedule.read', 'schedule.write'] },
  { path: '/priem', nameKey: 'visit', codes: ['records.read', 'records.write'] },
  { path: '/naznacheniya', nameKey: 'orders', codes: ['orders.read', 'orders.perform'] },
  { path: '/rezultaty', nameKey: 'results', codes: ['results.enter', 'results.release'] },
  { path: '/dokumenty', nameKey: 'documents', codes: ['documents.read', 'documents.write'] },
  { path: '/finansy', nameKey: 'invoices', codes: ['invoices.read', 'invoices.write', 'invoices.pay'] },
  { path: '/otchety', nameKey: 'reports', codes: ['reports.medical', 'reports.finance', 'reports.queue'] },
  { path: '/spravochniki', nameKey: 'dictionaries', codes: ['dictionaries.write'] },
  { path: '/import', nameKey: 'import', codes: ['import.run'] },
  { path: '/eksport', nameKey: 'exportWord', codes: ['export.run'] },
];

export function estPravo(user, code) {
  return Boolean(user && user.permissions.includes(code));
}

export function blokiPolzovatelya(user) {
  if (!user) return [];
  return OKNA
    .filter((okno) => okno.codes.some((code) => user.permissions.includes(code)))
    .map((okno) => ({ code: okno.path, path: okno.path, nameKey: okno.nameKey }));
}

export function stranicaOtkryta(user, path) {
  const okno = OKNA.find((item) => path === item.path || path.startsWith(`${item.path}/`));
  if (!okno) return true;
  return okno.codes.some((code) => user.permissions.includes(code));
}
