// Finds the dates in an AI reply so they can open the sky chart. The website and the iPhone app use the same file.
// Replies often leave the year out ("January 5", "January 5–9"), so it is worked out from the reply or from when it was sent.
export type ChatDate = { start: number; end: number; iso: string };

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December|(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\\b\\.?)';
const DAY = '(?:3[01]|[12]\\d|0?[1-9])(?:st|nd|rd|th)?(?![\\d°º%]|[.,:]\\d)';
const GAP = '[^\\S\\n]+';
const YEAR = `(?:,?${GAP}((?:1|2)\\d{3})(?!\\d))?`;
// A range such as "January 5–9" is one link to its first day. "January 28 – February 3" is two links.
const TO_DAY = `(?:[^\\S\\n]*(?:[-–—]|to|through)[^\\S\\n]*${DAY}(?![^\\S\\n]+${MONTH}))?`;

const PATTERN = new RegExp([
  '\\b(\\d{4})-(\\d{2})-(\\d{2})\\b',
  `\\b(${MONTH})${GAP}(${DAY})${TO_DAY}${YEAR}`,
  `\\b(${DAY})${GAP}(?:of${GAP})?(${MONTH})(?![a-z])${YEAR}`,
].join('|'), 'g');
const MONTH_YEAR = new RegExp(`\\b(${MONTH})(?:${GAP}${DAY}${TO_DAY})?,?${GAP}((?:1|2)\\d{3})(?!\\d)|\\b(\\d{4})-(\\d{2})-\\d{2}\\b`, 'g');

const monthOf = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;

function toIso(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(2000, 0, 1));
  date.setUTCFullYear(year, month - 1, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

/** The year closest to when the reply was sent, leaning to the future because most questions look ahead. */
function nearestYear(month: number, day: number, sent: Date) {
  const middle = sent.getTime() + 60 * 86400000;
  const sentYear = sent.getUTCFullYear();
  const distance = (year: number) => Math.abs(Date.UTC(year, month - 1, day) - middle);
  return [sentYear - 1, sentYear, sentYear + 1].filter(year => toIso(year, month, day))
    .sort((a, b) => distance(a) - distance(b))[0];
}

export function chatDates(text: string, sentAt?: string | Date): ChatDate[] {
  const parsed = sentAt ? new Date(sentAt) : new Date();
  const sent = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  // "March 2028" above a list makes the "March 12" under it 2028. Birth years are too far back to count.
  const years = [...text.matchAll(MONTH_YEAR)]
    .map(match => ({ index: match.index ?? 0, month: match[1] ? monthOf(match[1]) : Number(match[4]), year: Number(match[2] || match[3]) }))
    .filter(({ year }) => Math.abs(year - sent.getUTCFullYear()) <= 15);
  const found: ChatDate[] = [];
  for (const match of text.matchAll(PATTERN)) {
    const start = match.index ?? 0;
    const month = match[1] ? Number(match[2]) : monthOf(match[4] || match[8]);
    const day = parseInt(match[3] || match[5] || match[7], 10);
    const written = match[1] || match[6] || match[9];
    const same = years.filter(item => item.month === month);
    const year = written ? Number(written)
      : ([...same].reverse().find(item => item.index < start) || same[0])?.year ?? nearestYear(month, day, sent);
    const iso = year ? toIso(year, month, day) : null;
    if (iso) found.push({ start, end: start + match[0].length, iso });
  }
  return found;
}

/** The text cut into plain pieces and date pieces. `dates` come from the whole reply; `offset` is where this piece starts in it. */
export function splitDates(text: string, dates: ChatDate[], offset = 0) {
  const pieces: { text: string; iso?: string }[] = [];
  let at = 0;
  for (const { start, end, iso } of dates) {
    const from = start - offset, to = end - offset;
    if (from < at || to > text.length) continue;
    if (from > at) pieces.push({ text: text.slice(at, from) });
    pieces.push({ text: text.slice(from, to), iso });
    at = to;
  }
  if (at < text.length) pieces.push({ text: text.slice(at) });
  return pieces;
}
