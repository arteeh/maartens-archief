// Lightweight i18n + Dutch regional formatting module (zero external dependencies).
// Default UI language: Dutch ('nl') with Dutch regional conventions (nl-NL:
// day-first dates, DD-MM-YYYY numeric, 24-hour clock, metric units, nl-NL numbers)
// and English ('en') loaded as fallback catalog for any missing keys.

export const DEFAULT_LOCALE = 'nl';
export const SUPPORTED_LOCALES = ['en', 'nl'];
export const REGIONAL_LOCALE = 'nl-NL';
export const GEDCOM_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const MONTH_ALIASES = {
  jan: 1, january: 1, januari: 1,
  feb: 2, february: 2, februari: 2,
  mar: 3, march: 3, mrt: 3, maart: 3,
  apr: 4, april: 4,
  may: 5, mei: 5,
  jun: 6, june: 6, juni: 6,
  jul: 7, july: 7, juli: 7,
  aug: 8, august: 8, augustus: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, okt: 10, oktober: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

const STORAGE_KEY = 'stamboom_lang';
const ASSET_VER = (() => {
  try { return new URL(import.meta.url).searchParams.get('v') || ''; } catch { return ''; }
})();
const catalogs = {};
let currentLang = DEFAULT_LOCALE;
const listeners = new Set();

function lookup(dict, key) {
  if (!dict || !key) return undefined;
  const parts = key.split('.');
  let cur = dict;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in cur) cur = cur[part];
    else return undefined;
  }
  return cur;
}

async function loadCatalog(lang) {
  if (catalogs[lang]) return catalogs[lang];
  const url = ASSET_VER
    ? `/locales/${lang}.json?v=${encodeURIComponent(ASSET_VER)}`
    : `/locales/${lang}.json`;
  const res = await fetch(url, { cache: ASSET_VER ? 'default' : 'no-cache' });
  if (!res.ok) throw new Error(`Failed to load locale ${lang}`);
  catalogs[lang] = await res.json();
  return catalogs[lang];
}

export async function initI18n() {
  const saved = (() => {
    try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
  })();
  currentLang = SUPPORTED_LOCALES.includes(saved) ? saved : DEFAULT_LOCALE;
  // Always load English fallback + active language
  await Promise.all([
    loadCatalog('en'),
    currentLang !== 'en' ? loadCatalog(currentLang) : Promise.resolve(),
  ]);
  document.documentElement.lang = currentLang;
  applyDomTranslations();
  return currentLang;
}

export function getLocale() {
  return currentLang;
}

export async function setLocale(lang) {
  const next = SUPPORTED_LOCALES.includes(lang) ? lang : DEFAULT_LOCALE;
  if (!catalogs[next]) await loadCatalog(next);
  currentLang = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch {}
  document.documentElement.lang = next;
  applyDomTranslations();
  for (const fn of listeners) {
    try { fn(next); } catch (e) { console.error(e); }
  }
  return next;
}

export function onLocaleChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key, params = null) {
  let val = lookup(catalogs[currentLang], key);
  if (val === undefined) val = lookup(catalogs.en, key);
  if (val === undefined) return key;
  if (typeof val !== 'string') return val;
  if (!params) return val;
  return val.replace(/\{(\w+)\}/g, (_, k) => (k in params && params[k] !== undefined ? String(params[k]) : `{${k}}`));
}

export function applyDomTranslations(root = document) {
  if (root === document) {
    document.title = t('app.title');
  }
  root.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.title = t(el.dataset.i18nTitle);
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
  root.querySelectorAll('[data-i18n-aria]').forEach(el => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });
}

// ---------- Dutch Regional Formatting ----------

const numFormatter = new Intl.NumberFormat(REGIONAL_LOCALE);

export function formatNumber(n, options = null) {
  const num = Number(n);
  if (!Number.isFinite(num)) return String(n ?? '');
  if (options) return new Intl.NumberFormat(REGIONAL_LOCALE, options).format(num);
  return numFormatter.format(num);
}

export function formatBytes(bytes) {
  if (!bytes || !Number.isFinite(Number(bytes))) return '';
  const b = Number(bytes);
  if (b < 1024) return `${formatNumber(b)} B`;
  if (b < 1024 * 1024) return `${formatNumber(b / 1024, { maximumFractionDigits: 1 })} KB`;
  return `${formatNumber(b / (1024 * 1024), { maximumFractionDigits: 1 })} MB`;
}

export function formatTime24(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(REGIONAL_LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false });
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function pad4(n) {
  return String(n).padStart(4, '0');
}

function parseMonthToken(tok) {
  if (!tok) return null;
  const clean = String(tok).trim().toLowerCase().replace(/\.$/, '');
  return MONTH_ALIASES[clean] || null;
}

/**
 * Parse a single simple date chunk (no ABT/BEF/AFT/BET prefix):
 * supports YYYY-MM-DD, DD-MM-YYYY, DD MMM YYYY, MMM YYYY, YYYY, or DD MMM (no year).
 */
export function parseSimpleDatePart(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;

  // ISO: YYYY-MM-DD
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { kind: 'exact', year, month, day, iso: `${pad4(year)}-${pad2(month)}-${pad2(day)}` };
    }
  }

  // Dutch numeric: DD-MM-YYYY or DD/MM/YYYY
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    const day = Number(m[1]), month = Number(m[2]), year = Number(m[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { kind: 'exact', year, month, day, iso: `${pad4(year)}-${pad2(month)}-${pad2(day)}` };
    }
  }

  // DD MONTH YYYY (e.g. 31 MAY 1999, 7 JUNE 1991, 31 mei 1999)
  m = s.match(/^(\d{1,2})\s+([A-Za-z.]+)\s+(\d{3,4})$/);
  if (m) {
    const day = Number(m[1]), month = parseMonthToken(m[2]), year = Number(m[3]);
    if (month && day >= 1 && day <= 31) {
      return { kind: 'exact', year, month, day, iso: `${pad4(year)}-${pad2(month)}-${pad2(day)}` };
    }
  }

  // MONTH YYYY (e.g. MAY 1853, mei 1853)
  m = s.match(/^([A-Za-z.]+)\s+(\d{3,4})$/);
  if (m) {
    const month = parseMonthToken(m[1]), year = Number(m[2]);
    if (month) return { kind: 'month', year, month };
  }

  // YYYY
  m = s.match(/^(\d{3,4})$/);
  if (m) {
    return { kind: 'year', year: Number(m[1]) };
  }

  // Partial day + month without year (e.g. "14 JUNE", "23 MAR")
  m = s.match(/^(\d{1,2})\s+([A-Za-z.]+)$/);
  if (m) {
    const day = Number(m[1]), month = parseMonthToken(m[2]);
    if (month && day >= 1 && day <= 31) return { kind: 'day_month', day, month };
  }

  return null;
}

/**
 * Parse any GEDCOM or legacy date string from SQLite into a structured model
 * usable by both formatDate() and the Genealogy Date Picker.
 */
export function parseGedcomDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return { mode: 'empty', raw: '' };

  // BET <p1> AND <p2>
  let m = s.match(/^BET\s+(.+?)\s+AND\s+(.+)$/i);
  if (m) {
    const p1 = parseSimpleDatePart(m[1]);
    const p2 = parseSimpleDatePart(m[2]);
    if (p1 && p2) return { mode: 'approx', qualifier: 'BET', part1: p1, part2: p2, raw: s };
  }

  // ca. 1905-1914 or 1955-1960 or 1942–1945 (year ranges)
  m = s.match(/^(?:(?:ca\.?|circa|c\.|abt\.?|about)\s+)?(\d{3,4})\s*[-–—]\s*(\d{3,4})$/i);
  if (m) {
    const hasCa = /^(?:ca\.?|circa|c\.|abt\.?|about)\s+/i.test(s);
    return {
      mode: 'approx',
      qualifier: 'BET',
      approxRange: hasCa,
      part1: { kind: 'year', year: Number(m[1]) },
      part2: { kind: 'year', year: Number(m[2]) },
      raw: s,
    };
  }

  // ABT / ca. / circa / c. / BEF / voor / AFT / na
  m = s.match(/^(ABT|ABOUT|CA\.?|CIRCA|C\.|BEF|BEFORE|VOOR|AFT|AFTER|NA)\s+(.+)$/i);
  if (m) {
    const qRaw = m[1].toUpperCase().replace(/\.$/, '');
    const qualifier = (qRaw === 'BEF' || qRaw === 'BEFORE' || qRaw === 'VOOR') ? 'BEF'
      : (qRaw === 'AFT' || qRaw === 'AFTER' || qRaw === 'NA') ? 'AFT'
      : 'ABT';
    const p1 = parseSimpleDatePart(m[2]);
    if (p1 && p1.kind !== 'day_month') {
      return { mode: 'approx', qualifier, part1: p1, raw: s };
    }
  }

  // Plain simple date
  const simple = parseSimpleDatePart(s);
  if (simple) {
    if (simple.kind === 'exact') return { mode: 'exact', ...simple, raw: s };
    if (simple.kind === 'month') return { mode: 'month', ...simple, raw: s };
    if (simple.kind === 'year') return { mode: 'year', ...simple, raw: s };
    if (simple.kind === 'day_month') return { mode: 'raw', dayMonth: simple, raw: s };
  }

  return { mode: 'raw', raw: s };
}

export function serializeSimplePartToGedcom(part) {
  if (!part) return '';
  if (part.kind === 'exact' && part.year && part.month && part.day) {
    return `${part.day} ${GEDCOM_MONTHS[part.month - 1]} ${part.year}`;
  }
  if (part.kind === 'month' && part.year && part.month) {
    return `${GEDCOM_MONTHS[part.month - 1]} ${part.year}`;
  }
  if (part.kind === 'year' && part.year) {
    return String(part.year);
  }
  return '';
}

function formatSimplePart(part) {
  if (!part) return '';
  const months = t('date.months');
  const mName = (m) => (Array.isArray(months) && months[m - 1]) ? months[m - 1] : GEDCOM_MONTHS[m - 1];
  if (part.kind === 'exact') {
    return `${part.day} ${mName(part.month)} ${part.year}`;
  }
  if (part.kind === 'month') {
    return `${mName(part.month)} ${part.year}`;
  }
  if (part.kind === 'year') {
    return String(part.year);
  }
  if (part.kind === 'day_month') {
    return `${part.day} ${mName(part.month)}`;
  }
  return '';
}

/**
 * Format a GEDCOM or legacy date string for display in the active UI language
 * using Dutch regional day-first conventions (e.g. "31 May 1999" / "31 mei 1999").
 */
export function formatDate(gedcomDate) {
  const s = String(gedcomDate || '').trim();
  if (!s) return '';
  const parsed = parseGedcomDate(s);
  if (parsed.mode === 'empty') return '';
  if (parsed.mode === 'exact' || parsed.mode === 'month' || parsed.mode === 'year') {
    return formatSimplePart(parsed);
  }
  if (parsed.mode === 'approx') {
    if (parsed.qualifier === 'BET') {
      if (parsed.part1?.kind === 'year' && parsed.part2?.kind === 'year') {
        const range = `${parsed.part1.year}–${parsed.part2.year}`;
        return parsed.approxRange ? `${t('date.prefix_abt')} ${range}` : range;
      }
      return `${t('date.prefix_bet')} ${formatSimplePart(parsed.part1)} ${t('date.conj_and')} ${formatSimplePart(parsed.part2)}`;
    }
    const prefixKey = parsed.qualifier === 'BEF' ? 'date.prefix_bef'
      : parsed.qualifier === 'AFT' ? 'date.prefix_aft'
      : 'date.prefix_abt';
    return `${t(prefixKey)} ${formatSimplePart(parsed.part1)}`;
  }
  if (parsed.dayMonth) {
    return formatSimplePart(parsed.dayMonth);
  }
  return s;
}

/**
 * Format a date as Dutch numeric DD-MM-YYYY (when exact date is known),
 * falling back to formatDate() otherwise.
 */
export function formatNumericDate(gedcomOrDate) {
  if (gedcomOrDate instanceof Date && !Number.isNaN(gedcomOrDate.getTime())) {
    return `${pad2(gedcomOrDate.getDate())}-${pad2(gedcomOrDate.getMonth() + 1)}-${gedcomOrDate.getFullYear()}`;
  }
  const parsed = parseGedcomDate(gedcomOrDate);
  if (parsed.mode === 'exact') {
    return `${pad2(parsed.day)}-${pad2(parsed.month)}-${pad4(parsed.year)}`;
  }
  return formatDate(gedcomOrDate);
}
