export function StatementHead({ compare = false }: { compare?: boolean }) {
  return (
    <thead>
      <tr>
        <th>Статья</th>
        <th>{compare ? "Выбранный период" : "Значение"}</th>
        {compare && (
          <>
            <th>Предыдущий</th>
            <th>Изменение</th>
          </>
        )}
      </tr>
    </thead>
  );
}
