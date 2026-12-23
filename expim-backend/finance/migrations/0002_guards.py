from django.db import migrations


def seed(apps, schema_editor):
    account = apps.get_model("finance", "Account")
    for code, title, category, parent in [
        ("1000", "Активы", "asset", None),
        ("1100", "Денежные средства", "asset", "1000"),
        ("1200", "Запасы", "asset", "1000"),
        ("1210", "В пути", "asset", "1000"),
        ("1300", "Расчёты с площадками", "asset", "1000"),
        ("2000", "Обязательства", "liability", None),
        ("2100", "Поставщики", "liability", "2000"),
        ("2200", "Прочие обязательства", "liability", "2000"),
        ("3000", "Капитал", "equity", None),
        ("3100", "Накопленный результат", "equity", "3000"),
        ("4000", "Доходы", "revenue", None),
        ("4100", "Выручка", "revenue", "4000"),
        ("4200", "Возвраты", "revenue", "4000"),
        ("5000", "Расходы", "expense", None),
        ("5100", "Себестоимость", "cogs", "5000"),
        ("5200", "Комиссия", "expense", "5000"),
        ("5300", "Логистика", "expense", "5000"),
        ("5400", "Реклама", "expense", "5000"),
        ("5500", "Хранение", "expense", "5000"),
        ("5600", "Штрафы", "expense", "5000"),
        ("5900", "Прочие расходы", "expense", "5000"),
    ]:
        account.objects.create(
            code=code,
            title=title,
            category=category,
            group=parent is None,
            parent=account.objects.get(code=parent) if parent else None,
        )


TABLES = [
    "inventory_document",
    "inventory_line",
    "inventory_movement",
    "finance_entry",
    "finance_posting",
    "finance_periodclose",
    "finance_adjustment",
    "inventory_allocation",
    "inventory_lot",
    "inventory_revision",
]
GUARDS = """
ALTER TABLE finance_entry ADD COLUMN creation_tx xid8 NOT NULL DEFAULT pg_current_xact_id();
CREATE FUNCTION expim_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Immutable ledger %', TG_TABLE_NAME USING ERRCODE='23514'; END $$;
CREATE FUNCTION expim_balance() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target bigint; n bigint; net numeric;
BEGIN
 IF TG_TABLE_NAME='finance_entry' THEN target := NEW.id; ELSE target := NEW.entry_id; END IF;
 SELECT count(*),sum(CASE WHEN debit THEN amount ELSE -amount END)
 INTO n,net FROM finance_posting WHERE entry_id=target;
 IF n<2 OR net<>0 THEN RAISE EXCEPTION 'Unbalanced entry %',target USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER entry_balance AFTER INSERT ON finance_entry DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION expim_balance();
CREATE CONSTRAINT TRIGGER posting_balance AFTER INSERT ON finance_posting DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION expim_balance();
CREATE FUNCTION expim_check_posting() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT FROM finance_entry WHERE id=NEW.entry_id AND creation_tx=pg_current_xact_id())
 THEN RAISE EXCEPTION 'Entry already posted' USING ERRCODE='23514'; END IF;
 IF NOT EXISTS(SELECT FROM finance_account WHERE id=NEW.account_id AND NOT "group" AND active FOR SHARE)
 THEN RAISE EXCEPTION 'Inactive account or group' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER check_posting BEFORE INSERT ON finance_posting FOR EACH ROW EXECUTE FUNCTION expim_check_posting();
CREATE FUNCTION expim_check_account() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' AND (OLD.code,OLD.parent_id,OLD.category,OLD."group") IS DISTINCT FROM (NEW.code,NEW.parent_id,NEW.category,NEW."group")
 THEN RAISE EXCEPTION 'Archive instead of reclassifying' USING ERRCODE='23514'; END IF;
 IF NEW.parent_id IS NOT NULL AND NOT EXISTS(SELECT FROM finance_account WHERE id=NEW.parent_id AND "group" AND active AND (category=NEW.category OR (category='expense' AND NEW.category='cogs')))
 THEN RAISE EXCEPTION 'Invalid account parent' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER account_check BEFORE INSERT OR UPDATE ON finance_account FOR EACH ROW EXECUTE FUNCTION expim_check_account();
""" + "".join(
    f"CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON {table} FOR EACH ROW EXECUTE FUNCTION expim_immutable();"
    for table in TABLES
)
REVERSE = "ALTER TABLE finance_entry DROP COLUMN creation_tx;" + "".join(
    f"DROP FUNCTION expim_{name}() CASCADE;"
    for name in ["immutable", "balance", "check_posting", "check_account"]
)


class Migration(migrations.Migration):
    dependencies = [("finance", "0001_initial")]
    operations = [migrations.RunPython(seed), migrations.RunSQL(GUARDS, REVERSE)]
