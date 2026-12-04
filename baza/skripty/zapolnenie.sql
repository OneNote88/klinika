SET session_replication_role = replica;

INSERT INTO roles (id, code, name) VALUES
  (1, 'admin', 'Администратор БД'),
  (2, 'registrar', 'Регистратор'),
  (3, 'doctor', 'Врач'),
  (4, 'nurse', 'Медицинская сестра'),
  (5, 'patient', 'Пациент');

INSERT INTO permissions (code, name) VALUES
  ('users.manage', 'Управление пользователями'),
  ('roles.manage', 'Управление ролями и правами'),
  ('departments.manage', 'Отделения и кабинеты'),
  ('backup.manage', 'Резервное копирование'),
  ('audit.read', 'Просмотр аудита'),
  ('equipment.manage', 'Оборудование'),
  ('patients.read', 'Просмотр пациентов'),
  ('patients.write', 'Регистрация пациентов'),
  ('contacts.write', 'Контактные данные'),
  ('appointments.write', 'Запись на приём'),
  ('appointments.status', 'Статусы визита'),
  ('schedule.read', 'Просмотр расписания'),
  ('schedule.write', 'Ведение расписания'),
  ('documents.read', 'Просмотр документов'),
  ('documents.write', 'Медицинские документы'),
  ('records.read', 'Просмотр медзаписей'),
  ('records.write', 'Подпись медзаписи'),
  ('orders.create', 'Назначения'),
  ('orders.read', 'Просмотр назначений'),
  ('orders.perform', 'Выполнение назначений'),
  ('results.enter', 'Ввод результатов'),
  ('results.release', 'Выпуск результатов'),
  ('dictionaries.write', 'Справочники'),
  ('invoices.read', 'Просмотр счетов'),
  ('invoices.write', 'Оформление услуг'),
  ('invoices.pay', 'Оплата'),
  ('reports.medical', 'Клинические отчёты'),
  ('reports.finance', 'Финансовые отчёты'),
  ('reports.queue', 'Очередь'),
  ('import.run', 'Импорт'),
  ('export.run', 'Экспорт');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON (
  (r.code = 'admin' AND p.code IN (
    'users.manage', 'roles.manage', 'departments.manage', 'backup.manage', 'audit.read',
    'equipment.manage', 'reports.finance', 'reports.queue', 'import.run', 'export.run'
  )) OR
  (r.code = 'registrar' AND p.code IN (
    'patients.read', 'patients.write', 'contacts.write', 'appointments.write', 'appointments.status',
    'schedule.read', 'schedule.write', 'documents.read', 'invoices.read', 'invoices.write', 'invoices.pay',
    'reports.finance', 'reports.queue', 'import.run', 'export.run'
  )) OR
  (r.code = 'doctor' AND p.code IN (
    'schedule.read', 'patients.read', 'records.read', 'records.write', 'appointments.status', 'orders.create', 'orders.read',
    'results.release', 'dictionaries.write', 'reports.medical', 'reports.queue', 'documents.read', 'documents.write'
  )) OR
  (r.code = 'nurse' AND p.code IN (
    'orders.read', 'orders.perform', 'results.enter', 'reports.queue'
  )) OR
  (r.code = 'patient' AND p.code IN (
    'schedule.read', 'appointments.write', 'appointments.status', 'invoices.pay', 'invoices.read', 'documents.read', 'records.read'
  ))
);

INSERT INTO lookups (id, kind, code, name) VALUES
  (1, 'specialty', 'neuro', 'Неврология'),
  (2, 'specialty', 'therapy', 'Терапия'),
  (3, 'specialty', 'diag', 'Диагностика'),
  (4, 'cancel_reason', 'patient', 'Отказ пациента'),
  (5, 'cancel_reason', 'doctor', 'Врач недоступен'),
  (6, 'cancel_reason', 'prep', 'Нет подготовки к исследованию'),
  (7, 'pay_method', 'card', 'Банковская карта'),
  (8, 'pay_method', 'cash', 'Наличные');

INSERT INTO departments (id, name, profile) VALUES
  (1, 'Неврология', 'Головная боль, реабилитация, заболевания нервной системы'),
  (2, 'Терапия', 'Первичный приём, наблюдение, внутренние болезни'),
  (3, 'Диагностика', 'Лаборатория и инструментальные исследования');

INSERT INTO rooms (id, department_id, number, room_type, equipment_note) VALUES
  (1, 1, '101', 'Кабинет врача', 'Кушетка, неврологический набор'),
  (2, 2, '201', 'Кабинет врача', 'Тонометр, кушетка'),
  (3, 3, '301', 'Процедурный', 'Забор анализов');

INSERT INTO users (id, login, password_hash, full_name, phone, email, status, role_id) VALUES
  (1, 'admin', crypt('Klinika2026', gen_salt('bf')), 'Ванягин Антон Евгеньевич', '+74997500004', 'admin@klinika.local', 'active', 1),
  (2, 'registrator', crypt('Klinika2026', gen_salt('bf')), 'Белова Ирина Павловна', '+74997500011', 'reg@klinika.local', 'active', 2),
  (3, 'vrach', crypt('Klinika2026', gen_salt('bf')), 'Петров Илья Андреевич', '+74997500021', 'petrov@klinika.local', 'active', 3),
  (4, 'vrach2', crypt('Klinika2026', gen_salt('bf')), 'Иванова Мария Сергеевна', '+74997500022', 'ivanova@klinika.local', 'active', 3),
  (5, 'medsestra', crypt('Klinika2026', gen_salt('bf')), 'Орлова Елена Викторовна', '+74997500031', 'orlova@klinika.local', 'active', 4),
  (6, 'pacient', crypt('Klinika2026', gen_salt('bf')), 'Смирнов Павел Олегович', '+79030000001', 'smirnov@pacient.local', 'active', 5);

INSERT INTO user_settings (user_id) SELECT id FROM users;

INSERT INTO staff (id, user_id, full_name, position, specialty_id, category, department_id, room_id, status, staff_kind) VALUES
  (1, 3, 'Петров Илья Андреевич', 'Врач-терапевт', 2, 'Первая', 2, 2, 'active', 'doctor'),
  (2, 4, 'Иванова Мария Сергеевна', 'Врач-невролог', 1, 'Высшая', 1, 1, 'active', 'doctor'),
  (3, 5, 'Орлова Елена Викторовна', 'Медицинская сестра', 3, NULL, 3, 3, 'active', 'nurse');

INSERT INTO patients (id, user_id, full_name, birth_date, sex, passport_last4, phone, email, address, policy_number, consent) VALUES
  (1, 6, 'Смирнов Павел Олегович', DATE '1990-04-12', 'm', '4412', '+79030000001', 'smirnov@pacient.local', 'Москва, ул. Ремизова, д. 4', 'ДМС-10001', true),
  (2, NULL, 'Кузнецова Анна Игоревна', DATE '1985-11-02', 'f', '1098', '+79030000002', 'kuznecova@pacient.local', 'Москва, Нагорная ул., д. 10', 'ОМС-20002', true),
  (3, NULL, 'Волков Сергей Павлович', DATE '1978-01-20', 'm', '7751', '+79030000003', NULL, 'Москва, Электролитный проезд, д. 3', 'ДМС-30003', true);

UPDATE patients
SET passport_enc = pgp_sym_encrypt('4510 4412', 'uchebnyy-klyuch-kliniki')
WHERE id = 1;

INSERT INTO medical_cards (id, patient_id, anamnesis) VALUES
  (1, 1, 'Хронических заболеваний не сообщает. Аллергия не известна.'),
  (2, 2, 'Периодическая головная боль.'),
  (3, 3, 'Наблюдается по гипертензии.');

INSERT INTO services (id, name, service_type, price, duration_min, department_id) VALUES
  (1, 'Первичный приём терапевта', 'consult', 3200, 30, 2),
  (2, 'Первичный приём невролога', 'consult', 4500, 30, 1),
  (3, 'Общий анализ крови', 'lab', 1200, 15, 3),
  (4, 'МРТ головного мозга', 'diag', 15000, 40, 3),
  (5, 'Внутривенная капельница', 'procedure', 2500, 40, 3);

INSERT INTO studies (id, name, study_type, method, unit, ref_low, ref_high, critical_low, critical_high, price, prep) VALUES
  (1, 'Гемоглобин', 'lab', 'Фотометрия', 'г/л', 120, 160, 70, 200, 400, 'Натощак не обязателен'),
  (2, 'Глюкоза плазмы', 'lab', 'Ферментативный', 'ммоль/л', 3.9, 6.1, 2.5, 15, 450, 'Натощак');

INSERT INTO diagnoses (id, code, name) VALUES
  (1, 'J06.9', 'Острая инфекция верхних дыхательных путей'),
  (2, 'G43.9', 'Мигрень неуточнённая'),
  (3, 'I10', 'Эссенциальная гипертензия');

INSERT INTO equipment (id, name, inventory_no, department_id, room_id, state, last_service) VALUES
  (1, 'Тонометр', 'INV-201', 2, 2, 'ok', CURRENT_DATE - 20),
  (2, 'Анализатор крови', 'INV-301', 3, 3, 'ok', CURRENT_DATE - 5);

INSERT INTO schedule_slots (staff_id, room_id, slot_date, starts_at, duration_min, status)
SELECT s.id, s.room_id, d::date, (time '09:00' + make_interval(mins => n))::time, 30, 'free'
FROM staff s
CROSS JOIN generate_series(CURRENT_DATE - 1, CURRENT_DATE + 2, interval '1 day') AS d
CROSS JOIN generate_series(0, 270, 30) AS n
WHERE s.staff_kind = 'doctor';

UPDATE schedule_slots SET status = 'booked'
WHERE (staff_id = 1 AND slot_date = CURRENT_DATE - 1 AND starts_at = time '10:00')
   OR (staff_id = 2 AND slot_date = CURRENT_DATE AND starts_at = time '11:00')
   OR (staff_id = 1 AND slot_date = CURRENT_DATE + 1 AND starts_at = time '09:00');

INSERT INTO appointments (id, patient_id, staff_id, service_id, slot_id, source, status, comment, created_by, created_at)
SELECT 1, 1, 1, 1, id, 'desk', 'completed', 'Плановый осмотр', 2, CURRENT_TIMESTAMP - interval '1 day'
FROM schedule_slots WHERE staff_id = 1 AND slot_date = CURRENT_DATE - 1 AND starts_at = time '10:00';

INSERT INTO appointments (id, patient_id, staff_id, service_id, slot_id, source, status, created_by)
SELECT 2, 2, 2, 2, id, 'phone', 'confirmed', 2
FROM schedule_slots WHERE staff_id = 2 AND slot_date = CURRENT_DATE AND starts_at = time '11:00';

INSERT INTO appointments (id, patient_id, staff_id, service_id, slot_id, source, status, created_by)
SELECT 3, 1, 1, 1, id, 'site', 'planned', 6
FROM schedule_slots WHERE staff_id = 1 AND slot_date = CURRENT_DATE + 1 AND starts_at = time '09:00';

INSERT INTO medical_records (id, card_id, appointment_id, author_staff_id, version, complaints, exam, conclusion, recommendations, signed)
VALUES (
  1, 1, 1, 1, 1,
  'Слабость и першение в горле второй день.',
  'Температура 37.2. Зев умеренно гиперемирован.',
  'Острая респираторная инфекция, лёгкое течение.',
  'Режим, питьё, контроль температуры. Повторный приём при ухудшении.',
  true
);

INSERT INTO record_diagnoses (record_id, diagnosis_id) VALUES (1, 1);

INSERT INTO orders (id, patient_id, doctor_staff_id, appointment_id, service_id, study_id, order_kind, title, status) VALUES
  (1, 1, 1, 1, 3, 1, 'lab', 'Общий анализ крови: гемоглобин', 'done'),
  (2, 1, 1, 1, 3, 2, 'lab', 'Глюкоза плазмы', 'assigned'),
  (3, 2, 2, 2, 5, NULL, 'procedure', 'Внутривенная капельница', 'assigned');

INSERT INTO study_results (
  id, order_id, patient_id, study_id, value_num, unit, ref_low, ref_high, flag, status, specialist_staff_id, doctor_comment
) VALUES
  (1, 1, 1, 1, 142, 'г/л', 120, 160, 'normal', 'released', 3, NULL),
  (2, 2, 1, 2, 2.2, 'ммоль/л', 3.9, 6.1, 'critical', 'held', 3, NULL);

INSERT INTO procedure_acts (id, order_id, patient_id, performer_staff_id, doctor_staff_id, indicators, result, status)
VALUES (1, 1, 1, 3, 1, 'Забор венозной крови', 'Материал передан в лабораторию', 'done');

INSERT INTO invoices (id, patient_id, appointment_id, status, created_at) VALUES
  (1, 1, 1, 'paid', CURRENT_TIMESTAMP - interval '1 day'),
  (2, 2, 2, 'issued', CURRENT_TIMESTAMP),
  (3, 1, 3, 'issued', CURRENT_TIMESTAMP);

INSERT INTO invoice_items (invoice_id, service_id, title, qty, price) VALUES
  (1, 1, 'Первичный приём терапевта', 1, 3200),
  (1, 3, 'Общий анализ крови', 1, 1200),
  (2, 2, 'Первичный приём невролога', 1, 4500),
  (3, 1, 'Первичный приём терапевта', 1, 3200);

INSERT INTO payments (id, invoice_id, amount, method, kind, created_by, created_at) VALUES
  (1, 1, 4400, 'card', 'payment', 6, CURRENT_TIMESTAMP - interval '1 day');

INSERT INTO documents (id, patient_id, doc_type, title, author_user_id, version, status, body) VALUES
  (1, 1, 'conclusion', 'Заключение по приёму', 3, 1, 'active',
   E'Юсуповская больница\nПациент: Смирнов Павел Олегович\nВрач: Петров Илья Андреевич\n\nЖалобы: Слабость и першение в горле второй день.\nЗаключение: Острая респираторная инфекция, лёгкое течение.\nРекомендации: Режим, питьё, контроль температуры.'),
  (2, 1, 'lab', 'Результат исследования: Гемоглобин', 3, 1, 'active',
   E'Пациент: Смирнов Павел Олегович\nИсследование: Гемоглобин\nЗначение: 142 г/л\nРеференс: 120 — 160\nОценка: normal'),
  (3, 1, 'receipt', 'Чек об оплате', 6, 1, 'active',
   E'Пациент: Смирнов Павел Олегович\nСчёт №1\nСумма: 4400.00\nСпособ: card');

INSERT INTO contracts (id, patient_id, org_name, insurer, terms, tariff, valid_from, valid_to) VALUES
  (1, 1, NULL, 'Учебная страховая', 'Амбулаторная помощь', 'Базовый', CURRENT_DATE - 30, CURRENT_DATE + 335);

SELECT setval('roles_id_seq', (SELECT max(id) FROM roles));
SELECT setval('permissions_id_seq', (SELECT max(id) FROM permissions));
SELECT setval('lookups_id_seq', (SELECT max(id) FROM lookups));
SELECT setval('departments_id_seq', (SELECT max(id) FROM departments));
SELECT setval('rooms_id_seq', (SELECT max(id) FROM rooms));
SELECT setval('users_id_seq', (SELECT max(id) FROM users));
SELECT setval('staff_id_seq', (SELECT max(id) FROM staff));
SELECT setval('patients_id_seq', (SELECT max(id) FROM patients));
SELECT setval('medical_cards_id_seq', (SELECT max(id) FROM medical_cards));
SELECT setval('services_id_seq', (SELECT max(id) FROM services));
SELECT setval('studies_id_seq', (SELECT max(id) FROM studies));
SELECT setval('diagnoses_id_seq', (SELECT max(id) FROM diagnoses));
SELECT setval('equipment_id_seq', (SELECT max(id) FROM equipment));
SELECT setval('schedule_slots_id_seq', (SELECT max(id) FROM schedule_slots));
SELECT setval('appointments_id_seq', (SELECT max(id) FROM appointments));
SELECT setval('medical_records_id_seq', (SELECT max(id) FROM medical_records));
SELECT setval('orders_id_seq', (SELECT max(id) FROM orders));
SELECT setval('study_results_id_seq', (SELECT max(id) FROM study_results));
SELECT setval('procedure_acts_id_seq', (SELECT max(id) FROM procedure_acts));
SELECT setval('invoices_id_seq', (SELECT max(id) FROM invoices));
SELECT setval('invoice_items_id_seq', (SELECT max(id) FROM invoice_items));
SELECT setval('payments_id_seq', (SELECT max(id) FROM payments));
SELECT setval('documents_id_seq', (SELECT max(id) FROM documents));
SELECT setval('contracts_id_seq', (SELECT max(id) FROM contracts));

SET session_replication_role = DEFAULT;
