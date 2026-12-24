export function localTime() {
  const now = new Date(Date.now() + 3 * 3600000);
  return now.toISOString().slice(0, 16);
}
