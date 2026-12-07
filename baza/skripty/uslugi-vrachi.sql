-- Услуги по профилю каждого врача. Повторный запуск ничего не дублирует.
INSERT INTO services (name, service_type, price, duration_min, department_id, active)
SELECT v.name, v.service_type, v.price, v.duration_min, d.id, true
FROM (VALUES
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

INSERT INTO services (name, service_type, price, duration_min, department_id, active)
SELECT 'Консультация: ' || d.name, 'consult', 3500, 30, d.id, true
FROM departments d
WHERE EXISTS (
  SELECT 1 FROM staff s WHERE s.department_id = d.id AND s.staff_kind = 'doctor' AND s.status = 'active'
)
AND NOT EXISTS (
  SELECT 1 FROM services sv
  WHERE sv.department_id = d.id AND sv.active AND sv.service_type = 'consult'
);

SELECT setval('services_id_seq', (SELECT max(id) FROM services));
