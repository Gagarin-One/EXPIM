import { Picker } from "@/entities/product/Picker";
import { charges } from "@/features/documents/model/fields";
import type { DocumentFormProps } from "@/features/documents/model/useDocumentForm";
import { useDocumentForm } from "@/features/documents/model/useDocumentForm";
import { VariantPicker } from "@/features/documents/ui/VariantPicker";
import { Modal } from "@/shared/ui/Modal";
import { Skeleton } from "@/shared/ui/Skeleton";

export function DocumentForm(props: DocumentFormProps) {
  const { hold, sale, close } = props;
  const {
    variant,
    pick,
    listing,
    choose,
    options,
    fill,
    busy,
    error,
    fail,
    at,
    cabinet,
    allowed,
    submit,
  } = useDocumentForm(props);
  return (
    <Modal
      protect
      title={sale ? "Новая продажа" : "Новое поступление"}
      close={close}
      busy={busy}
    >
      {!variant ? (
        <VariantPicker pick={pick} />
      ) : (
        <>
          <div className="row">
            <b>
              {variant.product_name} · {variant.sku}
            </b>
            {hold ? (
              <small>В резерве {hold.remaining} шт.</small>
            ) : (
              <button
                disabled={busy}
                onClick={() => {
                  pick(null);
                  choose("");
                  fill(null);
                  fail("");
                }}
              >
                Изменить
              </button>
            )}
          </div>
          {options && (
            <form onSubmit={submit}>
              <fieldset disabled={busy} className="entryFields">
                <label>
                  Дата и время · МСК
                  <input
                    type="datetime-local"
                    required
                    name="at"
                    defaultValue={at}
                  />
                </label>
                {sale ? (
                  <Picker
                    required
                    name="listing"
                    label="Карточка маркетплейса"
                    all={
                      options.listings.length
                        ? "Выберите карточку"
                        : "Нет карточек"
                    }
                    value={listing ? [listing] : []}
                    onChange={(v) => choose(v[0])}
                    options={options.listings.map((l) => ({
                      code: l.external_id,
                      title: [
                        cabinet(l.cabinet)?.market,
                        cabinet(l.cabinet)?.code,
                      ].join(" · "),
                      value: l.public_id,
                    }))}
                  />
                ) : (
                  <Picker
                    label="Поставщик"
                    all="Не указан"
                    name="supplier"
                    options={options.suppliers.map((s) => ({
                      code: s.name,
                      title: "",
                      value: s.public_id,
                    }))}
                  />
                )}
                <Picker
                  key={listing}
                  name="warehouse"
                  label="Склад"
                  required
                  disabled={sale && !listing}
                  initial={allowed.length === 1 ? [allowed[0].public_id] : []}
                  all={
                    sale && !listing
                      ? "Сначала выберите карточку"
                      : allowed.length
                        ? "Выберите склад"
                        : "Нет доступных складов"
                  }
                  options={allowed.map((w) => ({
                    code: w.code,
                    title: "",
                    value: w.public_id,
                  }))}
                />
                <div className="dates">
                  <label>
                    Количество, шт.
                    <input
                      name="quantity"
                      type="number"
                      step="1"
                      required
                      min="1"
                      max={hold?.remaining ?? 1000000000}
                      defaultValue="1"
                    />
                  </label>
                  <label>
                    Цена за единицу, ₽
                    <input
                      name="price"
                      required
                      inputMode="decimal"
                      placeholder="0,00"
                      pattern={
                        sale
                          ? "[0-9]{1,17}([.,][0-9]{1,2})?"
                          : "[0-9]{1,13}([.,][0-9]{1,6})?"
                      }
                    />
                  </label>
                </div>
                {sale && (
                  <fieldset>
                    <legend>Расходы на всю продажу, ₽</legend>
                    <div className="charges">
                      {charges.map(([code, label]) => (
                        <label key={code}>
                          {label}
                          <input
                            name={code}
                            placeholder="0,00"
                            inputMode="decimal"
                            pattern="[0-9]{1,17}([.,][0-9]{1,2})?"
                          />
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                <button className="primary" disabled={!allowed.length || busy}>
                  {busy
                    ? "Сохранение…"
                    : sale
                      ? "Провести продажу"
                      : "Провести поступление"}
                </button>
              </fieldset>
            </form>
          )}
          {!options && !error && <Skeleton shape="form" />}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </Modal>
  );
}
