CREATE OR REPLACE FUNCTION oshibka(p_kod text, p_tekst text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '%', p_tekst USING DETAIL = p_kod, ERRCODE = 'P0001';
END;
$$;

CREATE OR REPLACE FUNCTION proverit_pravo(p_user integer, p_code text) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1
    FROM users u
    JOIN role_permissions rp ON rp.role_id = u.role_id
    JOIN permissions p ON p.id = rp.permission_id
    WHERE u.id = p_user AND u.status = 'active' AND p.code = p_code
  );
$$;

CREATE OR REPLACE FUNCTION rol_polzovatelya(p_user integer) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT r.code
  FROM users u
  JOIN roles r ON r.id = u.role_id
  WHERE u.id = p_user AND u.status = 'active';
$$;

CREATE OR REPLACE FUNCTION vidit_meddannye(p_user integer, p_patient integer) RETURNS boolean
LANGUAGE plpgsql STABLE AS $$
DECLARE
  v_role text;
BEGIN
  v_role := rol_polzovatelya(p_user);
  IF v_role = 'patient' THEN
    RETURN EXISTS (SELECT 1 FROM patients WHERE id = p_patient AND user_id = p_user);
  ELSIF v_role = 'doctor' THEN
    RETURN EXISTS (
      SELECT 1 FROM staff s
      WHERE s.user_id = p_user AND (
        EXISTS (SELECT 1 FROM appointments a WHERE a.patient_id = p_patient AND a.staff_id = s.id)
        OR EXISTS (SELECT 1 FROM orders o WHERE o.patient_id = p_patient AND o.doctor_staff_id = s.id)
      )
    );
  ELSIF v_role = 'nurse' THEN
    RETURN EXISTS (
      SELECT 1 FROM orders o
      JOIN staff s ON s.user_id = p_user
      WHERE o.patient_id = p_patient
    );
  ELSIF v_role = 'registrar' THEN
    RETURN proverit_pravo(p_user, 'patients.read');
  END IF;
  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION dolg_scheta(p_invoice integer) RETURNS numeric
LANGUAGE sql STABLE AS $$
  SELECT GREATEST(
    COALESCE((SELECT sum(price * qty) FROM invoice_items WHERE invoice_id = p_invoice), 0)
    - COALESCE((SELECT discount FROM invoices WHERE id = p_invoice), 0)
    - COALESCE((
      SELECT sum(CASE WHEN kind = 'payment' THEN amount ELSE -amount END)
      FROM payments WHERE invoice_id = p_invoice
    ), 0),
    0
  );
$$;

CREATE OR REPLACE FUNCTION obnovit_status_scheta(p_invoice integer) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  v_dolg numeric;
  v_nach numeric;
  v_opl numeric;
  v_status text;
BEGIN
  SELECT status INTO v_status FROM invoices WHERE id = p_invoice FOR UPDATE;
  IF v_status = 'cancelled' THEN
    RETURN;
  END IF;
  v_nach := COALESCE((SELECT sum(price * qty) FROM invoice_items WHERE invoice_id = p_invoice), 0)
            - COALESCE((SELECT discount FROM invoices WHERE id = p_invoice), 0);
  v_opl := COALESCE((
    SELECT sum(CASE WHEN kind = 'payment' THEN amount ELSE -amount END)
    FROM payments WHERE invoice_id = p_invoice
  ), 0);
  v_dolg := v_nach - v_opl;
  IF v_opl <= 0 THEN
    UPDATE invoices SET status = 'issued' WHERE id = p_invoice;
  ELSIF v_dolg <= 0 THEN
    UPDATE invoices SET status = 'paid' WHERE id = p_invoice;
  ELSE
    UPDATE invoices SET status = 'partial' WHERE id = p_invoice;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION pereschitat_posle_otmeny(p_appointment integer, p_actor integer, p_reason text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  v_invoice integer;
  v_net numeric;
BEGIN
  SELECT id INTO v_invoice FROM invoices WHERE appointment_id = p_appointment ORDER BY id DESC LIMIT 1;
  IF v_invoice IS NULL THEN
    RETURN;
  END IF;
  v_net := COALESCE((
    SELECT sum(CASE WHEN kind = 'payment' THEN amount ELSE -amount END)
    FROM payments WHERE invoice_id = v_invoice
  ), 0);
  IF v_net > 0 THEN
    IF coalesce(length(trim(p_reason)), 0) = 0 THEN
      PERFORM oshibka('NET_OSNOVANIYA', 'Возврат возможен только при указании основания');
    END IF;
    INSERT INTO payments (invoice_id, amount, method, kind, reason, created_by)
    VALUES (v_invoice, v_net, 'card', 'refund', p_reason, p_actor);
  END IF;
  UPDATE invoices SET status = 'cancelled' WHERE id = v_invoice;
END;
$$;

CREATE OR REPLACE FUNCTION zapisat_na_priem(
  p_actor integer,
  p_patient integer,
  p_slot integer,
  p_service integer,
  p_source text,
  p_comment text
) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  v_role text;
  v_staff integer;
  v_slot_status text;
  v_date date;
  v_time time;
  v_staff_status text;
  v_kind text;
  v_service_active boolean;
  v_price numeric;
  v_title text;
  v_id integer;
  v_invoice integer;
BEGIN
  v_role := rol_polzovatelya(p_actor);
  IF v_role = 'patient' THEN
    IF NOT EXISTS (SELECT 1 FROM patients WHERE id = p_patient AND user_id = p_actor) THEN
      PERFORM oshibka('NET_PRAV', 'Пациент записывает только себя');
    END IF;
  ELSIF v_role = 'registrar' THEN
    IF NOT proverit_pravo(p_actor, 'appointments.write') THEN
      PERFORM oshibka('NET_PRAV', 'Недостаточно прав для записи');
    END IF;
  ELSE
    PERFORM oshibka('NET_PRAV', 'Запись создаёт регистратор или пациент');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM patients WHERE id = p_patient) THEN
    PERFORM oshibka('NET_PACIENTA', 'Пациент не найден');
  END IF;

  SELECT staff_id, status, slot_date, starts_at
    INTO v_staff, v_slot_status, v_date, v_time
  FROM schedule_slots WHERE id = p_slot FOR UPDATE;
  IF NOT FOUND THEN
    PERFORM oshibka('SLOT_NET', 'Слот расписания не найден');
  END IF;
  IF v_slot_status <> 'free' THEN
    PERFORM oshibka('SLOT_ZANYAT', 'Выбранное время уже занято. Выберите другое время');
  END IF;
  IF v_date < CURRENT_DATE THEN
    PERFORM oshibka('DATA', 'Нельзя записаться на прошедшую дату');
  END IF;

  SELECT status, staff_kind INTO v_staff_status, v_kind FROM staff WHERE id = v_staff;
  IF v_staff_status IS DISTINCT FROM 'active' OR v_kind IS DISTINCT FROM 'doctor' THEN
    PERFORM oshibka('VRACH', 'Нельзя записать пациента к неактивному врачу');
  END IF;

  SELECT active, price, name INTO v_service_active, v_price, v_title
  FROM services WHERE id = p_service;
  IF NOT FOUND OR v_service_active IS NOT TRUE THEN
    PERFORM oshibka('USLUGA', 'Услуга недоступна');
  END IF;

  IF EXISTS (
    SELECT 1
    FROM appointments a
    JOIN schedule_slots s ON s.id = a.slot_id
    WHERE a.patient_id = p_patient
      AND a.status NOT IN ('cancelled', 'noshow', 'rescheduled')
      AND s.slot_date = v_date
      AND s.starts_at = v_time
  ) THEN
    PERFORM oshibka('KONFLIKT', 'У пациента уже есть запись на это время');
  END IF;

  INSERT INTO appointments (patient_id, staff_id, service_id, slot_id, source, status, comment, created_by)
  VALUES (p_patient, v_staff, p_service, p_slot, p_source, 'planned', NULLIF(p_comment, ''), p_actor)
  RETURNING id INTO v_id;

  UPDATE schedule_slots SET status = 'booked' WHERE id = p_slot;

  INSERT INTO medical_cards (patient_id)
  VALUES (p_patient)
  ON CONFLICT (patient_id) DO NOTHING;

  INSERT INTO invoices (patient_id, appointment_id, status)
  VALUES (p_patient, v_id, 'issued')
  RETURNING id INTO v_invoice;

  INSERT INTO invoice_items (invoice_id, service_id, title, qty, price)
  VALUES (v_invoice, p_service, v_title, 1, v_price);

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION perenesti_zapis(p_actor integer, p_id integer, p_slot integer) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  v_role text;
  v_status text;
  v_patient integer;
  v_old_slot integer;
  v_staff integer;
  v_date date;
  v_time time;
  v_slot_status text;
BEGIN
  SELECT status, patient_id, slot_id INTO v_status, v_patient, v_old_slot
  FROM appointments WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    PERFORM oshibka('NET_ZAPISI', 'Запись не найдена');
  END IF;
  IF v_status NOT IN ('planned', 'confirmed') THEN
    PERFORM oshibka('STATUS', 'Перенести можно только запланированную или подтверждённую запись');
  END IF;

  v_role := rol_polzovatelya(p_actor);
  IF v_role = 'patient' THEN
    IF NOT EXISTS (SELECT 1 FROM patients WHERE id = v_patient AND user_id = p_actor) THEN
      PERFORM oshibka('NET_PRAV', 'Пациент переносит только свою запись');
    END IF;
  ELSIF v_role <> 'registrar' OR NOT proverit_pravo(p_actor, 'appointments.write') THEN
    PERFORM oshibka('NET_PRAV', 'Недостаточно прав для переноса');
  END IF;

  SELECT staff_id, status, slot_date, starts_at
    INTO v_staff, v_slot_status, v_date, v_time
  FROM schedule_slots WHERE id = p_slot FOR UPDATE;
  IF v_slot_status IS DISTINCT FROM 'free' THEN
    PERFORM oshibka('SLOT_ZANYAT', 'Выбранное время уже занято. Выберите другое время');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM staff WHERE id = v_staff AND status = 'active' AND staff_kind = 'doctor') THEN
    PERFORM oshibka('VRACH', 'Нельзя записать пациента к неактивному врачу');
  END IF;
  IF EXISTS (
    SELECT 1 FROM appointments a
    JOIN schedule_slots s ON s.id = a.slot_id
    WHERE a.patient_id = v_patient
      AND a.id <> p_id
      AND a.status NOT IN ('cancelled', 'noshow', 'rescheduled')
      AND s.slot_date = v_date AND s.starts_at = v_time
  ) THEN
    PERFORM oshibka('KONFLIKT', 'У пациента уже есть запись на это время');
  END IF;

  UPDATE schedule_slots SET status = 'free' WHERE id = v_old_slot;
  UPDATE schedule_slots SET status = 'booked' WHERE id = p_slot;
  UPDATE appointments SET slot_id = p_slot, staff_id = v_staff, status = 'planned' WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION smenit_status_zapisi(
  p_actor integer, p_id integer, p_status text, p_reason text
) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  v_status text;
  v_patient integer;
  v_staff integer;
  v_role text;
BEGIN
  SELECT status, patient_id, staff_id INTO v_status, v_patient, v_staff
  FROM appointments WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    PERFORM oshibka('NET_ZAPISI', 'Запись не найдена');
  END IF;

  v_role := rol_polzovatelya(p_actor);
  IF v_role = 'patient' THEN
    IF NOT EXISTS (SELECT 1 FROM patients WHERE id = v_patient AND user_id = p_actor) THEN
      PERFORM oshibka('NET_PRAV', 'Пациент видит только собственные записи');
    END IF;
    IF p_status <> 'cancelled' OR v_status NOT IN ('planned', 'confirmed') THEN
      PERFORM oshibka('STATUS', 'Пациент может отменить только запланированную или подтверждённую запись');
    END IF;
  ELSIF v_role = 'registrar' THEN
    IF NOT proverit_pravo(p_actor, 'appointments.status') THEN
      PERFORM oshibka('NET_PRAV', 'Недостаточно прав');
    END IF;
    IF p_status NOT IN ('confirmed', 'arrived', 'noshow', 'cancelled') THEN
      PERFORM oshibka('STATUS', 'Регистратор подтверждает визит, отмечает прибытие, неявку или отмену');
    END IF;
  ELSIF v_role = 'doctor' THEN
    IF NOT EXISTS (SELECT 1 FROM staff WHERE id = v_staff AND user_id = p_actor) THEN
      PERFORM oshibka('NET_PRAV', 'Врач ведёт только свой приём');
    END IF;
    IF p_status NOT IN ('in_progress', 'completed') THEN
      PERFORM oshibka('STATUS', 'Врач начинает или завершает приём');
    END IF;
  ELSE
    PERFORM oshibka('NET_PRAV', 'Недостаточно прав для смены статуса');
  END IF;

  IF p_status = 'confirmed' AND v_status <> 'planned' THEN
    PERFORM oshibka('STATUS', 'Подтвердить можно только запланированную запись');
  ELSIF p_status = 'arrived' AND v_status NOT IN ('planned', 'confirmed') THEN
    PERFORM oshibka('STATUS', 'Отметить прибытие можно до начала приёма');
  ELSIF p_status = 'in_progress' AND v_status <> 'arrived' THEN
    PERFORM oshibka('STATUS', 'Приём начинается после отметки о прибытии');
  ELSIF p_status = 'completed' AND v_status <> 'in_progress' THEN
    PERFORM oshibka('STATUS', 'Завершить можно только начатый приём');
  ELSIF p_status = 'noshow' AND v_status NOT IN ('planned', 'confirmed') THEN
    PERFORM oshibka('STATUS', 'Неявку отмечают до прибытия пациента');
  ELSIF p_status = 'cancelled' AND v_status IN ('completed', 'cancelled', 'in_progress') THEN
    PERFORM oshibka('STATUS', 'Эту запись уже нельзя отменить');
  END IF;

  IF p_status = 'completed' AND NOT EXISTS (
    SELECT 1 FROM medical_records mr
    WHERE mr.appointment_id = p_id AND mr.signed
      AND char_length(trim(mr.complaints)) > 0
      AND char_length(trim(mr.conclusion)) > 0
  ) THEN
    PERFORM oshibka('NET_MED', 'Нельзя завершить приём без подписанных жалоб и заключения');
  END IF;

  IF p_status = 'cancelled' THEN
    IF coalesce(length(trim(p_reason)), 0) = 0 THEN
      PERFORM oshibka('NET_PRICHINY', 'Укажите причину отмены');
    END IF;
    UPDATE appointments SET status = 'cancelled', cancel_reason = p_reason WHERE id = p_id;
    UPDATE schedule_slots SET status = 'free'
    WHERE id = (SELECT slot_id FROM appointments WHERE id = p_id);
    PERFORM pereschitat_posle_otmeny(p_id, p_actor, p_reason);
  ELSIF p_status = 'noshow' THEN
    UPDATE appointments SET status = 'noshow' WHERE id = p_id;
    UPDATE schedule_slots SET status = 'free'
    WHERE id = (SELECT slot_id FROM appointments WHERE id = p_id);
  ELSE
    UPDATE appointments SET status = p_status WHERE id = p_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION podpisat_medzapis(
  p_actor integer,
  p_appointment integer,
  p_complaints text,
  p_exam text,
  p_conclusion text,
  p_recommendations text,
  p_diagnoses integer[],
  p_reason text
) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  v_staff integer;
  v_patient integer;
  v_status text;
  v_card integer;
  v_version integer;
  v_id integer;
  v_fio text;
  v_doctor text;
  v_diag text;
BEGIN
  IF NOT proverit_pravo(p_actor, 'records.write') THEN
    PERFORM oshibka('NET_PRAV', 'Подписывать медицинскую запись может только врач');
  END IF;
  IF coalesce(length(trim(p_complaints)), 0) = 0 OR coalesce(length(trim(p_conclusion)), 0) = 0 THEN
    PERFORM oshibka('NET_MED', 'Для подписи нужны жалобы и заключение');
  END IF;

  SELECT a.patient_id, a.staff_id, a.status, p.full_name, s.full_name
    INTO v_patient, v_staff, v_status, v_fio, v_doctor
  FROM appointments a
  JOIN patients p ON p.id = a.patient_id
  JOIN staff s ON s.id = a.staff_id
  WHERE a.id = p_appointment
  FOR UPDATE OF a;

  IF NOT FOUND THEN
    PERFORM oshibka('NET_ZAPISI', 'Запись не найдена');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM staff WHERE id = v_staff AND user_id = p_actor AND staff_kind = 'doctor') THEN
    PERFORM oshibka('NET_PRAV', 'Врач подписывает только свой приём');
  END IF;
  IF v_status NOT IN ('arrived', 'in_progress') THEN
    PERFORM oshibka('STATUS', 'Медицинскую запись оформляют, когда пациент на приёме');
  END IF;

  INSERT INTO medical_cards (patient_id) VALUES (v_patient) ON CONFLICT (patient_id) DO NOTHING;
  SELECT id INTO v_card FROM medical_cards WHERE patient_id = v_patient;

  SELECT COALESCE(max(version), 0) + 1 INTO v_version
  FROM medical_records WHERE appointment_id = p_appointment;
  IF v_version > 1 AND coalesce(length(trim(p_reason)), 0) = 0 THEN
    PERFORM oshibka('VERSIYA', 'Для новой версии укажите причину изменения');
  END IF;

  INSERT INTO medical_records (
    card_id, appointment_id, author_staff_id, version, complaints, exam, conclusion,
    recommendations, signed, change_reason
  ) VALUES (
    v_card, p_appointment, v_staff, v_version, trim(p_complaints), NULLIF(trim(p_exam), ''),
    trim(p_conclusion), NULLIF(trim(p_recommendations), ''), true, NULLIF(trim(coalesce(p_reason, '')), '')
  ) RETURNING id INTO v_id;

  IF p_diagnoses IS NOT NULL THEN
    INSERT INTO record_diagnoses (record_id, diagnosis_id)
    SELECT v_id, d
    FROM unnest(p_diagnoses) AS d
    JOIN diagnoses dg ON dg.id = d;
  END IF;

  SELECT string_agg(dg.code || ' ' || dg.name, ', ') INTO v_diag
  FROM record_diagnoses rd
  JOIN diagnoses dg ON dg.id = rd.diagnosis_id
  WHERE rd.record_id = v_id;

  INSERT INTO documents (patient_id, doc_type, title, author_user_id, version, status, body)
  VALUES (
    v_patient,
    'conclusion',
    'Заключение по приёму',
    p_actor,
    v_version,
    'active',
    'Юсуповская больница' || E'\n' ||
    'Пациент: ' || v_fio || E'\n' ||
    'Врач: ' || v_doctor || E'\n' ||
    'Дата: ' || to_char(now(), 'DD.MM.YYYY HH24:MI') || E'\n' ||
    'Версия: ' || v_version || E'\n\n' ||
    'Жалобы: ' || trim(p_complaints) || E'\n' ||
    'Осмотр: ' || coalesce(trim(p_exam), '—') || E'\n' ||
    'Диагноз: ' || coalesce(v_diag, '—') || E'\n' ||
    'Заключение: ' || trim(p_conclusion) || E'\n' ||
    'Рекомендации: ' || coalesce(trim(p_recommendations), '—') || E'\n\n' ||
    'Подпись врача, идентификатор пользователя ' || p_actor
  );

  IF v_status = 'arrived' THEN
    UPDATE appointments SET status = 'in_progress' WHERE id = p_appointment;
  END IF;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION sozdat_naznachenie(
  p_actor integer,
  p_appointment integer,
  p_kind text,
  p_title text,
  p_study integer,
  p_service integer,
  p_dosage text,
  p_period text
) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  v_staff integer;
  v_patient integer;
  v_id integer;
BEGIN
  IF NOT proverit_pravo(p_actor, 'orders.create') THEN
    PERFORM oshibka('NET_PRAV', 'Назначение создаёт врач');
  END IF;
  SELECT a.patient_id, s.id INTO v_patient, v_staff
  FROM appointments a
  JOIN staff s ON s.id = a.staff_id AND s.user_id = p_actor
  WHERE a.id = p_appointment AND a.status IN ('arrived', 'in_progress', 'completed');
  IF NOT FOUND THEN
    PERFORM oshibka('NET_PRAV', 'Назначение доступно только по своему приёму');
  END IF;
  INSERT INTO orders (
    patient_id, doctor_staff_id, appointment_id, service_id, study_id, order_kind, title, dosage, period_text
  ) VALUES (
    v_patient, v_staff, p_appointment, p_service, p_study, p_kind, trim(p_title),
    NULLIF(p_dosage, ''), NULLIF(p_period, '')
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION vypolnit_naznachenie(
  p_actor integer,
  p_order integer,
  p_impossible boolean,
  p_reason text,
  p_indicators text,
  p_result text,
  p_comment text
) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  v_nurse integer;
  v_patient integer;
  v_doctor integer;
  v_status text;
BEGIN
  IF NOT proverit_pravo(p_actor, 'orders.perform') THEN
    PERFORM oshibka('NET_PRAV', 'Выполнение назначения фиксирует медицинская сестра');
  END IF;
  SELECT id INTO v_nurse FROM staff WHERE user_id = p_actor AND staff_kind = 'nurse' AND status = 'active';
  IF v_nurse IS NULL THEN
    PERFORM oshibka('NET_PRAV', 'Исполнитель не является медицинской сестрой');
  END IF;
  SELECT patient_id, doctor_staff_id, status INTO v_patient, v_doctor, v_status
  FROM orders WHERE id = p_order FOR UPDATE;
  IF NOT FOUND THEN
    PERFORM oshibka('NET_NAZNACHENIYA', 'Назначение не найдено');
  END IF;
  IF v_status NOT IN ('assigned', 'in_progress') THEN
    PERFORM oshibka('STATUS', 'Это назначение уже закрыто');
  END IF;
  IF p_impossible THEN
    IF coalesce(length(trim(p_reason)), 0) = 0 THEN
      PERFORM oshibka('NET_PRICHINY', 'Укажите причину, почему назначение невозможно выполнить');
    END IF;
    UPDATE orders SET status = 'impossible', fail_reason = trim(p_reason) WHERE id = p_order;
    INSERT INTO procedure_acts (
      order_id, patient_id, performer_staff_id, doctor_staff_id, indicators, result, comment, status
    ) VALUES (
      p_order, v_patient, v_nurse, v_doctor, NULLIF(p_indicators, ''), NULLIF(p_result, ''),
      trim(p_reason), 'impossible'
    );
  ELSE
    UPDATE orders SET status = 'done' WHERE id = p_order;
    INSERT INTO procedure_acts (
      order_id, patient_id, performer_staff_id, doctor_staff_id, indicators, result, comment, status
    ) VALUES (
      p_order, v_patient, v_nurse, v_doctor, NULLIF(p_indicators, ''), NULLIF(p_result, ''),
      NULLIF(p_comment, ''), 'done'
    );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION vnesti_rezultat(
  p_actor integer,
  p_order integer,
  p_value numeric,
  p_text text
) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  v_staff integer;
  v_patient integer;
  v_study integer;
  v_low numeric;
  v_high numeric;
  v_clow numeric;
  v_chigh numeric;
  v_unit text;
  v_flag text;
  v_status text;
  v_id integer;
BEGIN
  IF NOT proverit_pravo(p_actor, 'results.enter') THEN
    PERFORM oshibka('NET_PRAV', 'Результат вносит медицинская сестра');
  END IF;
  SELECT id INTO v_staff FROM staff WHERE user_id = p_actor AND staff_kind = 'nurse';
  SELECT o.patient_id, o.study_id, s.ref_low, s.ref_high, s.critical_low, s.critical_high, s.unit
    INTO v_patient, v_study, v_low, v_high, v_clow, v_chigh, v_unit
  FROM orders o
  LEFT JOIN studies s ON s.id = o.study_id
  WHERE o.id = p_order;
  IF v_patient IS NULL OR v_study IS NULL THEN
    PERFORM oshibka('NET_ISSLEDOVANIYA', 'У назначения нет исследования для результата');
  END IF;
  IF p_value IS NULL AND coalesce(length(trim(p_text)), 0) = 0 THEN
    PERFORM oshibka('NET_ZNACHENIYA', 'Укажите значение результата');
  END IF;

  v_flag := 'normal';
  v_status := 'verified';
  IF p_value IS NOT NULL THEN
    IF (v_clow IS NOT NULL AND p_value < v_clow) OR (v_chigh IS NOT NULL AND p_value > v_chigh) THEN
      v_flag := 'critical';
      v_status := 'held';
    ELSIF (v_low IS NOT NULL AND p_value < v_low) OR (v_high IS NOT NULL AND p_value > v_high) THEN
      v_flag := 'abnormal';
    END IF;
  END IF;

  INSERT INTO study_results (
    order_id, patient_id, study_id, value_num, value_text, unit, ref_low, ref_high,
    flag, status, specialist_staff_id
  ) VALUES (
    p_order, v_patient, v_study, p_value, NULLIF(trim(coalesce(p_text, '')), ''), v_unit, v_low, v_high,
    v_flag, v_status, v_staff
  ) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION vypustit_rezultat(p_actor integer, p_id integer, p_comment text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  v_flag text;
  v_patient integer;
  v_staff integer;
BEGIN
  IF NOT proverit_pravo(p_actor, 'results.release') THEN
    PERFORM oshibka('NET_PRAV', 'Результат пациенту открывает врач');
  END IF;
  SELECT flag, patient_id INTO v_flag, v_patient FROM study_results WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN
    PERFORM oshibka('NET_REZULTATA', 'Результат не найден');
  END IF;
  IF NOT vidit_meddannye(p_actor, v_patient) THEN
    PERFORM oshibka('NET_PRAV', 'Врач выпускает результаты только своих пациентов');
  END IF;
  SELECT id INTO v_staff FROM staff WHERE user_id = p_actor;
  IF v_flag = 'critical' AND coalesce(length(trim(p_comment)), 0) = 0 THEN
    PERFORM oshibka('KRITICHESKIY', 'Критический результат выдаётся только с комментарием врача');
  END IF;
  UPDATE study_results
  SET status = 'released',
      doctor_comment = NULLIF(trim(coalesce(p_comment, '')), ''),
      specialist_staff_id = COALESCE(specialist_staff_id, v_staff)
  WHERE id = p_id;

  INSERT INTO documents (patient_id, doc_type, title, author_user_id, version, status, body)
  SELECT r.patient_id, 'lab', 'Результат исследования: ' || st.name, p_actor, 1, 'active',
         'Пациент: ' || pt.full_name || E'\n' ||
         'Исследование: ' || st.name || E'\n' ||
         'Значение: ' || coalesce(r.value_num::text, r.value_text, '—') || ' ' || coalesce(r.unit, '') || E'\n' ||
         'Референс: ' || coalesce(r.ref_low::text, '—') || ' — ' || coalesce(r.ref_high::text, '—') || E'\n' ||
         'Оценка: ' || r.flag || E'\n' ||
         'Комментарий врача: ' || coalesce(NULLIF(trim(coalesce(p_comment, '')), ''), '—')
  FROM study_results r
  JOIN studies st ON st.id = r.study_id
  JOIN patients pt ON pt.id = r.patient_id
  WHERE r.id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION oplatit_schet(
  p_actor integer, p_invoice integer, p_amount numeric, p_method text
) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  v_patient integer;
  v_status text;
  v_dolg numeric;
  v_role text;
  v_id integer;
  v_fio text;
BEGIN
  IF NOT proverit_pravo(p_actor, 'invoices.pay') THEN
    PERFORM oshibka('NET_PRAV', 'Оплата недоступна этой роли');
  END IF;
  SELECT patient_id, status INTO v_patient, v_status FROM invoices WHERE id = p_invoice FOR UPDATE;
  IF NOT FOUND THEN
    PERFORM oshibka('NET_SCHETA', 'Счёт не найден');
  END IF;
  v_role := rol_polzovatelya(p_actor);
  IF v_role = 'patient' AND NOT EXISTS (SELECT 1 FROM patients WHERE id = v_patient AND user_id = p_actor) THEN
    PERFORM oshibka('NET_PRAV', 'Пациент оплачивает только свои счета');
  END IF;
  IF v_role NOT IN ('patient', 'registrar') THEN
    PERFORM oshibka('NET_PRAV', 'Оплату выполняет пациент или регистратор');
  END IF;
  IF v_status = 'cancelled' THEN
    PERFORM oshibka('SCHET', 'Отменённый счёт нельзя оплатить');
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    PERFORM oshibka('SUMMA', 'Сумма оплаты должна быть больше нуля');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM lookups WHERE kind = 'pay_method' AND code = p_method) THEN
    PERFORM oshibka('SPOSOB', 'Неизвестный способ оплаты');
  END IF;
  v_dolg := dolg_scheta(p_invoice);
  IF p_amount > v_dolg THEN
    PERFORM oshibka('SUMMA', 'Сумма больше задолженности по счёту');
  END IF;
  INSERT INTO payments (invoice_id, amount, method, kind, created_by)
  VALUES (p_invoice, p_amount, p_method, 'payment', p_actor)
  RETURNING id INTO v_id;
  PERFORM obnovit_status_scheta(p_invoice);

  SELECT full_name INTO v_fio FROM patients WHERE id = v_patient;
  INSERT INTO documents (patient_id, doc_type, title, author_user_id, version, status, body)
  VALUES (
    v_patient, 'receipt', 'Чек об оплате', p_actor, 1, 'active',
    'Пациент: ' || v_fio || E'\n' ||
    'Счёт №' || p_invoice || E'\n' ||
    'Сумма: ' || to_char(p_amount, 'FM999999990.00') || E'\n' ||
    'Способ: ' || p_method || E'\n' ||
    'Дата: ' || to_char(now(), 'DD.MM.YYYY HH24:MI')
  );
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION import_pacientov(p_actor integer, p_rows jsonb) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  v_row jsonb;
  v_i integer := 0;
  v_name text;
  v_birth date;
  v_sex text;
  v_phone text;
  v_address text;
  v_count integer := 0;
BEGIN
  IF NOT proverit_pravo(p_actor, 'import.run') THEN
    PERFORM oshibka('NET_PRAV', 'Импорт доступен регистратору и администратору');
  END IF;
  IF jsonb_typeof(p_rows) <> 'array' THEN
    PERFORM oshibka('FORMAT', 'Ожидался список строк импорта');
  END IF;
  FOR v_row IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    v_i := v_i + 1;
    v_name := trim(coalesce(v_row->>'full_name', ''));
    v_sex := lower(trim(coalesce(v_row->>'sex', '')));
    v_phone := NULLIF(trim(coalesce(v_row->>'phone', '')), '');
    v_address := NULLIF(trim(coalesce(v_row->>'address', '')), '');
    BEGIN
      v_birth := (v_row->>'birth_date')::date;
    EXCEPTION WHEN others THEN
      PERFORM oshibka('IMPORT', 'Строка ' || v_i || ': дата рождения не разбирается');
    END;
    IF char_length(v_name) < 3 THEN
      PERFORM oshibka('IMPORT', 'Строка ' || v_i || ', поле ФИО: нужно не короче 3 символов');
    END IF;
    IF v_sex IN ('м', 'муж', 'm', 'male') THEN
      v_sex := 'm';
    ELSIF v_sex IN ('ж', 'жен', 'f', 'female') THEN
      v_sex := 'f';
    ELSE
      PERFORM oshibka('IMPORT', 'Строка ' || v_i || ', поле пол: ожидается м или ж');
    END IF;
    IF v_birth IS NULL OR v_birth > CURRENT_DATE OR v_birth < DATE '1900-01-01' THEN
      PERFORM oshibka('IMPORT', 'Строка ' || v_i || ', поле дата рождения: недопустимая дата');
    END IF;
    INSERT INTO patients (full_name, birth_date, sex, phone, address, consent)
    VALUES (v_name, v_birth, v_sex, v_phone, v_address, true);
    INSERT INTO medical_cards (patient_id) VALUES (currval(pg_get_serial_sequence('patients', 'id')));
    v_count := v_count + 1;
  END LOOP;
  IF v_count = 0 THEN
    PERFORM oshibka('IMPORT', 'Файл не содержит строк для импорта');
  END IF;
  RETURN v_count;
END;
$$;
