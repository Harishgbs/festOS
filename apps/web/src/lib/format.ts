export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatDateRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const sameDay = start.toDateString() === end.toDateString();

  if (sameDay) {
    const dayStr = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(start);
    const startTime = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(start);
    const endTime = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(end);
    return `${dayStr} · ${startTime} – ${endTime}`;
  }

  return `${formatDateTime(startIso)} – ${formatDateTime(endIso)}`;
}

export function toDateTimeLocalValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
