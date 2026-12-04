CREATE OR REPLACE FUNCTION audit_izmenenie() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  v_old jsonb;
  v_new jsonb;
  v_user text;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    v_old := to_jsonb(OLD) - 'password_hash' - 'passport_enc';
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    v_new := to_jsonb(NEW) - 'password_hash' - 'passport_enc';
  END IF;
  v_user := current_setting('app.user_id', true);
  INSERT INTO audit_log (
    user_id, action, object_type, object_id, old_value, new_value, ip, user_agent, correlation_id
  ) VALUES (
    CASE WHEN v_user IS NULL OR v_user = '' THEN NULL ELSE v_user::integer END,
    TG_OP,
    TG_TABLE_NAME,
    COALESCE(v_new->>'id', v_old->>'id'),
    v_old,
    v_new,
    NULLIF(current_setting('app.ip', true), ''),
    NULLIF(current_setting('app.ua', true), ''),
    NULLIF(current_setting('app.correlation', true), '')
  );
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION zapret_perepisi_podpisi() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.signed THEN
    RAISE EXCEPTION 'Подписанная медицинская запись не перезаписывается. Оформляется новая версия'
      USING DETAIL = 'VERSIYA', ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION komnata_v_otdelenii() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.room_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM rooms r WHERE r.id = NEW.room_id AND r.department_id = NEW.department_id
  ) THEN
    RAISE EXCEPTION 'Кабинет не принадлежит отделению сотрудника'
      USING DETAIL = 'KABINET', ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION oborudovanie_v_otdelenii() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.room_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM rooms r WHERE r.id = NEW.room_id AND r.department_id = NEW.department_id
  ) THEN
    RAISE EXCEPTION 'Оборудование привязано к кабинету другого отделения'
      USING DETAIL = 'KABINET', ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'patients', 'appointments', 'medical_records', 'orders', 'study_results',
    'procedure_acts', 'invoices', 'invoice_items', 'payments', 'documents',
    'schedule_slots', 'lookups', 'services', 'role_permissions', 'staff', 'equipment'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS audit_%1$s ON %1$s', t);
    EXECUTE format(
      'CREATE TRIGGER audit_%1$s AFTER INSERT OR UPDATE OR DELETE ON %1$s FOR EACH ROW EXECUTE FUNCTION audit_izmenenie()',
      t
    );
  END LOOP;
END;
$$;

DROP TRIGGER IF EXISTS podpis_nelzya ON medical_records;
CREATE TRIGGER podpis_nelzya
  BEFORE UPDATE ON medical_records
  FOR EACH ROW EXECUTE FUNCTION zapret_perepisi_podpisi();

DROP TRIGGER IF EXISTS personal_komnata ON staff;
CREATE TRIGGER personal_komnata
  BEFORE INSERT OR UPDATE ON staff
  FOR EACH ROW EXECUTE FUNCTION komnata_v_otdelenii();

DROP TRIGGER IF EXISTS oborudovanie_komnata ON equipment;
CREATE TRIGGER oborudovanie_komnata
  BEFORE INSERT OR UPDATE ON equipment
  FOR EACH ROW EXECUTE FUNCTION oborudovanie_v_otdelenii();
