let defaultCurrency = 'INR';

/** Called by SettingsProvider so money() without a currency uses the user's choice. */
export function setDefaultCurrency(code: string) {
  defaultCurrency = code;
}

export function getDefaultCurrency() {
  return defaultCurrency;
}

export function money(value: string | number | null | undefined, currency?: string): string {
  const code = currency || defaultCurrency;
  const raw = typeof value === 'number' ? value : parseFloat(String(value ?? '0'));
  const n = Number.isNaN(raw) ? 0 : raw;
  const locale = code === 'INR' ? 'en-IN' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(n);
  } catch {
    return `${code} ${n.toFixed(2)}`;
  }
}

export function todayYmd(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function monthRange(): { start: string; end: string } {
  const now = new Date();
  const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  return { start, end: todayYmd() };
}

export function shortDate(isoOrYmd: string): string {
  // Transaction dates arrive as "2026-12-19T00:00:00.000Z": the calendar day is the
  // first 10 characters. Parsing the whole string shifted it a day back west of UTC.
  const day = /^\d{4}-\d{2}-\d{2}T00:00:00(\.000)?Z$/.test(isoOrYmd) ? isoOrYmd.slice(0, 10) : null;
  const d = new Date(day ? `${day}T12:00:00` : isoOrYmd.includes('T') ? isoOrYmd : `${isoOrYmd}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoOrYmd;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Normalize user amount input to "12.50" */
export function normalizeAmount(raw: string): string | null {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const n = parseFloat(cleaned);
  if (Number.isNaN(n) || n < 0) return null;
  return n.toFixed(2);
}

/** Normalize ISO or YYYY-MM-DD to YYYY-MM-DD for API forms */
export function toYmd(isoOrYmd: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrYmd)) return isoOrYmd;
  // Midnight-UTC timestamps are date-only values from the API; keep their day.
  if (/^\d{4}-\d{2}-\d{2}T00:00:00(\.000)?Z$/.test(isoOrYmd)) return isoOrYmd.slice(0, 10);
  const d = new Date(isoOrYmd);
  if (Number.isNaN(d.getTime())) return isoOrYmd.slice(0, 10);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function ymd(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export type Period = 'month' | '30d' | 'year' | 'all';

export const PERIOD_LABEL: Record<Period, string> = {
  month: 'This month',
  '30d': 'Last 30 days',
  year: 'This year',
  all: 'All time',
};

/** Date range for a period, or an empty object for "all time". */
export function periodRange(p: Period): { startDate?: string; endDate?: string } {
  const now = new Date();
  const end = ymd(now);
  if (p === 'month') return { startDate: monthRange().start, endDate: end };
  if (p === '30d') {
    const s = new Date(now);
    s.setDate(s.getDate() - 29);
    return { startDate: ymd(s), endDate: end };
  }
  if (p === 'year') return { startDate: `${now.getFullYear()}-01-01`, endDate: end };
  return {};
}
