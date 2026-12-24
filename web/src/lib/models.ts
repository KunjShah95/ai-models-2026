import { LABS, MODELS } from '../generated/data';
import type { Access, Checked, Lab, Make, Release } from '../types';

export { LABS };

export const DAY = 86_400_000;
export const START = Date.UTC(2026, 0, 1);
export const YEAR_DAYS = 365;

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const MAKES: { k: Make; name: string }[] = [
  { k: 'text', name: 'Text and reasoning' },
  { k: 'code', name: 'Code' },
  { k: 'image', name: 'Images' },
  { k: 'video', name: 'Video' },
  { k: 'audio', name: 'Voice and audio' },
];

export const ACCESS_KEYS: Access[] = ['closed', 'open-weights', 'open-source'];
export const VER_KEYS: Checked[] = ['official', 'reference', 'trackers'];

export const ACCESS: Record<Access, { name: string; long: string }> = {
  closed: { name: 'Closed', long: "Closed: use it through the maker's app or API" },
  'open-weights': { name: 'Open weights', long: 'Open weights: you can download it, under a licence with limits' },
  'open-source': { name: 'Open source', long: 'Open source: weights under a standard open licence' },
};

export const VER: Record<Checked, { name: string; short: string; color: string }> = {
  official: { name: 'Checked at the official page or model card', short: 'Official page', color: '#0f9d63' },
  reference: { name: 'From a reference article, not the official page', short: 'Reference article', color: '#e0a400' },
  trackers: { name: 'From release trackers only, not checked at the source', short: 'Trackers only', color: '#7c8798' },
};

/** What each access level means for the person choosing a model, in a few words. */
export const ACCESS_HINT: Record<Access, string> = {
  closed: 'App or API only',
  'open-weights': 'Download, licence has limits',
  'open-source': 'Download, open licence',
};
/** Everything but closed models can be downloaded. */
export const OPEN_ACCESS: Access[] = ['open-weights', 'open-source'];

export const LAB_BY_KEY: Record<string, Lab> = Object.fromEntries(LABS.map((l) => [l.key, l]));
export const LAB_POS: Record<string, number> = Object.fromEntries(LABS.map((l, i) => [l.key, i]));

export const RELEASES: Release[] = MODELS.map((m, i) => {
  const [y, mo, d] = m.date.split('-').map(Number);
  const slug = m.name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return { ...m, id: i, day: Math.round((Date.UTC(y, mo - 1, d) - START) / DAY), slug };
});

export const BY_DATE: Release[] = [...RELEASES].sort((a, b) => a.day - b.day || a.id - b.id);
/** Day the dataset was last checked (Dec 24, 2026), zero-based: Jan 1 is 0. Never earlier than the newest release, so adding one moves it. */
const CHECKED_DAY = 357;
export const TODAY = Math.max(CHECKED_DAY, BY_DATE[BY_DATE.length - 1].day);
export const BY_SLUG: Record<string, Release> = Object.fromEntries(RELEASES.map((m) => [m.slug, m]));

export function makerName(m: Release): string {
  return m.maker || LAB_BY_KEY[m.lab].name;
}

export function labOf(m: Release): Lab {
  return LAB_BY_KEY[m.lab];
}

export function isDark(): boolean {
  const t = document.documentElement.getAttribute('data-theme');
  if (t === 'dark') return true;
  if (t === 'light') return false;
  return matchMedia('(prefers-color-scheme: dark)').matches;
}

export function labColor(l: Lab): string {
  return isDark() && l.colorDark ? l.colorDark : l.color;
}

/** Black or white, whichever reads better on a line colour. */
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.19 ? '#0b0c0e' : '#ffffff';
}

export function fmtDate(m: Release): string {
  const dt = new Date(START + m.day * DAY);
  return m.monthOnly
    ? `${MONTHS_LONG[dt.getUTCMonth()]} 2026 (exact day not confirmed)`
    : `${MONTHS_LONG[dt.getUTCMonth()]} ${dt.getUTCDate()}, 2026`;
}

export function shortDate(day: number): string {
  const dt = new Date(START + Math.round(day) * DAY);
  return `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
}

export function dateKey(day: number): string {
  return new Date(START + Math.round(day) * DAY).toISOString().slice(0, 10);
}

export function monthOf(day: number): number {
  return new Date(START + Math.round(day) * DAY).getUTCMonth();
}

export function countBy<T extends string>(items: T[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of items) out[k] = (out[k] || 0) + 1;
  return out;
}

const LAST_DATE = new Date(START + TODAY * DAY);
export const LAST_LABEL = `${MONTHS_LONG[LAST_DATE.getUTCMonth()]} ${LAST_DATE.getUTCDate()}, 2026`;
export const RANGE_LABEL = `January 1 to ${LAST_LABEL}`;

export const ACCESS_COUNTS = countBy(RELEASES.map((m) => m.access));
export const MAKER_COUNT = new Set(RELEASES.map(makerName)).size;
export const MONTH_COUNTS = Array.from({ length: 12 }, (_, mo) => RELEASES.filter((m) => monthOf(m.day) === mo).length);
export const BUSIEST_MONTH = MONTH_COUNTS.indexOf(Math.max(...MONTH_COUNTS));
export const OPEN_COUNT = (ACCESS_COUNTS['open-weights'] || 0) + (ACCESS_COUNTS['open-source'] || 0);
