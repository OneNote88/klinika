export const STATUS = {
  planned: 'Запланирована',
  confirmed: 'Подтверждена',
  arrived: 'Пациент прибыл',
  in_progress: 'На приёме',
  completed: 'Завершена',
  cancelled: 'Отменена',
  noshow: 'Неявка',
  rescheduled: 'Перенесена',
  assigned: 'Назначено',
  done: 'Выполнено',
  impossible: 'Невозможно',
  issued: 'Выставлен',
  paid: 'Оплачен',
  partial: 'Частично',
  draft: 'Черновик',
  held: 'Задержан',
  verified: 'Проверен',
  released: 'Выдан пациенту',
  normal: 'Норма',
  abnormal: 'Отклонение',
  critical: 'Критический',
};

export function data(value, format = 'dd.MM.yyyy') {
  if (!value) return '—';
  const s = typeof value === 'string' ? value.slice(0, 10) : new Date(value).toISOString().slice(0, 10);
  const [y, m, d] = s.split('-');
  if (!y || !m || !d) return '—';
  return format === 'yyyy-MM-dd' ? `${y}-${m}-${d}` : `${d}.${m}.${y}`;
}

export function dengi(n, fmt = 'ru') {
  return new Intl.NumberFormat(fmt === 'en' ? 'en-US' : 'ru-RU', {
    style: 'currency', currency: 'RUB', maximumFractionDigits: 0,
  }).format(Number(n || 0));
}

export function vremya(value) {
  if (!value) return '';
  return String(value).slice(0, 5);
}
