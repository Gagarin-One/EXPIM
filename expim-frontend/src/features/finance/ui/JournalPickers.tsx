import { Picker } from "@/entities/product/Picker";
import type { JournalPickersProps } from "@/features/finance/model/useJournalPickers";
import { useJournalPickers } from "@/features/finance/model/useJournalPickers";

export function JournalPickers(props: JournalPickersProps) {
  const { account, sku } = props;
  const { accounts, failed, fail, attempt, retry, names, article, setArticle } =
    useJournalPickers(props);
  return (
    <>
      <div>
        <label>
          Статья расхода
          <select
            name="expense"
            value={article}
            onChange={(e) => setArticle(e.target.value)}
          >
            <option value="">Все статьи</option>
            {article && !names.includes(article) && <option>{article}</option>}
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {failed && (
          <button
            type="button"
            onClick={() => {
              fail(false);
              retry(attempt + 1);
            }}
          >
            Повторить загрузку счетов
          </button>
        )}
      </div>
      <Picker
        options={accounts}
        label="Код счёта"
        name="account"
        all="Все счета"
        initial={account ? [account] : []}
      />
      <Picker multi initial={sku} />
    </>
  );
}
