export async function collect<T>(
  signal: AbortSignal,
  fetchPage: (
    page: number,
  ) => Promise<{ data?: { results: T[]; next?: string | null } }>,
) {
  const rows: T[] = [];
  for (let page = 1; !signal.aborted; page++) {
    const { data } = await fetchPage(page);
    if (!data) throw Error();
    rows.push(...data.results);
    if (!data.next) break;
  }
  return rows;
}
