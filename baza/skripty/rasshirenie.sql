-- Дополнение предметной области. Повторный запуск не плодит визиты.
INSERT INTO lookups (kind, code, name)
SELECT v.kind, v.code, v.name
FROM (VALUES
  ('specialty', 'surgery', 'Хирургия'),
  ('specialty', 'onco', 'Онкология'),
  ('specialty', 'cardio', 'Кардиология'),
  ('specialty', 'rehab', 'Реабилитация'),
  ('specialty', 'ent', 'Оториноларингология'),
  ('cancel_reason', 'illness', 'Состояние пациента'),
  ('cancel_reason', 'schedule', 'Перенос по расписанию'),
  ('pay_method', 'invoice', 'Счёт организации')
) AS v(kind, code, name)
WHERE NOT EXISTS (
  SELECT 1 FROM lookups l WHERE l.kind = v.kind AND l.code = v.code
);

INSERT INTO departments (name, profile)
SELECT v.name, v.profile
FROM (VALUES
  ('Хирургия', 'Плановые и срочные операции, послеоперационное наблюдение'),
  ('Онкология', 'Диагностика и лечение онкологических заболеваний'),
  ('Кардиология', 'Сердечно-сосудистые заболевания и наблюдение'),
  ('Реабилитация', 'Восстановление после болезней и операций'),
  ('Оториноларингология', 'Заболевания уха, горла и носа')
) AS v(name, profile)
WHERE NOT EXISTS (SELECT 1 FROM departments d WHERE d.name = v.name);

INSERT INTO rooms (department_id, number, room_type, equipment_note)
SELECT d.id, v.number, v.room_type, v.note
FROM (VALUES
  ('Хирургия', '401', 'Смотровой', 'Перевязочная'),
  ('Хирургия', '402', 'Операционная', 'Операционный стол'),
  ('Онкология', '501', 'Кабинет врача', 'Кушетка'),
  ('Кардиология', '601', 'Кабинет врача', 'ЭКГ'),
  ('Реабилитация', '701', 'Зал ЛФК', 'Доржки и мячи'),
  ('Оториноларингология', '801', 'Кабинет врача', 'ЛОР-установка'),
  ('Неврология', '102', 'Кабинет врача', 'Кушетка'),
  ('Терапия', '202', 'Кабинет врача', 'Тонометр'),
  ('Диагностика', '302', 'Кабинет УЗИ', 'Аппарат УЗИ')
) AS v(dept, number, room_type, note)
JOIN departments d ON d.name = v.dept
WHERE NOT EXISTS (
  SELECT 1 FROM rooms r WHERE r.department_id = d.id AND r.number = v.number
);

INSERT INTO users (login, password_hash, full_name, phone, email, status, role_id)
SELECT v.login, crypt('Klinika2026', gen_salt('bf')), v.full_name, v.phone, v.email, 'active', r.id
FROM (VALUES
  ('vrach3', 'Соколов Андрей Викторович', '+74997500041', 'sokolov@klinika.local', 'doctor'),
  ('vrach4', 'Морозова Дарья Павловна', '+74997500042', 'morozova@klinika.local', 'doctor'),
  ('vrach5', 'Лебедев Никита Сергеевич', '+74997500043', 'lebedev@klinika.local', 'doctor'),
  ('vrach6', 'Кузьмина Алина Олеговна', '+74997500044', 'kuzmina@klinika.local', 'doctor'),
  ('vrach7', 'Егоров Павел Дмитриевич', '+74997500045', 'egorov@klinika.local', 'doctor'),
  ('vrach8', 'Федорова Ольга Игоревна', '+74997500046', 'fedorova@klinika.local', 'doctor'),
  ('vrach9', 'Никитин Роман Алексеевич', '+74997500047', 'nikitin@klinika.local', 'doctor'),
  ('vrach10', 'Сафонова Елена Андреевна', '+74997500048', 'safonova@klinika.local', 'doctor'),
  ('medsestra2', 'Крылова Наталья Ивановна', '+74997500032', 'krylova@klinika.local', 'nurse'),
  ('medsestra3', 'Павлова Светлана Юрьевна', '+74997500033', 'pavlova@klinika.local', 'nurse'),
  ('medsestra4', 'Громова Ирина Алексеевна', '+74997500034', 'gromova@klinika.local', 'nurse'),
  ('pacient2', 'Орлова Мария Дмитриевна', '+79030000021', 'orlova.p@pacient.local', 'patient'),
  ('pacient3', 'Козлов Артём Игоревич', '+79030000022', 'kozlov@pacient.local', 'patient')
) AS v(login, full_name, phone, email, role_code)
JOIN roles r ON r.code = v.role_code
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.login = v.login);

INSERT INTO user_settings (user_id)
SELECT u.id FROM users u
WHERE NOT EXISTS (SELECT 1 FROM user_settings s WHERE s.user_id = u.id);

INSERT INTO staff (user_id, full_name, position, specialty_id, category, department_id, room_id, status, staff_kind)
SELECT u.id, u.full_name, v.position, l.id, v.category, d.id, rm.id, 'active', v.kind
FROM (VALUES
  ('vrach3', 'Врач-хирург', 'surgery', 'Первая', 'Хирургия', '401', 'doctor'),
  ('vrach4', 'Врач-онколог', 'onco', 'Высшая', 'Онкология', '501', 'doctor'),
  ('vrach5', 'Врач-кардиолог', 'cardio', 'Первая', 'Кардиология', '601', 'doctor'),
  ('vrach6', 'Врач ЛФК', 'rehab', 'Вторая', 'Реабилитация', '701', 'doctor'),
  ('vrach7', 'Врач-оториноларинголог', 'ent', 'Первая', 'Оториноларингология', '801', 'doctor'),
  ('vrach8', 'Врач-невролог', 'neuro', 'Первая', 'Неврология', '102', 'doctor'),
  ('vrach9', 'Врач-терапевт', 'therapy', 'Вторая', 'Терапия', '202', 'doctor'),
  ('vrach10', 'Врач ультразвуковой диагностики', 'diag', 'Высшая', 'Диагностика', '302', 'doctor'),
  ('medsestra2', 'Медицинская сестра', 'surgery', NULL, 'Хирургия', '401', 'nurse'),
  ('medsestra3', 'Медицинская сестра', 'cardio', NULL, 'Кардиология', '601', 'nurse'),
  ('medsestra4', 'Медицинская сестра', 'diag', NULL, 'Диагностика', '301', 'nurse')
) AS v(login, position, specialty, category, dept, room_no, kind)
JOIN users u ON u.login = v.login
JOIN lookups l ON l.kind = 'specialty' AND l.code = v.specialty
JOIN departments d ON d.name = v.dept
JOIN rooms rm ON rm.department_id = d.id AND rm.number = v.room_no
WHERE NOT EXISTS (SELECT 1 FROM staff s WHERE s.user_id = u.id);

INSERT INTO patients (user_id, full_name, birth_date, sex, phone, email, address, policy_number, consent)
SELECT u.id, u.full_name, v.birth_date::date, v.sex, u.phone, u.email, v.address, v.policy, true
FROM (VALUES
  ('pacient2', '1988-06-14', 'f', 'Москва, ул. Ремизова, д. 8', 'ДМС-10021'),
  ('pacient3', '1995-09-03', 'm', 'Москва, Нагорная ул., д. 22', 'ОМС-10022')
) AS v(login, birth_date, sex, address, policy)
JOIN users u ON u.login = v.login
WHERE NOT EXISTS (SELECT 1 FROM patients p WHERE p.user_id = u.id);

INSERT INTO patients (full_name, birth_date, sex, phone, address, policy_number, consent)
SELECT v.full_name, v.birth_date::date, v.sex, v.phone, v.address, v.policy, true
FROM (VALUES
  ('Алексеева Нина Петровна', '1956-02-11', 'f', '+79031000001', 'Москва, ул. Ремизова, д. 12', 'ОМС-41001'),
  ('Баранов Игорь Степанович', '1964-07-19', 'm', '+79031000002', 'Москва, Электролитный проезд, д. 7', 'ДМС-41002'),
  ('Виноградова Елена Сергеевна', '1972-12-01', 'f', '+79031000003', 'Москва, Нагорная ул., д. 5', 'ОМС-41003'),
  ('Григорьев Максим Олегович', '1981-03-28', 'm', '+79031000004', 'Москва, ул. Нагорная, д. 9', 'ДМС-41004'),
  ('Данилова Татьяна Ильинична', '1948-10-09', 'f', '+79031000005', 'Москва, ул. Ремизова, д. 2', 'ОМС-41005'),
  ('Ершов Денис Павлович', '1991-01-17', 'm', '+79031000006', 'Москва, Варшавское ш., д. 14', 'ДМС-41006'),
  ('Жукова Лариса Андреевна', '1969-05-23', 'f', '+79031000007', 'Москва, Нагорная ул., д. 18', 'ОМС-41007'),
  ('Зайцев Олег Викторович', '1959-08-30', 'm', '+79031000008', 'Москва, Электролитный проезд, д. 11', 'ДМС-41008'),
  ('Ильина Ксения Романовна', '1998-04-04', 'f', '+79031000009', 'Москва, ул. Ремизова, д. 19', 'ОМС-41009'),
  ('Калинин Борис Евгеньевич', '1944-11-12', 'm', '+79031000010', 'Москва, Нагорная ул., д. 3', 'ОМС-41010'),
  ('Ларионова Вера Михайловна', '1952-06-06', 'f', '+79031000011', 'Москва, ул. Нагорная, д. 15', 'ДМС-41011'),
  ('Мельников Артём Сергеевич', '1986-09-21', 'm', '+79031000012', 'Москва, Варшавское ш., д. 6', 'ОМС-41012'),
  ('Новикова Светлана Игоревна', '1977-02-02', 'f', '+79031000013', 'Москва, ул. Ремизова, д. 6', 'ДМС-41013'),
  ('Осипов Глеб Андреевич', '2001-07-07', 'm', '+79031000014', 'Москва, Нагорная ул., д. 27', 'ОМС-41014'),
  ('Павлова Инна Васильевна', '1961-12-15', 'f', '+79031000015', 'Москва, Электролитный проезд, д. 5', 'ОМС-41015'),
  ('Романов Юрий Петрович', '1950-03-03', 'm', '+79031000016', 'Москва, ул. Нагорная, д. 4', 'ДМС-41016')
) AS v(full_name, birth_date, sex, phone, address, policy)
WHERE NOT EXISTS (SELECT 1 FROM patients p WHERE p.full_name = v.full_name);

INSERT INTO medical_cards (patient_id, anamnesis)
SELECT p.id, 'Карта заведена при регистрации в учебной системе.'
FROM patients p
WHERE NOT EXISTS (SELECT 1 FROM medical_cards m WHERE m.patient_id = p.id);

INSERT INTO services (name, service_type, price, duration_min, department_id, active)
SELECT v.name, v.service_type, v.price, v.duration_min, d.id, true
FROM (VALUES
  ('Консультация хирурга', 'consult', 4800, 30, 'Хирургия'),
  ('Перевязка', 'procedure', 1800, 20, 'Хирургия'),
  ('Консультация онколога', 'consult', 5500, 40, 'Онкология'),
  ('Химиотерапия, сеанс', 'treatment', 28000, 120, 'Онкология'),
  ('Консультация кардиолога', 'consult', 4600, 30, 'Кардиология'),
  ('ЭКГ', 'diag', 1500, 20, 'Кардиология'),
  ('Занятие ЛФК', 'procedure', 2200, 45, 'Реабилитация'),
  ('Консультация реабилитолога', 'consult', 3900, 30, 'Реабилитация'),
  ('Приём ЛОР-врача', 'consult', 3600, 30, 'Оториноларингология'),
  ('Промывание пазух', 'procedure', 2400, 25, 'Оториноларингология'),
  ('УЗИ органов брюшной полости', 'diag', 3200, 30, 'Диагностика'),
  ('Повторный приём невролога', 'consult', 3800, 30, 'Неврология'),
  ('Повторный приём терапевта', 'consult', 2800, 20, 'Терапия'),
  ('Электронейромиография', 'diag', 4200, 40, 'Неврология'),
  ('Профилактический осмотр терапевта', 'consult', 2500, 20, 'Терапия'),
  ('УЗИ щитовидной железы', 'diag', 2800, 20, 'Диагностика'),
  ('Холтеровское мониторирование', 'diag', 3500, 30, 'Кардиология'),
  ('Повторная консультация онколога', 'consult', 4200, 30, 'Онкология'),
  ('Снятие швов', 'procedure', 1600, 20, 'Хирургия'),
  ('Лечебный массаж', 'procedure', 2700, 40, 'Реабилитация'),
  ('Удаление серной пробки', 'procedure', 1500, 15, 'Оториноларингология')
) AS v(name, service_type, price, duration_min, dept)
JOIN departments d ON d.name = v.dept
WHERE NOT EXISTS (SELECT 1 FROM services s WHERE s.name = v.name);

INSERT INTO studies (name, study_type, method, unit, ref_low, ref_high, critical_low, critical_high, price, prep)
SELECT v.name, 'lab', v.method, v.unit, v.ref_low, v.ref_high, v.critical_low, v.critical_high, v.price, v.prep
FROM (VALUES
  ('Лейкоциты', 'Подсчёт', '10^9/л', 4.0, 9.0, 1.5, 30.0, 350, 'Не требуется'),
  ('Тромбоциты', 'Подсчёт', '10^9/л', 150, 400, 30, 1000, 350, 'Не требуется'),
  ('АЛТ', 'Кинетический', 'Ед/л', 0, 40, NULL, 500, 400, 'Натощак'),
  ('АСТ', 'Кинетический', 'Ед/л', 0, 40, NULL, 500, 400, 'Натощак'),
  ('Холестерин', 'Ферментативный', 'ммоль/л', 0, 5.2, NULL, 12, 450, 'Натощак'),
  ('Креатинин', 'Кинетический', 'мкмоль/л', 44, 110, 20, 800, 420, 'Натощак'),
  ('ТТГ', 'Иммуноанализ', 'мМЕ/л', 0.4, 4.0, 0.05, 40, 700, 'Утром'),
  ('С-реактивный белок', 'Иммунотурбидиметрия', 'мг/л', 0, 5, NULL, 200, 550, 'Не требуется')
) AS v(name, method, unit, ref_low, ref_high, critical_low, critical_high, price, prep)
WHERE NOT EXISTS (SELECT 1 FROM studies s WHERE s.name = v.name);

INSERT INTO diagnoses (code, name)
SELECT v.code, v.name
FROM (VALUES
  ('I20.9', 'Стенокардия неуточнённая'),
  ('I63.9', 'Инфаркт мозга неуточнённый'),
  ('E11.9', 'Сахарный диабет 2 типа'),
  ('M54.5', 'Боль внизу спины'),
  ('J00', 'Острый назофарингит'),
  ('J32.0', 'Хронический верхнечелюстной синусит'),
  ('K40.9', 'Паховая грыжа без непроходимости'),
  ('C50.9', 'Злокачественное новообразование молочной железы'),
  ('I10.0', 'Гипертоническая болезнь, наблюдение'),
  ('G35', 'Рассеянный склероз')
) AS v(code, name)
WHERE NOT EXISTS (SELECT 1 FROM diagnoses d WHERE d.code = v.code);

INSERT INTO equipment (name, inventory_no, department_id, room_id, state, last_service)
SELECT v.name, v.inv, d.id, rm.id, v.state, CURRENT_DATE - v.days
FROM (VALUES
  ('Электрокардиограф', 'INV-601', 'Кардиология', '601', 'ok', 12),
  ('Аппарат УЗИ', 'INV-302', 'Диагностика', '302', 'ok', 8),
  ('Операционная лампа', 'INV-402', 'Хирургия', '402', 'ok', 30),
  ('ЛОР-комбайн', 'INV-801', 'Оториноларингология', '801', 'service', 3),
  ('Дорожка реабилитационная', 'INV-701', 'Реабилитация', '701', 'ok', 40),
  ('Инфузомат', 'INV-501', 'Онкология', '501', 'ok', 15)
) AS v(name, inv, dept, room_no, state, days)
JOIN departments d ON d.name = v.dept
JOIN rooms rm ON rm.department_id = d.id AND rm.number = v.room_no
WHERE NOT EXISTS (SELECT 1 FROM equipment e WHERE e.inventory_no = v.inv);

INSERT INTO schedule_slots (staff_id, room_id, slot_date, starts_at, duration_min, status)
SELECT s.id, s.room_id, d::date, (time '09:00' + make_interval(mins => n))::time, 30, 'free'
FROM staff s
CROSS JOIN generate_series(CURRENT_DATE - 5, CURRENT_DATE + 7, interval '1 day') AS d
CROSS JOIN generate_series(0, 270, 30) AS n
WHERE s.staff_kind = 'doctor'
  AND NOT EXISTS (
    SELECT 1 FROM schedule_slots sl
    WHERE sl.staff_id = s.id
      AND sl.slot_date = d::date
      AND sl.starts_at = (time '09:00' + make_interval(mins => n))::time
  );

DO $$
DECLARE
  doc record;
  pat int;
  svc int;
  slot int;
  appt int;
  card int;
  inv int;
  diag int;
  i int;
BEGIN
  IF EXISTS (SELECT 1 FROM appointments WHERE comment = 'учебное наполнение') THEN
    RETURN;
  END IF;

  FOR doc IN SELECT id, department_id, user_id, full_name FROM staff WHERE staff_kind = 'doctor' LOOP
    SELECT id INTO svc FROM services
    WHERE department_id = doc.department_id AND service_type = 'consult' AND active
    ORDER BY id LIMIT 1;
    IF svc IS NULL THEN
      CONTINUE;
    END IF;

    FOR i IN 1..3 LOOP
      SELECT sl.id INTO slot FROM schedule_slots sl
      WHERE sl.staff_id = doc.id AND sl.status = 'free' AND sl.slot_date < CURRENT_DATE
        AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.slot_id = sl.id)
      ORDER BY sl.slot_date DESC, sl.starts_at
      LIMIT 1;
      EXIT WHEN slot IS NULL;
      SELECT id INTO pat FROM patients ORDER BY id OFFSET ((doc.id + i) % (SELECT count(*) FROM patients)) LIMIT 1;
      UPDATE schedule_slots SET status = 'booked' WHERE id = slot;
      INSERT INTO appointments (patient_id, staff_id, service_id, slot_id, source, status, comment, created_by, created_at)
      VALUES (pat, doc.id, svc, slot, 'desk', 'completed', 'учебное наполнение', 2, CURRENT_TIMESTAMP - (i || ' days')::interval)
      RETURNING id INTO appt;
      SELECT id INTO card FROM medical_cards WHERE patient_id = pat;
      SELECT id INTO diag FROM diagnoses ORDER BY id OFFSET ((doc.id + i) % (SELECT count(*) FROM diagnoses)) LIMIT 1;
      INSERT INTO medical_records (card_id, appointment_id, author_staff_id, version, complaints, exam, conclusion, recommendations, signed)
      VALUES (card, appt, doc.id, 1, 'Жалобы по профилю отделения.', 'Осмотр без острых осложнений.', 'Наблюдение, плановое лечение.', 'Контрольный визит по самочувствию.', true);
      INSERT INTO record_diagnoses (record_id, diagnosis_id)
      SELECT id, diag FROM medical_records WHERE appointment_id = appt;
      INSERT INTO invoices (patient_id, appointment_id, status, created_at)
      VALUES (pat, appt, 'paid', CURRENT_TIMESTAMP - (i || ' days')::interval)
      RETURNING id INTO inv;
      INSERT INTO invoice_items (invoice_id, service_id, title, qty, price)
      SELECT inv, s.id, s.name, 1, s.price FROM services s WHERE s.id = svc;
      INSERT INTO payments (invoice_id, amount, method, kind, created_by, created_at)
      SELECT inv, s.price, 'card', 'payment', 2, CURRENT_TIMESTAMP - (i || ' days')::interval
      FROM services s WHERE s.id = svc;
    END LOOP;

    SELECT sl.id INTO slot FROM schedule_slots sl
    WHERE sl.staff_id = doc.id AND sl.status = 'free' AND sl.slot_date = CURRENT_DATE
      AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.slot_id = sl.id)
    ORDER BY sl.starts_at LIMIT 1;
    IF slot IS NOT NULL THEN
      SELECT id INTO pat FROM patients ORDER BY id OFFSET (doc.id % (SELECT count(*) FROM patients)) LIMIT 1;
      UPDATE schedule_slots SET status = 'booked' WHERE id = slot;
      INSERT INTO appointments (patient_id, staff_id, service_id, slot_id, source, status, comment, created_by)
      VALUES (pat, doc.id, svc, slot, 'phone', 'arrived', 'учебное наполнение', 2);
    END IF;

    SELECT sl.id INTO slot FROM schedule_slots sl
    WHERE sl.staff_id = doc.id AND sl.status = 'free' AND sl.slot_date = CURRENT_DATE + 1
      AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.slot_id = sl.id)
    ORDER BY sl.starts_at LIMIT 1;
    IF slot IS NOT NULL THEN
      SELECT id INTO pat FROM patients ORDER BY id DESC OFFSET (doc.id % (SELECT count(*) FROM patients)) LIMIT 1;
      UPDATE schedule_slots SET status = 'booked' WHERE id = slot;
      INSERT INTO appointments (patient_id, staff_id, service_id, slot_id, source, status, comment, created_by)
      VALUES (pat, doc.id, svc, slot, 'site', 'planned', 'учебное наполнение', 2);
      INSERT INTO invoices (patient_id, appointment_id, status)
      SELECT pat, id, 'issued' FROM appointments WHERE slot_id = slot;
      INSERT INTO invoice_items (invoice_id, service_id, title, qty, price)
      SELECT i.id, s.id, s.name, 1, s.price
      FROM invoices i
      JOIN appointments a ON a.id = i.appointment_id
      JOIN services s ON s.id = a.service_id
      WHERE a.slot_id = slot;
    END IF;
  END LOOP;
END $$;

INSERT INTO contracts (patient_id, insurer, terms, tariff, valid_from, valid_to)
SELECT p.id, 'Учебная страховая', 'Амбулаторная помощь', 'Расширенный', CURRENT_DATE - 60, CURRENT_DATE + 300
FROM patients p
WHERE p.policy_number LIKE 'ДМС%'
  AND NOT EXISTS (SELECT 1 FROM contracts c WHERE c.patient_id = p.id);

SELECT setval('departments_id_seq', (SELECT max(id) FROM departments));
SELECT setval('rooms_id_seq', (SELECT max(id) FROM rooms));
SELECT setval('users_id_seq', (SELECT max(id) FROM users));
SELECT setval('staff_id_seq', (SELECT max(id) FROM staff));
SELECT setval('patients_id_seq', (SELECT max(id) FROM patients));
SELECT setval('medical_cards_id_seq', (SELECT max(id) FROM medical_cards));
SELECT setval('services_id_seq', (SELECT max(id) FROM services));
SELECT setval('studies_id_seq', (SELECT max(id) FROM studies));
SELECT setval('diagnoses_id_seq', (SELECT max(id) FROM diagnoses));
SELECT setval('lookups_id_seq', (SELECT max(id) FROM lookups));
SELECT setval('equipment_id_seq', (SELECT max(id) FROM equipment));
SELECT setval('schedule_slots_id_seq', (SELECT max(id) FROM schedule_slots));
SELECT setval('appointments_id_seq', (SELECT max(id) FROM appointments));
SELECT setval('medical_records_id_seq', (SELECT max(id) FROM medical_records));
SELECT setval('invoices_id_seq', (SELECT max(id) FROM invoices));
SELECT setval('invoice_items_id_seq', (SELECT max(id) FROM invoice_items));
SELECT setval('payments_id_seq', (SELECT max(id) FROM payments));
SELECT setval('contracts_id_seq', (SELECT max(id) FROM contracts));

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code = 'appointments.status'
WHERE r.code IN ('doctor', 'patient')
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

DO $$
DECLARE
  v record;
  v_login text;
  v_role integer;
  v_user integer;
BEGIN
  SELECT id INTO v_role FROM roles WHERE code = 'doctor';
  FOR v IN
    SELECT id, full_name FROM staff
    WHERE staff_kind = 'doctor' AND user_id IS NULL
  LOOP
    v_login := 'vrach' || v.id;
    WHILE EXISTS (SELECT 1 FROM users WHERE login = v_login) LOOP
      v_login := v_login || 'x';
    END LOOP;
    INSERT INTO users (login, password_hash, full_name, status, role_id)
    VALUES (v_login, crypt('Klinika2026', gen_salt('bf')), v.full_name, 'active', v_role)
    RETURNING id INTO v_user;
    INSERT INTO user_settings (user_id) VALUES (v_user);
    UPDATE staff SET user_id = v_user WHERE id = v.id;
  END LOOP;
END $$;

ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_slot_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS appointments_slot_active
  ON appointments (slot_id)
  WHERE slot_id IS NOT NULL
    AND status NOT IN ('cancelled', 'noshow', 'rescheduled');
