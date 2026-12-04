CREATE OR REPLACE VIEW v_schet AS
SELECT
  i.id,
  i.patient_id,
  i.appointment_id,
  i.status,
  i.discount,
  i.created_at,
  COALESCE((SELECT sum(price * qty) FROM invoice_items it WHERE it.invoice_id = i.id), 0) AS nachisleno,
  COALESCE((
    SELECT sum(CASE WHEN p.kind = 'payment' THEN p.amount ELSE -p.amount END)
    FROM payments p WHERE p.invoice_id = i.id
  ), 0) AS oplacheno
FROM invoices i;

CREATE OR REPLACE VIEW v_zagruzka AS
SELECT
  s.id AS staff_id,
  s.full_name,
  d.name AS otdelenie,
  (SELECT count(*) FROM appointments a
    WHERE a.staff_id = s.id AND a.status NOT IN ('cancelled', 'rescheduled')) AS priemy,
  (SELECT count(*) FROM schedule_slots sl
    WHERE sl.staff_id = s.id AND sl.status = 'free' AND sl.slot_date >= CURRENT_DATE) AS svobodno,
  (SELECT count(*) FROM appointments a WHERE a.staff_id = s.id AND a.status = 'cancelled') AS otmeny,
  (SELECT count(*) FROM appointments a WHERE a.staff_id = s.id AND a.status = 'noshow') AS neyavki
FROM staff s
JOIN departments d ON d.id = s.department_id
WHERE s.staff_kind = 'doctor';

CREATE OR REPLACE VIEW v_dohody_dni AS
SELECT
  date(p.created_at) AS den,
  sum(CASE WHEN p.kind = 'payment' THEN p.amount ELSE -p.amount END) AS summa
FROM payments p
GROUP BY date(p.created_at);

CREATE OR REPLACE VIEW v_dohody_otdeleniya AS
SELECT
  d.name AS otdelenie,
  COALESCE(sum(ii.price * ii.qty), 0) AS nachisleno
FROM departments d
LEFT JOIN services s ON s.department_id = d.id
LEFT JOIN invoice_items ii ON ii.service_id = s.id
LEFT JOIN invoices i ON i.id = ii.invoice_id AND i.status <> 'cancelled'
GROUP BY d.name;

CREATE OR REPLACE VIEW v_ochered AS
SELECT status, count(*) AS kolichestvo
FROM appointments
WHERE status NOT IN ('cancelled', 'rescheduled')
GROUP BY status;

CREATE OR REPLACE VIEW v_kachestvo AS
SELECT
  (SELECT count(*) FROM appointments WHERE status = 'cancelled') AS otmeny,
  (SELECT count(*) FROM appointments WHERE status = 'noshow') AS neyavki,
  (SELECT count(*) FROM medical_records WHERE version > 1) AS ispravleniya,
  (SELECT count(*) FROM appointments a
    WHERE a.status = 'completed'
      AND EXISTS (
        SELECT 1 FROM appointments b
        WHERE b.patient_id = a.patient_id AND b.id <> a.id AND b.created_at > a.created_at
          AND b.status NOT IN ('cancelled', 'rescheduled')
      )
  ) AS povtornye;

CREATE OR REPLACE VIEW v_sloty AS
SELECT
  sl.id,
  sl.slot_date,
  sl.starts_at,
  sl.duration_min,
  sl.status,
  s.id AS staff_id,
  s.full_name AS vrach,
  s.status AS staff_status,
  l.name AS specialnost,
  d.id AS department_id,
  d.name AS otdelenie,
  r.number AS kabinet
FROM schedule_slots sl
JOIN staff s ON s.id = sl.staff_id
JOIN lookups l ON l.id = s.specialty_id
JOIN departments d ON d.id = s.department_id
LEFT JOIN rooms r ON r.id = sl.room_id;
