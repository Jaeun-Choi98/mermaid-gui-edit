function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** ISO 문자열을 YYYY-MM-DD HH:mm:ss (로컬 시간, 24시간제)로 바꾼다. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}
