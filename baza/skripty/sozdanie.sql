-- Схема информационной системы клиники. Кодировка UTF-8.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE roles (
  id smallserial PRIMARY KEY,
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z]+$'),
  name text NOT NULL UNIQUE
);

CREATE TABLE permissions (
  id smallserial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL
);

CREATE TABLE role_permissions (
  role_id smallint NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
  permission_id smallint NOT NULL REFERENCES permissions (id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE users (
  id serial PRIMARY KEY,
  login text NOT NULL UNIQUE CHECK (char_length(login) BETWEEN 3 AND 40 AND login ~ '^[a-z0-9._-]+$'),
  password_hash text NOT NULL,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 3),
  phone text,
  email text CHECK (email IS NULL OR email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked')),
  block_reason text,
  role_id smallint NOT NULL REFERENCES roles (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_login timestamptz
);

CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE user_settings (
  user_id integer PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  theme text NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  date_format text NOT NULL DEFAULT 'dd.MM.yyyy' CHECK (date_format IN ('dd.MM.yyyy', 'yyyy-MM-dd')),
  number_format text NOT NULL DEFAULT 'ru' CHECK (number_format IN ('ru', 'en')),
  page_size integer NOT NULL DEFAULT 10 CHECK (page_size IN (10, 20, 50)),
  saved_filters jsonb NOT NULL DEFAULT '[]'::jsonb,
  language text NOT NULL DEFAULT 'ru' CHECK (language IN ('ru', 'en'))
);

CREATE TABLE lookups (
  id serial PRIMARY KEY,
  kind text NOT NULL CHECK (kind ~ '^[a-z_]+$'),
  code text NOT NULL CHECK (char_length(code) BETWEEN 1 AND 40),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  UNIQUE (kind, code)
);

CREATE TABLE departments (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE CHECK (char_length(trim(name)) > 1),
  profile text NOT NULL
);

CREATE TABLE rooms (
  id serial PRIMARY KEY,
  department_id integer NOT NULL REFERENCES departments (id),
  number text NOT NULL CHECK (char_length(trim(number)) > 0),
  room_type text NOT NULL,
  equipment_note text,
  UNIQUE (department_id, number)
);

CREATE TABLE staff (
  id serial PRIMARY KEY,
  user_id integer UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 3),
  position text NOT NULL,
  specialty_id integer NOT NULL REFERENCES lookups (id),
  category text,
  department_id integer NOT NULL REFERENCES departments (id),
  room_id integer REFERENCES rooms (id),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  staff_kind text NOT NULL CHECK (staff_kind IN ('doctor', 'nurse'))
);

CREATE TABLE patients (
  id serial PRIMARY KEY,
  user_id integer UNIQUE REFERENCES users (id) ON DELETE SET NULL,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 3),
  birth_date date NOT NULL CHECK (birth_date <= CURRENT_DATE AND birth_date > DATE '1900-01-01'),
  sex text NOT NULL CHECK (sex IN ('m', 'f')),
  passport_enc bytea,
  passport_last4 text CHECK (passport_last4 IS NULL OR passport_last4 ~ '^[0-9]{4}$'),
  phone text,
  email text CHECK (email IS NULL OR email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  address text,
  policy_number text,
  consent boolean NOT NULL CHECK (consent),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE services (
  id serial PRIMARY KEY,
  name text NOT NULL,
  service_type text NOT NULL CHECK (service_type IN ('consult', 'lab', 'diag', 'procedure', 'treatment')),
  price numeric(12, 2) NOT NULL CHECK (price >= 0),
  duration_min integer NOT NULL CHECK (duration_min BETWEEN 5 AND 480),
  department_id integer REFERENCES departments (id),
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE studies (
  id serial PRIMARY KEY,
  name text NOT NULL UNIQUE,
  study_type text NOT NULL,
  method text,
  unit text,
  ref_low numeric,
  ref_high numeric,
  critical_low numeric,
  critical_high numeric,
  price numeric(12, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  prep text,
  CHECK (ref_low IS NULL OR ref_high IS NULL OR ref_low <= ref_high)
);

CREATE TABLE diagnoses (
  id serial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL
);

CREATE TABLE schedule_slots (
  id serial PRIMARY KEY,
  staff_id integer NOT NULL REFERENCES staff (id),
  room_id integer REFERENCES rooms (id),
  slot_date date NOT NULL,
  starts_at time NOT NULL,
  duration_min integer NOT NULL CHECK (duration_min BETWEEN 5 AND 240),
  status text NOT NULL DEFAULT 'free' CHECK (status IN ('free', 'booked', 'blocked')),
  UNIQUE (staff_id, slot_date, starts_at)
);

CREATE TABLE contracts (
  id serial PRIMARY KEY,
  patient_id integer REFERENCES patients (id),
  org_name text,
  insurer text,
  terms text,
  tariff text,
  valid_from date NOT NULL,
  valid_to date NOT NULL,
  CHECK (valid_to >= valid_from),
  CHECK (patient_id IS NOT NULL OR org_name IS NOT NULL)
);

CREATE TABLE appointments (
  id serial PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients (id),
  staff_id integer NOT NULL REFERENCES staff (id),
  service_id integer NOT NULL REFERENCES services (id),
  slot_id integer REFERENCES schedule_slots (id),
  source text NOT NULL CHECK (source IN ('desk', 'phone', 'site', 'doctor', 'company')),
  status text NOT NULL CHECK (status IN (
    'planned', 'confirmed', 'arrived', 'in_progress', 'completed', 'cancelled', 'noshow', 'rescheduled'
  )),
  comment text,
  cancel_reason text,
  created_by integer REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'cancelled' OR cancel_reason IS NOT NULL)
);

CREATE UNIQUE INDEX appointments_slot_active
  ON appointments (slot_id)
  WHERE slot_id IS NOT NULL
    AND status NOT IN ('cancelled', 'noshow', 'rescheduled');

CREATE TABLE medical_cards (
  id serial PRIMARY KEY,
  patient_id integer NOT NULL UNIQUE REFERENCES patients (id),
  anamnesis text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE medical_records (
  id serial PRIMARY KEY,
  card_id integer NOT NULL REFERENCES medical_cards (id),
  appointment_id integer NOT NULL REFERENCES appointments (id),
  author_staff_id integer NOT NULL REFERENCES staff (id),
  version integer NOT NULL CHECK (version >= 1),
  complaints text NOT NULL CHECK (char_length(trim(complaints)) > 0),
  exam text,
  conclusion text NOT NULL CHECK (char_length(trim(conclusion)) > 0),
  recommendations text,
  signed boolean NOT NULL DEFAULT true,
  change_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (appointment_id, version)
);

CREATE TABLE record_diagnoses (
  record_id integer NOT NULL REFERENCES medical_records (id) ON DELETE CASCADE,
  diagnosis_id integer NOT NULL REFERENCES diagnoses (id),
  PRIMARY KEY (record_id, diagnosis_id)
);

CREATE TABLE orders (
  id serial PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients (id),
  doctor_staff_id integer NOT NULL REFERENCES staff (id),
  appointment_id integer REFERENCES appointments (id),
  service_id integer REFERENCES services (id),
  study_id integer REFERENCES studies (id),
  order_kind text NOT NULL CHECK (order_kind IN ('lab', 'diag', 'procedure', 'treatment', 'consult', 'repeat')),
  title text NOT NULL CHECK (char_length(trim(title)) > 0),
  dosage text,
  period_text text,
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'in_progress', 'done', 'cancelled', 'impossible')),
  fail_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status NOT IN ('impossible', 'cancelled') OR fail_reason IS NOT NULL)
);

CREATE TABLE study_results (
  id serial PRIMARY KEY,
  order_id integer REFERENCES orders (id),
  patient_id integer NOT NULL REFERENCES patients (id),
  study_id integer NOT NULL REFERENCES studies (id),
  value_num numeric,
  value_text text,
  unit text,
  ref_low numeric,
  ref_high numeric,
  flag text NOT NULL DEFAULT 'normal' CHECK (flag IN ('normal', 'abnormal', 'critical')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'held', 'verified', 'released')),
  specialist_staff_id integer REFERENCES staff (id),
  doctor_comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (value_num IS NOT NULL OR value_text IS NOT NULL),
  CHECK (status <> 'released' OR flag <> 'critical' OR doctor_comment IS NOT NULL)
);

CREATE TABLE procedure_acts (
  id serial PRIMARY KEY,
  order_id integer NOT NULL REFERENCES orders (id),
  patient_id integer NOT NULL REFERENCES patients (id),
  performer_staff_id integer NOT NULL REFERENCES staff (id),
  doctor_staff_id integer NOT NULL REFERENCES staff (id),
  performed_at timestamptz NOT NULL DEFAULT now(),
  indicators text,
  result text,
  comment text,
  status text NOT NULL CHECK (status IN ('done', 'impossible'))
);

CREATE TABLE invoices (
  id serial PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients (id),
  appointment_id integer REFERENCES appointments (id),
  contract_id integer REFERENCES contracts (id),
  discount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  status text NOT NULL DEFAULT 'issued' CHECK (status IN ('draft', 'issued', 'paid', 'partial', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE invoice_items (
  id serial PRIMARY KEY,
  invoice_id integer NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
  service_id integer REFERENCES services (id),
  title text NOT NULL,
  qty integer NOT NULL CHECK (qty > 0),
  price numeric(12, 2) NOT NULL CHECK (price >= 0)
);

CREATE TABLE payments (
  id serial PRIMARY KEY,
  invoice_id integer NOT NULL REFERENCES invoices (id),
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  method text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('payment', 'refund')),
  reason text,
  created_by integer REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind <> 'refund' OR char_length(trim(reason)) > 0)
);

CREATE TABLE documents (
  id serial PRIMARY KEY,
  patient_id integer NOT NULL REFERENCES patients (id),
  doc_type text NOT NULL CHECK (doc_type IN ('conclusion', 'lab', 'extract', 'certificate', 'invoice', 'receipt')),
  title text NOT NULL,
  author_user_id integer REFERENCES users (id),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'void')),
  body text NOT NULL,
  parent_id integer REFERENCES documents (id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE equipment (
  id serial PRIMARY KEY,
  name text NOT NULL,
  inventory_no text NOT NULL UNIQUE,
  department_id integer NOT NULL REFERENCES departments (id),
  room_id integer REFERENCES rooms (id),
  state text NOT NULL CHECK (state IN ('ok', 'service', 'broken')),
  last_service date
);

CREATE TABLE audit_log (
  id bigserial PRIMARY KEY,
  user_id integer,
  happened_at timestamptz NOT NULL DEFAULT now(),
  action text NOT NULL,
  outcome text NOT NULL DEFAULT 'allowed' CHECK (outcome IN ('allowed', 'denied')),
  object_type text NOT NULL,
  object_id text,
  old_value jsonb,
  new_value jsonb,
  ip text,
  user_agent text,
  correlation_id text
);

CREATE INDEX appointments_patient_idx ON appointments (patient_id, status);
CREATE INDEX appointments_staff_idx ON appointments (staff_id, status);
CREATE INDEX slots_date_idx ON schedule_slots (slot_date, status);
CREATE INDEX patients_name_idx ON patients (lower(full_name));
CREATE INDEX audit_object_idx ON audit_log (object_type, object_id);
CREATE INDEX audit_time_idx ON audit_log (happened_at DESC);
CREATE INDEX orders_patient_idx ON orders (patient_id, status);

COMMENT ON TABLE patients IS 'Пациенты. Паспорт хранится только в зашифрованном виде.';
COMMENT ON TABLE medical_records IS 'Версии подписанных медицинских записей. Подписанная строка не обновляется.';
COMMENT ON TABLE role_permissions IS 'Связь многие ко многим: роль и право.';
COMMENT ON TABLE user_settings IS 'Связь один к одному: настройки пользователя.';
COMMENT ON TABLE medical_cards IS 'Связь один к одному: медицинская карта пациента.';
COMMENT ON COLUMN appointments.slot_id IS 'Слот занят одной действующей записью. Отменённая и неявка слот освобождают.';
