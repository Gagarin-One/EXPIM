export function Pages({
  page,
  count,
  go,
}: {
  page: number;
  count: number;
  go: (page: number) => void;
}) {
  return count > 25 ? (
    <div className="row">
      <button disabled={page <= 1} onClick={() => go(page - 1)}>
        Назад
      </button>
      {page} / {Math.ceil(count / 25)}
      <button disabled={page * 25 >= count} onClick={() => go(page + 1)}>
        Далее
      </button>
    </div>
  ) : null;
}
