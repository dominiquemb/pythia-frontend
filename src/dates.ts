export function parts(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(value + 'T12:00:00Z');
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day || year < 1) return null;
  return { year, month, day };
}

export const validTime = (time: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
export const pad = (value: number) => String(value).padStart(2, '0');

export function localDate(date = new Date()) {
  return String(date.getFullYear()).padStart(4, '0') + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

export function stepDate(date: string, delta: number) {
  const next = new Date(date + 'T12:00:00Z');
  if (!parts(date)) return localDate();
  next.setUTCDate(next.getUTCDate() + delta);
  const iso = next.toISOString().slice(0, 10);
  return parts(iso) ? iso : date;
}
