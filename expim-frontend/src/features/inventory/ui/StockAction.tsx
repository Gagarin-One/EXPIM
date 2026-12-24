import { Picker } from "@/entities/product/Picker";
import { DocumentForm } from "@/features/documents";
import { kinds, labels } from "@/features/inventory/model/actions";
import type { StockActionProps } from "@/features/inventory/model/useStockAction";
import { useStockAction } from "@/features/inventory/model/useStockAction";
import { Modal } from "@/shared/ui/Modal";

export function StockAction(props: StockActionProps) {
  const { action, sites, demo, close, saved } = props;
  const { busy, error, row, max, targets, at, submit } = useStockAction(props);
  if (action.kind === "sell")
    return (
      <DocumentForm
        sale
        demo={demo}
        sites={sites}
        hold={action.row}
        close={close}
        save={() => saved("Продажа из резерва проведена")}
      />
    );
  return (
    <Modal protect title={labels[action.kind]} busy={busy} close={close}>
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="entryFields">
          {row ? (
            <>
              <p>
                {row.product_name} · {row.sku}
                <br />
                <small>
                  Склад {row.warehouse_code} · доступно для операции {max} шт.
                </small>
              </p>
              {action.kind === "move" && (
                <>
                  <Picker
                    name="destination"
                    label="Склад назначения"
                    required
                    all="Выберите склад"
                    options={targets.map((w) => ({
                      code: w.code,
                      title: "",
                      value: w.public_id,
                    }))}
                  />
                  {!targets.length && (
                    <small>Сначала добавьте ещё один склад.</small>
                  )}
                </>
              )}
              <label>
                Количество, шт.
                <input
                  name="quantity"
                  type="number"
                  min={1}
                  max={max}
                  required
                  defaultValue={1}
                />
              </label>
              <label>
                Дата и время · МСК
                <input
                  type="datetime-local"
                  name="at"
                  defaultValue={at}
                  required
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Код склада
                <input
                  name="code"
                  maxLength={80}
                  required
                  placeholder="Например, МСК-02"
                />
              </label>
              <label>
                Тип склада
                <select name="kind">
                  {Object.entries(kinds).map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <button
            className="primary"
            disabled={busy || (action.kind === "move" && !targets.length)}
          >
            {row ? "Провести" : "Создать склад"}
          </button>
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
    </Modal>
  );
}
