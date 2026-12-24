import { titles } from "@/features/finance/model/register";
import type { FinanceProps } from "@/features/finance/model/useFinanceTabs";
import { useFinanceTabs } from "@/features/finance/model/useFinanceTabs";
import { Register } from "@/features/finance/ui/Register";
import { Overview } from "@/features/reports";

export function Finance(props: FinanceProps) {
  const { owner, demo } = props;
  const { tab, link, select, journal } = useFinanceTabs();
  return (
    <>
      <div className="channels financeTabs">
        {titles.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              if (t !== tab) {
                select(t);
              }
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Отчёт" ? (
        <Overview owner={owner} demo={demo} finance inspect={journal} />
      ) : (
        <Register
          key={tab}
          tab={tab}
          demo={demo}
          link={link}
          inspect={(code) => journal("", "", "", "", code)}
        />
      )}
    </>
  );
}
