from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("finance", "0003_alter_account_parent")]
    operations = [
        migrations.RunSQL(
            """
    CREATE FUNCTION expim_open_period() RETURNS trigger LANGUAGE plpgsql AS $$
    DECLARE effective date;
    BEGIN
      PERFORM pg_advisory_xact_lock_shared(174502);
      IF TG_TABLE_NAME='finance_entry' THEN
        effective:=NEW.date;
      ELSE
        effective:=(NEW.effective_at AT TIME ZONE 'Europe/Moscow')::date;
      END IF;
      IF EXISTS(SELECT FROM finance_periodclose WHERE through>=effective)
      THEN RAISE EXCEPTION 'Closed period' USING ERRCODE='23514'; END IF;
      RETURN NEW;
    END $$;
    CREATE TRIGGER check_open_period BEFORE INSERT ON finance_entry FOR EACH ROW EXECUTE FUNCTION expim_open_period();
    CREATE TRIGGER check_open_document BEFORE INSERT ON inventory_document FOR EACH ROW EXECUTE FUNCTION expim_open_period();
    """,
            "DROP FUNCTION expim_open_period() CASCADE;",
        )
    ]
