import { AUTHOR_DISPLAY_NAME } from '@/config/site-owner';
import { RatgeberArticle } from '@/types/ratgeber';
import { getGermanHolidays, getEasterSunday, FEDERAL_STATES, FederalState } from '@/lib/holidays';
import { calculateWorkdaysAndHolidays } from '@/lib/calculators/datumZeit';
import { formatNumber } from '@/lib/formatters';

// ---------------------------------------------------------------------------
// Alle Daten, Wochentage und Tageszahlen in diesem Artikel kommen aus der
// Feiertagsberechnung der Website (src/lib/holidays.ts) und aus derselben
// Zählfunktion wie im Arbeitstage-Rechner (calculateWorkdaysAndHolidays,
// 5-Tage-Woche Mo–Fr, Feiertage des Bundeslands abgezogen). Nichts ist von Hand
// eingetragen; die Zeiträume für Brückentage werden aus den Feiertagsdaten abgeleitet.
// ---------------------------------------------------------------------------
const YEAR = 2027;
const PREV_YEAR = YEAR - 1;

const WEEKDAY_NAMES = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const WEEKDAY_SHORT = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'];
const MONTH_NAMES = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

type DateKey = string; // 'YYYY-MM-DD'

const toDate = (key: DateKey) => new Date(`${key}T00:00:00Z`);
const toKey = (d: Date): DateKey => d.toISOString().slice(0, 10);
const shift = (key: DateKey, days: number): DateKey => {
  const d = toDate(key);
  d.setUTCDate(d.getUTCDate() + days);
  return toKey(d);
};
const dow = (key: DateKey) => toDate(key).getUTCDay();
const weekdayName = (key: DateKey) => WEEKDAY_NAMES[dow(key)];
const isWeekend = (key: DateKey) => dow(key) === 0 || dow(key) === 6;
const dayMonth = (key: DateKey) => {
  const d = toDate(key);
  return `${d.getUTCDate()}. ${MONTH_NAMES[d.getUTCMonth()]}`;
};
const fullDate = (key: DateKey) => `${dayMonth(key)} ${toDate(key).getUTCFullYear()}`;
const withWeekday = (key: DateKey) => `${WEEKDAY_SHORT[dow(key)]} ${fullDate(key)}`;
const range = (start: DateKey, end: DateKey) => {
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${WEEKDAY_SHORT[dow(start)]} ${sameYear ? dayMonth(start) : fullDate(start)} bis ${WEEKDAY_SHORT[dow(end)]} ${fullDate(end)}`;
};
const sundayOnOrAfter = (key: DateKey): DateKey => shift(key, (7 - dow(key)) % 7);
const days = (n: number) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;
const vacation = (n: number) => `${n} ${n === 1 ? 'Urlaubstag' : 'Urlaubstage'}`;
/** Dativ: „mit 4 Urlaubstagen“ */
const vacationDat = (n: number) => `${n} ${n === 1 ? 'Urlaubstag' : 'Urlaubstagen'}`;
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '±0');
const moreLess = (n: number) => (n > 0 ? `${n} mehr` : n < 0 ? `${Math.abs(n)} weniger` : 'genauso viele');
const daysBetween = (a: DateKey, b: DateKey) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000);

const STATES = FEDERAL_STATES.filter((s) => s.code !== 'bundesweit');
const stateName = (code: FederalState) => FEDERAL_STATES.find((s) => s.code === code)?.name ?? code;
const joinNames = (names: string[]) => (names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`);

function statesLabel(codes: FederalState[]): string {
  if (codes.length === STATES.length) return 'alle Bundesländer';
  if (codes.length >= STATES.length - 3) {
    const others = STATES.filter((s) => !codes.includes(s.code)).map((s) => s.name);
    return `alle außer ${joinNames(others)}`;
  }
  return joinNames(codes.map(stateName));
}

// Feiertage mehrerer Jahre (für Zeiträume über den Jahreswechsel)
const holidayCache = new Map<string, Map<string, string>>();
function holidays(year: number, state: FederalState): Map<string, string> {
  const id = `${year}-${state}`;
  if (!holidayCache.has(id)) holidayCache.set(id, getGermanHolidays(year, state));
  return holidayCache.get(id)!;
}
const holidayName = (key: DateKey, state: FederalState) => holidays(Number(key.slice(0, 4)), state).get(key);
const isFree = (key: DateKey, state: FederalState) => isWeekend(key) || holidayName(key, state) !== undefined;

function findHoliday(state: FederalState, name: string, year = YEAR): DateKey {
  for (const [k, v] of holidays(year, state)) if (v === name) return k;
  throw new Error(`Feiertag ${name} ${year} (${state}) nicht gefunden`);
}

/**
 * Zählt einen Zeitraum genau wie der Arbeitstage-Rechner (Mo–Fr, Feiertage des Landes abgezogen).
 * Urlaubstage = Arbeitstage im Zeitraum, freie Tage = Kalendertage.
 */
function countWindow(start: DateKey, end: DateKey, state: FederalState) {
  const r = calculateWorkdaysAndHolidays({ startDate: start, endDate: end, workweek: 'mo-fr', federalState: state, includeBoundary: 'both' });
  const s = (id: string) => Number(r.secondary?.find((x) => x.id === id)?.value ?? 0);
  const urlaubstage = s('calculatedWorkdays');
  const feiertageWerktags = s('holidaysOnWorkdays');
  return {
    urlaubstage,
    freieTage: s('totalDays'),
    feiertageWerktags,
    feiertageWochenende: s('holidaysOnFreeDays'),
    wochentage: urlaubstage + feiertageWerktags,
  };
}

/** Freier Block rund um einen Feiertag: Brücke nach Wochentag, dann um angrenzende freie Tage verlängert. */
function holidayEffect(key: DateKey, state: FederalState): string {
  const wd = dow(key);
  if (wd === 0 || wd === 6) return 'fällt aufs Wochenende';
  const base: Record<number, [number, number]> = { 1: [-2, 0], 2: [-3, 0], 3: [0, 4], 4: [0, 3], 5: [0, 2] };
  let start = shift(key, base[wd][0]);
  let end = shift(key, base[wd][1]);
  while (isFree(shift(start, -1), state)) start = shift(start, -1);
  while (isFree(shift(end, 1), state)) end = shift(end, 1);
  const c = countWindow(start, end, state);
  if (c.urlaubstage === 0) return `${days(c.freieTage)} frei ohne Urlaubstag`;
  return `${vacation(c.urlaubstage)} → ${c.freieTage} freie Tage`;
}

interface Bridge {
  label: string;
  start: DateKey;
  end: DateKey;
  urlaubstage: number;
  freieTage: number;
  wochentage: number;
  feiertageWerktags: number;
  states: FederalState[];
}

/** Zeitraum für ein Referenzland zählen und alle Länder mit demselben Ergebnis sammeln. */
function bridge(label: string, start: DateKey, end: DateKey, rep: FederalState = 'bundesweit'): Bridge {
  const base = countWindow(start, end, rep);
  const states = STATES.filter((s) => {
    const c = countWindow(start, end, s.code);
    return c.urlaubstage === base.urlaubstage && c.freieTage === base.freieTage;
  }).map((s) => s.code);
  return { label, start, end, ...base, states };
}
const bridgeResult = (b: Bridge) => `${vacation(b.urlaubstage)} → ${b.freieTage} freie Tage am Stück`;
const bridgeRow = (b: Bridge) => [b.label, range(b.start, b.end), bridgeResult(b), statesLabel(b.states)];

// ---------------------------------------------------------------------------
// Feiertage 2027
// ---------------------------------------------------------------------------
const NATIONAL = [...holidays(YEAR, 'bundesweit').entries()].sort(([a], [b]) => a.localeCompare(b));
const NATIONAL_KEYS = new Set(NATIONAL.map(([k]) => k));
const NATIONAL_WEEKEND = NATIONAL.filter(([k]) => isWeekend(k));
const NATIONAL_WEEKDAY = NATIONAL.filter(([k]) => !isWeekend(k));
const NATIONAL_TABLE = NATIONAL.map(([k, name]) => [name, fullDate(k), weekdayName(k), holidayEffect(k, 'bundesweit')]);

interface StateHoliday {
  key: DateKey;
  name: string;
  states: FederalState[];
}
const STATE_HOLIDAYS: StateHoliday[] = [];
for (const s of STATES) {
  for (const [k, name] of holidays(YEAR, s.code)) {
    if (NATIONAL_KEYS.has(k)) continue;
    const existing = STATE_HOLIDAYS.find((h) => h.key === k && h.name === name);
    if (existing) existing.states.push(s.code);
    else STATE_HOLIDAYS.push({ key: k, name, states: [s.code] });
  }
}
STATE_HOLIDAYS.sort((a, b) => a.key.localeCompare(b.key));
const STATE_TABLE = STATE_HOLIDAYS.map((h) => [h.name, fullDate(h.key), weekdayName(h.key), joinNames(h.states.map(stateName)), holidayEffect(h.key, h.states[0])]);
const stateHoliday = (name: string) => {
  const h = STATE_HOLIDAYS.find((x) => x.name === name);
  if (!h) throw new Error(`Landesfeiertag ${name} nicht gefunden`);
  return h;
};

// Wichtige Termine aus dem Feiertagsmodul
const EASTER = toKey(getEasterSunday(YEAR));
const KARFREITAG = findHoliday('bundesweit', 'Karfreitag');
const OSTERMONTAG = findHoliday('bundesweit', 'Ostermontag');
const HIMMELFAHRT = findHoliday('bundesweit', 'Christi Himmelfahrt');
const PFINGSTMONTAG = findHoliday('bundesweit', 'Pfingstmontag');
const TAG_DER_ARBEIT = findHoliday('bundesweit', 'Tag der Arbeit');
const EINHEIT = findHoliday('bundesweit', 'Tag der Deutschen Einheit');
const NEUJAHR = findHoliday('bundesweit', 'Neujahr');
const NEUJAHR_NEXT = findHoliday('bundesweit', 'Neujahr', YEAR + 1);
const WEIHNACHTEN_1 = findHoliday('bundesweit', '1. Weihnachtstag');
const WEIHNACHTEN_2 = findHoliday('bundesweit', '2. Weihnachtstag');
const FRONLEICHNAM = stateHoliday('Fronleichnam');
const DREI_KOENIGE = stateHoliday('Heilige Drei Könige');
const ALLERHEILIGEN = stateHoliday('Allerheiligen');
const REFORMATIONSTAG = stateHoliday('Reformationstag');
const BUSS_BETTAG = stateHoliday('Buß- und Bettag');
const FRAUENTAG = stateHoliday('Internationaler Frauentag');
const WELTKINDERTAG = stateHoliday('Weltkindertag');
const MARIAE_SL = stateHoliday('Mariä Himmelfahrt');

const HEILIGABEND = `${YEAR}-12-24`;
const SILVESTER = `${YEAR}-12-31`;
const HEILIGABEND_PREV = `${PREV_YEAR}-12-24`;
const AUGSBURG_FRIEDENSFEST = `${YEAR}-08-08`;
const MARIAE_HIMMELFAHRT = `${YEAR}-08-15`;

const TUESDAY_THURSDAY = [...NATIONAL.map(([k, name]) => ({ key: k, name, states: STATES.map((s) => s.code) })), ...STATE_HOLIDAYS].filter(
  (h) => dow(h.key) === 2 || dow(h.key) === 4
);
const TT_NAMES = joinNames(
  TUESDAY_THURSDAY.map(
    (h) => `${h.name} (${weekdayName(h.key)}, ${dayMonth(h.key)}${h.states.length < STATES.length ? `, nur in ${h.states.length} Ländern` : ''})`
  )
);

// ---------------------------------------------------------------------------
// Brückentage: Zeiträume aus den Feiertagsdaten abgeleitet
// ---------------------------------------------------------------------------
const B_HIMMELFAHRT = bridge('Christi Himmelfahrt mit Brückentag', HIMMELFAHRT, shift(HIMMELFAHRT, 3));
const B_OSTERN = bridge('Ostern plus Woche danach', KARFREITAG, shift(OSTERMONTAG, 6));
const B_OSTERN_2 = bridge('Ostern mit beiden Wochen', shift(KARFREITAG, -6), shift(OSTERMONTAG, 6));
const B_MAI = bridge('Erste Maiwoche mit Himmelfahrt', shift(HIMMELFAHRT, -5), shift(HIMMELFAHRT, 3));
const B_PFINGSTEN = bridge('Pfingsten plus Woche danach', shift(PFINGSTMONTAG, -2), shift(PFINGSTMONTAG, 6));
const B_HIMMELFAHRT_PFINGSTEN = bridge('Christi Himmelfahrt bis Pfingsten', HIMMELFAHRT, shift(PFINGSTMONTAG, 6));
const B_JW_PREV = bridge(`Jahreswechsel ${PREV_YEAR}/${String(YEAR).slice(2)}`, HEILIGABEND_PREV, sundayOnOrAfter(NEUJAHR));
const B_JW_NEXT = bridge(`Jahreswechsel ${YEAR}/${String(YEAR + 1).slice(2)}`, HEILIGABEND, sundayOnOrAfter(NEUJAHR_NEXT));
const NATIONAL_BRIDGES = [B_HIMMELFAHRT, B_OSTERN, B_OSTERN_2, B_MAI, B_PFINGSTEN, B_HIMMELFAHRT_PFINGSTEN, B_JW_PREV, B_JW_NEXT];

const FL_REP = FRONLEICHNAM.states[0];
const B_FRONLEICHNAM = bridge('Fronleichnam mit Brückentag', FRONLEICHNAM.key, shift(FRONLEICHNAM.key, 3), FL_REP);
const B_PFINGSTEN_FL = bridge('Pfingsten bis Fronleichnam', shift(PFINGSTMONTAG, -2), shift(FRONLEICHNAM.key, 3), FL_REP);
const DK_REP = DREI_KOENIGE.states[0];
const B_DREI_KOENIGE = bridge('Neujahr bis Heilige Drei Könige', NEUJAHR, sundayOnOrAfter(DREI_KOENIGE.key), DK_REP);
const B_JW_DREI_KOENIGE = bridge(`Weihnachten ${PREV_YEAR} bis Heilige Drei Könige`, HEILIGABEND_PREV, sundayOnOrAfter(DREI_KOENIGE.key), DK_REP);
const B_ALLERHEILIGEN = bridge('Woche nach Allerheiligen', shift(ALLERHEILIGEN.key, -2), shift(ALLERHEILIGEN.key, 6), ALLERHEILIGEN.states[0]);
const B_BUSS_BETTAG = bridge('Woche um den Buß- und Bettag', shift(BUSS_BETTAG.key, -4), shift(BUSS_BETTAG.key, 4), BUSS_BETTAG.states[0]);
const STATE_BRIDGES = [B_DREI_KOENIGE, B_JW_DREI_KOENIGE, B_FRONLEICHNAM, B_PFINGSTEN_FL, B_ALLERHEILIGEN, B_BUSS_BETTAG];

// Vergleich: gleicher Zeitraum in einem Land ohne den Landesfeiertag
const DK_OTHERS = countWindow(B_DREI_KOENIGE.start, B_DREI_KOENIGE.end, 'bundesweit');
const PF_FL_OTHERS = countWindow(B_PFINGSTEN_FL.start, B_PFINGSTEN_FL.end, 'bundesweit');
const ratio = (b: { urlaubstage: number; freieTage: number }) => formatNumber(b.freieTage / b.urlaubstage, 1);

// ---------------------------------------------------------------------------
// Arbeitstage 2027 je Bundesland (und Vergleich mit 2026)
// ---------------------------------------------------------------------------
const yearCount = (year: number, state: FederalState) => countWindow(`${year}-01-01`, `${year}-12-31`, state);
const WEEKDAYS_YEAR = yearCount(YEAR, 'bundesweit').wochentage;
const WORKDAYS = STATES.map((s) => ({ code: s.code, name: s.name, cur: yearCount(YEAR, s.code), prev: yearCount(PREV_YEAR, s.code) }));
const WORKDAY_TABLE = WORKDAYS.map((w) => [
  w.name,
  String(w.cur.urlaubstage),
  String(w.cur.feiertageWerktags),
  String(w.cur.feiertageWochenende),
  String(w.prev.urlaubstage),
  signed(w.cur.urlaubstage - w.prev.urlaubstage),
]);
const MIN_WD = Math.min(...WORKDAYS.map((w) => w.cur.urlaubstage));
const MAX_WD = Math.max(...WORKDAYS.map((w) => w.cur.urlaubstage));
const MIN_STATES = joinNames(WORKDAYS.filter((w) => w.cur.urlaubstage === MIN_WD).map((w) => w.name));
const MAX_STATES = joinNames(WORKDAYS.filter((w) => w.cur.urlaubstage === MAX_WD).map((w) => w.name));
const NATIONAL_CUR = yearCount(YEAR, 'bundesweit').urlaubstage;
const NATIONAL_PREV = yearCount(PREV_YEAR, 'bundesweit').urlaubstage;
const NATIONAL_PREV_WEEKDAY = [...holidays(PREV_YEAR, 'bundesweit').keys()].filter((k) => !isWeekend(k)).length;

// Monate für drei Beispielländer
const MONTH_STATES: FederalState[] = ['NW', 'BY', 'BE'];
const MONTH_ROWS = MONTH_NAMES.map((m, i) => {
  const first = `${YEAR}-${String(i + 1).padStart(2, '0')}-01`;
  const last = i === 11 ? `${YEAR}-12-31` : shift(`${YEAR}-${String(i + 2).padStart(2, '0')}-01`, -1);
  return [m, String(countWindow(first, last, 'bundesweit').freieTage), ...MONTH_STATES.map((s) => String(countWindow(first, last, s).urlaubstage))];
});
const MONTH_TABLE = [...MONTH_ROWS, ['Gesamt', String(yearCount(YEAR, 'bundesweit').freieTage), ...MONTH_STATES.map((s) => String(yearCount(YEAR, s).urlaubstage))]];
const monthWorkdays = MONTH_ROWS.map((r) => Number(r[2]));
const NW_MIN_MONTH = MONTH_NAMES[monthWorkdays.indexOf(Math.min(...monthWorkdays))];
const NW_MAX_MONTH = MONTH_NAMES[monthWorkdays.indexOf(Math.max(...monthWorkdays))];
const NW_MIN = Math.min(...monthWorkdays);
const NW_MAX = Math.max(...monthWorkdays);

// Sonderfälle, die die Engine nicht abbildet
const SN_WITH_FL = yearCount(YEAR, 'SN').urlaubstage - (isWeekend(FRONLEICHNAM.key) ? 0 : 1);
const TH_WITH_FL = yearCount(YEAR, 'TH').urlaubstage - (isWeekend(FRONLEICHNAM.key) ? 0 : 1);
const BY_COUNT = yearCount(YEAR, 'BY').urlaubstage;

// Rechenbeispiel: Pfingsten bis Fronleichnam im Referenzland
const EX = B_PFINGSTEN_FL;
const EX_STATE = stateName(FL_REP);
const EX_HOLIDAYS: string[] = [];
for (let k = EX.start; k <= EX.end; k = shift(k, 1)) {
  const n = holidayName(k, FL_REP);
  if (n && !isWeekend(k)) EX_HOLIDAYS.push(`${n} (${weekdayName(k)}, ${dayMonth(k)})`);
}

// 24. und 31. Dezember
const JW_HALF = B_JW_NEXT.urlaubstage - (isWeekend(HEILIGABEND) ? 0 : 0.5) - (isWeekend(SILVESTER) ? 0 : 0.5);
const JW_FULL = B_JW_NEXT.urlaubstage - (isWeekend(HEILIGABEND) ? 0 : 1) - (isWeekend(SILVESTER) ? 0 : 1);

export const BRUECKENTAGE_2027_ARTICLE: RatgeberArticle = {
  slug: 'brueckentage-2027',
  title: `Brückentage ${YEAR} und Arbeitstage ${YEAR}: Feiertage, Urlaubsplanung und Tabellen je Bundesland`,
  metaTitle: `Brückentage ${YEAR}: Arbeitstage & Feiertage je Bundesland`,
  metaDescription: `Brückentage ${YEAR}: Mit ${vacationDat(B_OSTERN.urlaubstage)} zu Ostern ${B_OSTERN.freieTage} Tage frei. Alle Feiertage mit Wochentag und die Arbeitstage ${YEAR} in allen ${STATES.length} Bundesländern.`,
  h1: `Brückentage ${YEAR}: So planen Sie Ihren Urlaub um die Feiertage`,
  category: 'datum-zeit',
  categoryName: 'Datum & Zeit',
  publishedAt: '2026-11-28',
  updatedAt: '2026-11-28',
  readingTimeMin: 8,
  coverIllustration: {
    src: '/images/ratgeber/brueckentage-2027-cover.webp',
    alt: 'Sonniger Holzschreibtisch mit Sonnenbrille, schlichtem grünem Buch und Kaffeetasse, im unscharfen Hintergrund ein Wandkalender mit bunten Klebepunkten',
    caption: 'Mit gezielt gesetzten Urlaubstagen rund um Feiertage lassen sich längere Auszeiten planen.',
    width: 1200,
    height: 675,
  },
  author: {
    name: AUTHOR_DISPLAY_NAME,
    role: 'RechenHafen',
  },
  summary: `${YEAR} ist kein gutes Brückentagsjahr: Von den ${NATIONAL.length} bundesweiten Feiertagen fallen ${NATIONAL_WEEKEND.length} auf ein Wochenende (${joinNames(NATIONAL_WEEKEND.map(([k, n]) => `${n} am ${weekdayName(k)}`))}). Dafür hat ${YEAR} je nach Bundesland ${MIN_WD} bis ${MAX_WD} Arbeitstage, bundesweit ${moreLess(NATIONAL_CUR - NATIONAL_PREV)} als ${PREV_YEAR}. Die besten Gelegenheiten: Christi Himmelfahrt am ${weekdayName(HIMMELFAHRT)}, ${dayMonth(HIMMELFAHRT)} (${bridgeResult(B_HIMMELFAHRT)}), und Ostern (${bridgeResult(B_OSTERN)}). In Ländern mit Fronleichnam kommt ein zweiter Donnerstag dazu.`,
  keyTakeaways: [
    `${NATIONAL_WEEKEND.length} von ${NATIONAL.length} bundesweiten Feiertagen liegen ${YEAR} auf Samstag oder Sonntag. Ein Ersatztag am Montag ist in Deutschland nicht vorgesehen.`,
    `Christi Himmelfahrt (${withWeekday(HIMMELFAHRT)}) ist der beste Brückentag des Jahres: ${bridgeResult(B_HIMMELFAHRT)}, in allen Bundesländern.`,
    `Zu Ostern bringen ${vacation(B_OSTERN.urlaubstage)} nach Ostermontag ${B_OSTERN.freieTage} freie Tage (${range(B_OSTERN.start, B_OSTERN.end)}), ${vacation(B_OSTERN_2.urlaubstage)} rund um Ostern ${B_OSTERN_2.freieTage} Tage.`,
    `In ${statesLabel(B_PFINGSTEN_FL.states)} reichen von Pfingsten bis Fronleichnam ${vacation(B_PFINGSTEN_FL.urlaubstage)} für ${B_PFINGSTEN_FL.freieTage} freie Tage am Stück.`,
    `Arbeitstage ${YEAR} (Montag bis Freitag ohne Feiertage): ${MIN_WD} in ${MIN_STATES}, ${MAX_WD} in ${MAX_STATES}.`,
  ],
  primaryCalculator: {
    slug: 'arbeitstage-rechner',
    title: `Arbeitstage ${YEAR} berechnen`,
    ctaText: 'Arbeitstage im Zeitraum zählen',
    description: 'Start- und Enddatum und Bundesland wählen: Der Rechner zählt Arbeitstage oder Werktage und zieht die gesetzlichen Feiertage des Landes ab. So prüfen Sie, wie viele Urlaubstage ein Zeitraum kostet.',
    badge: `Feiertage ${YEAR}`,
  },
  secondaryCalculators: [
    {
      slug: 'urlaubstage-rechner',
      title: 'Urlaubstage-Rechner',
      ctaText: 'Urlaubsanspruch berechnen',
      description: 'Rechnet Ihren Urlaubsanspruch bei Teilzeit oder einer anderen Zahl von Arbeitstagen pro Woche um. So wissen Sie, wie viele Tage Sie verplanen können.',
    },
  ],
  sections: [
    {
      id: 'feiertage-bundesweit',
      title: `Bundesweite Feiertage ${YEAR} mit Wochentag`,
      paragraphs: [
        `Diese ${NATIONAL.length} Feiertage gelten ${YEAR} in allen ${STATES.length} Bundesländern. Der Tag der Deutschen Einheit ist im Einigungsvertrag festgelegt, alle anderen Feiertage regeln die Länder in ihren Feiertagsgesetzen. Ostersonntag ist ${YEAR} der ${dayMonth(EASTER)}. Davon hängen Karfreitag, Ostermontag, Christi Himmelfahrt (${daysBetween(EASTER, HIMMELFAHRT)} Tage nach Ostersonntag, deshalb immer ein ${weekdayName(HIMMELFAHRT)}) und Pfingstmontag ab.`,
        `Die letzte Spalte zeigt, was der Feiertag für Ihre Freizeit bringt, wenn Sie montags bis freitags arbeiten.`,
      ],
      table: {
        headers: ['Feiertag', 'Datum', 'Wochentag', 'Was er bringt'],
        rows: NATIONAL_TABLE,
      },
      callout: {
        type: 'info',
        title: `${NATIONAL_WEEKEND.length} Feiertage am Wochenende`,
        text: `${joinNames(NATIONAL_WEEKEND.map(([k, n]) => `${n} (${weekdayName(k)})`))} fallen ${YEAR} auf ein Wochenende. Für Beschäftigte mit Fünf-Tage-Woche bleiben damit nur ${NATIONAL_WEEKDAY.length} bundesweite Feiertage an Arbeitstagen. ${PREV_YEAR} waren es ${NATIONAL_PREV_WEEKDAY}.`,
      },
    },
    {
      id: 'feiertage-laender',
      title: `Feiertage ${YEAR}, die nur in einzelnen Bundesländern gelten`,
      paragraphs: [
        `Dazu kommen die Landesfeiertage. Maßgeblich ist das Bundesland, in dem Sie arbeiten, nicht das, in dem Sie wohnen. Wer in Mainz wohnt und in Wiesbaden arbeitet, hat an Allerheiligen also keinen Feiertag, weil er in Hessen arbeitet.`,
        `Auch hier hat ${YEAR} Pech: Der Reformationstag fällt auf einen ${weekdayName(REFORMATIONSTAG.key)}. In den ${REFORMATIONSTAG.states.length} Ländern, in denen er gilt, bringt er ${YEAR} keinen freien Tag.`,
      ],
      table: {
        headers: ['Feiertag', 'Datum', 'Wochentag', 'Gilt in', 'Was er bringt'],
        rows: STATE_TABLE,
      },
    },
    {
      id: 'brueckentage-bundesweit',
      title: `Brückentage ${YEAR} für alle Bundesländer`,
      paragraphs: [
        `Ein Brückentag ist ein einzelner Arbeitstag zwischen einem Feiertag und dem Wochenende. Liegt ein Feiertag auf einem Dienstag oder Donnerstag, bringt ein einziger Urlaubstag vier freie Tage am Stück. ${YEAR} gibt es das nur bei ${TT_NAMES}.`,
        'Längere Auszeiten entstehen, wenn Sie ganze Wochen um Feiertage legen. Die Tabelle zählt für jeden Zeitraum die Arbeitstage von Montag bis Freitag ohne Feiertage. Das sind die Urlaubstage, die Sie einreichen müssen. Die freien Tage sind alle Kalendertage des Zeitraums, Wochenenden eingeschlossen.',
      ],
      table: {
        headers: ['Gelegenheit', 'Zeitraum', 'Ergebnis', 'Gilt für'],
        rows: NATIONAL_BRIDGES.map(bridgeRow),
      },
      callout: {
        type: 'tip',
        title: 'Früh einreichen',
        text: `Die Wochen nach Ostern und Pfingsten und der Freitag nach Christi Himmelfahrt sind in vielen Betrieben schnell vergeben. Nach § 7 Abs. 1 BUrlG muss der Arbeitgeber Ihre Urlaubswünsche berücksichtigen, außer dringende betriebliche Gründe oder die Wünsche von Kolleginnen und Kollegen, die sozial vorrangig sind, stehen dagegen. Viele Betriebe vergeben begehrte Zeiträume außerdem in der Reihenfolge der Anträge.`,
      },
    },
    {
      id: 'brueckentage-laender',
      title: `Zusätzliche Brückentage ${YEAR} in einzelnen Bundesländern`,
      paragraphs: [
        `Fronleichnam liegt ${YEAR} auf ${weekdayName(FRONLEICHNAM.key)}, dem ${dayMonth(FRONLEICHNAM.key)}, ${daysBetween(PFINGSTMONTAG, FRONLEICHNAM.key)} Tage nach Pfingstmontag. In ${statesLabel(FRONLEICHNAM.states)} gibt es damit einen zweiten Feiertag an einem ${weekdayName(FRONLEICHNAM.key)}. Zusammen mit Pfingsten kommen Sie dort mit ${vacationDat(B_PFINGSTEN_FL.urlaubstage)} auf ${B_PFINGSTEN_FL.freieTage} freie Tage. In den übrigen Ländern kostet derselbe Zeitraum ${vacation(PF_FL_OTHERS.urlaubstage)}.`,
        `Heilige Drei Könige fällt auf einen ${weekdayName(DREI_KOENIGE.key)}. In ${statesLabel(DREI_KOENIGE.states)} sind die ersten ${B_DREI_KOENIGE.freieTage} Tage im Januar deshalb mit ${vacationDat(B_DREI_KOENIGE.urlaubstage)} frei zu haben, anderswo brauchen Sie dafür ${vacation(DK_OTHERS.urlaubstage)}. Wer schon an Heiligabend ${PREV_YEAR} anfängt, ist dort mit ${vacationDat(B_JW_DREI_KOENIGE.urlaubstage)} ${B_JW_DREI_KOENIGE.freieTage} Tage am Stück frei.`,
        `Allerheiligen ist ein ${weekdayName(ALLERHEILIGEN.key)} und schenkt in ${statesLabel(ALLERHEILIGEN.states)} ein langes Wochenende. Auch der Internationale Frauentag (${statesLabel(FRAUENTAG.states)}, ${withWeekday(FRAUENTAG.key)}) und der Weltkindertag (${statesLabel(WELTKINDERTAG.states)}, ${withWeekday(WELTKINDERTAG.key)}) liegen auf einem Montag. Der Buß- und Bettag in ${statesLabel(BUSS_BETTAG.states)} ist wie immer ein Mittwoch.`,
      ],
      table: {
        headers: ['Gelegenheit', 'Zeitraum', 'Ergebnis', 'Gilt für'],
        rows: STATE_BRIDGES.map(bridgeRow),
      },
    },
    {
      id: 'arbeitstage-bundeslaender',
      title: `Arbeitstage ${YEAR} in allen 16 Bundesländern`,
      paragraphs: [
        `${YEAR} hat ${WEEKDAYS_YEAR} Tage von Montag bis Freitag. Zieht man die Feiertage ab, die auf diese Tage fallen, bleiben je nach Bundesland ${MIN_WD} bis ${MAX_WD} Arbeitstage. Am wenigsten sind es in ${MIN_STATES}, am meisten in ${MAX_STATES}.`,
        `Weil so viele Feiertage auf ein Wochenende fallen, hat ${YEAR} bundesweit ${moreLess(NATIONAL_CUR - NATIONAL_PREV)} Arbeitstage als ${PREV_YEAR}. Für Pendler bedeutet das etwas mehr Fahrten, für Monatsgehälter ändert es nichts. Wer nach Stunden oder Tagen bezahlt wird, hat dagegen etwas mehr Arbeitstage zur Verfügung.`,
      ],
      table: {
        headers: ['Bundesland', `Arbeitstage ${YEAR}`, 'Feiertage Mo–Fr', 'Feiertage am Wochenende', `Arbeitstage ${PREV_YEAR}`, 'Veränderung'],
        rows: WORKDAY_TABLE,
      },
      callout: {
        type: 'info',
        title: 'Arbeitstage oder Werktage?',
        text: 'Die Tabelle zählt Arbeitstage in der Fünf-Tage-Woche. Werktage im Sinne des Gesetzes schließen den Samstag ein. Den Unterschied erklärt unser Ratgeber zu Werktagen und Arbeitstagen.',
      },
    },
    {
      id: 'arbeitstage-monate',
      title: `Arbeitstage ${YEAR} pro Monat: drei Beispiel-Bundesländer`,
      paragraphs: [
        `Für Monatsplanung, Stundenlohn oder Pendlerkosten hilft die Zahl je Monat. In ${stateName('NW')} schwankt sie ${YEAR} zwischen ${NW_MIN} (${NW_MIN_MONTH}) und ${NW_MAX} Arbeitstagen (${NW_MAX_MONTH}).`,
      ],
      table: {
        headers: ['Monat', 'Kalendertage', ...MONTH_STATES.map(stateName)],
        rows: MONTH_TABLE,
      },
    },
    {
      id: 'grenzen',
      title: 'Was die Tabellen nicht abbilden',
      paragraphs: [
        `Mariä Himmelfahrt (${fullDate(MARIAE_HIMMELFAHRT)}) ist in Bayern nur in Gemeinden mit überwiegend katholischer Bevölkerung ein Feiertag. Welche das sind, stellt das Landesamt für Statistik fest. Im Saarland gilt der Tag landesweit. ${YEAR} fällt er auf einen ${weekdayName(MARIAE_HIMMELFAHRT)}, ebenso das Augsburger Friedensfest am ${dayMonth(AUGSBURG_FRIEDENSFEST)} (${weekdayName(AUGSBURG_FRIEDENSFEST)}), das nur in der Stadt Augsburg gilt. ${isWeekend(MARIAE_HIMMELFAHRT) && isWeekend(AUGSBURG_FRIEDENSFEST) ? `An den ${BY_COUNT} Arbeitstagen für Bayern ändert das ${YEAR} deshalb nichts.` : 'Die Arbeitstage für die betroffenen Gemeinden liegen deshalb unter dem Landeswert.'}`,
        `Fronleichnam ist in Sachsen und Thüringen nur in einzelnen, überwiegend katholischen Gemeinden ein Feiertag (in Sachsen im sorbischen Gebiet bei Bautzen, in Thüringen vor allem im Eichsfeld). Die Tabellen zählen für beide Länder ohne Fronleichnam. ${isWeekend(FRONLEICHNAM.key) ? `${YEAR} liegt Fronleichnam ohnehin auf einem Wochenende.` : `In diesen Gemeinden fällt ${YEAR} ein weiterer Arbeitstag weg: Sachsen kommt dort auf ${SN_WITH_FL}, Thüringen auf ${TH_WITH_FL} Arbeitstage.`}`,
        `Heiligabend und Silvester sind keine gesetzlichen Feiertage, sondern normale Arbeitstage. ${YEAR} sind beide ein ${weekdayName(HEILIGABEND) === weekdayName(SILVESTER) ? weekdayName(HEILIGABEND) : `${weekdayName(HEILIGABEND)} bzw. ${weekdayName(SILVESTER)}`}. Viele Tarifverträge und Betriebe geben sie ganz oder halb frei. Für den Jahreswechsel ${YEAR}/${String(YEAR + 1).slice(2)} heißt das: Statt ${vacationDat(B_JW_NEXT.urlaubstage)} brauchen Sie bei zwei halben freien Tagen ${formatNumber(JW_HALF, 1)}, bei zwei ganzen ${formatNumber(JW_FULL, 1)}. Die Weihnachtsfeiertage selbst liegen ${YEAR} auf ${weekdayName(WEIHNACHTEN_1)} und ${weekdayName(WEIHNACHTEN_2)}.`,
        'Ostersonntag und Pfingstsonntag sind in Brandenburg ausdrücklich gesetzliche Feiertage. Da sie immer auf einen Sonntag fallen, ändern sie an den Arbeitstagen nichts. Der Rechner führt sie nicht auf.',
      ],
    },
  ],
  workedExample: {
    title: `Rechenbeispiel: Pfingsten bis Fronleichnam ${YEAR} in ${EX_STATE}`,
    scenario: `Eine Angestellte in ${EX_STATE} arbeitet montags bis freitags und möchte ${YEAR} vom Pfingstwochenende bis zum Wochenende nach Fronleichnam frei haben.`,
    formula: 'Benötigte Urlaubstage = Tage Mo–Fr im Zeitraum − Feiertage, die auf Mo–Fr fallen',
    steps: [
      {
        label: 'Schritt 1: Zeitraum festlegen',
        calculation: `${range(EX.start, EX.end)} = ${EX.freieTage} Kalendertage`,
        note: 'Beginn und Ende sind jeweils ein Wochenende, damit keine angebrochenen Arbeitswochen entstehen.',
      },
      {
        label: 'Schritt 2: Tage von Montag bis Freitag zählen',
        calculation: `${EX.wochentage} Tage von Montag bis Freitag`,
      },
      {
        label: 'Schritt 3: Feiertage abziehen',
        calculation: `${EX.wochentage} − ${EX.feiertageWerktags} = ${vacation(EX.urlaubstage)}`,
        note: `Feiertage im Zeitraum: ${joinNames(EX_HOLIDAYS)}.`,
      },
      {
        label: 'Schritt 4: Ergebnis einordnen',
        calculation: `${EX.freieTage} freie Tage ÷ ${vacation(EX.urlaubstage)} = ${ratio(EX)} freie Tage je Urlaubstag`,
        note: `In einem Land ohne Fronleichnam kostet derselbe Zeitraum ${vacation(PF_FL_OTHERS.urlaubstage)}.`,
      },
    ],
    resultSummary: `Mit ${vacationDat(EX.urlaubstage)} ist die Angestellte ${EX.freieTage} Tage am Stück frei. Ohne die beiden Feiertage wären es ${vacation(EX.wochentage)}. Den Zeitraum können Sie im Arbeitstage-Rechner mit Bundesland ${EX_STATE} nachrechnen.`,
  },
  commonMistakes: [
    {
      mistake: 'Die Brückentage nach dem Wohnort planen.',
      correction: 'Es gelten die Feiertage am Arbeitsort. Wer über eine Landesgrenze pendelt, sollte die Tabellen für das Bundesland des Betriebs nutzen.',
    },
    {
      mistake: 'Heiligabend und Silvester als freie Tage voraussetzen.',
      correction: `Beide sind ${YEAR} normale Arbeitstage am ${weekdayName(HEILIGABEND)}. Ob Sie frei haben, steht im Arbeits- oder Tarifvertrag. Sonst kostet jeder der beiden Tage einen vollen Urlaubstag.`,
    },
    {
      mistake: 'Bei Teilzeit die Urlaubstage für eine Brücke wie bei Vollzeit zählen.',
      correction: 'Sie brauchen nur Urlaub für Tage, an denen Sie laut Vertrag arbeiten würden. Wer freitags ohnehin frei hat, bekommt das lange Wochenende nach Christi Himmelfahrt ohne Urlaubstag.',
    },
  ],
  faqs: [
    {
      question: `Wie viele Arbeitstage hat ${YEAR}?`,
      answer: `Bei einer Fünf-Tage-Woche je nach Bundesland ${MIN_WD} bis ${MAX_WD}. Von den ${WEEKDAYS_YEAR} Tagen von Montag bis Freitag werden die Feiertage abgezogen, die nicht auf ein Wochenende fallen. Die wenigsten Arbeitstage (${MIN_WD}) haben ${MIN_STATES}, die meisten (${MAX_WD}) ${MAX_STATES}.`,
    },
    {
      question: `Gibt es ${YEAR} einen Ausgleich für die Feiertage am Wochenende?`,
      answer: `Nein. Anders als zum Beispiel in Großbritannien kennt das deutsche Recht keinen Ersatz-Feiertag am Montag. ${joinNames(NATIONAL_WEEKEND.map(([, n]) => n))} fallen ${YEAR} damit für alle, die am Wochenende nicht arbeiten, ersatzlos weg.`,
    },
    {
      question: `Welcher Brückentag lohnt sich ${YEAR} am meisten?`,
      answer: `Der Freitag nach Christi Himmelfahrt, ${dayMonth(shift(HIMMELFAHRT, 1))}: ${bridgeResult(B_HIMMELFAHRT)}. In ${statesLabel(B_FRONLEICHNAM.states)} gilt dasselbe für den Freitag nach Fronleichnam, ${dayMonth(shift(FRONLEICHNAM.key, 1))}. Für längere Reisen ist Ostern günstig: ${bridgeResult(B_OSTERN)}.`,
    },
    {
      question: `Wann ist Ostern ${YEAR}?`,
      answer: `Ostersonntag ist der ${fullDate(EASTER)}. Karfreitag ist damit der ${dayMonth(KARFREITAG)}, Ostermontag der ${dayMonth(OSTERMONTAG)}. Christi Himmelfahrt folgt am ${dayMonth(HIMMELFAHRT)}, Pfingstmontag am ${dayMonth(PFINGSTMONTAG)}.`,
    },
    {
      question: 'Bekomme ich für Feiertage meinen Lohn?',
      answer: 'Ja, wenn die Arbeit wegen des Feiertags ausfällt. Nach § 2 Entgeltfortzahlungsgesetz zahlt der Arbeitgeber den Lohn, den Sie ohne den Feiertag verdient hätten. Fällt der Feiertag auf einen Tag, an dem Sie ohnehin nicht arbeiten, gibt es weder zusätzlichen Lohn noch einen freien Ersatztag.',
    },
    {
      question: `Fällt der Tag der Arbeit ${YEAR} auf ein Wochenende?`,
      answer: `Ja, der ${dayMonth(TAG_DER_ARBEIT)} ist ${YEAR} ein ${weekdayName(TAG_DER_ARBEIT)}, der Tag der Deutschen Einheit (${dayMonth(EINHEIT)}) ein ${weekdayName(EINHEIT)}. Beide bringen ${YEAR} keinen zusätzlichen freien Tag.`,
    },
  ],
  officialSources: [
    {
      title: 'Art. 2 Abs. 2 Einigungsvertrag',
      citation: 'Der 3. Oktober als Tag der Deutschen Einheit gesetzlicher Feiertag',
      url: 'https://www.gesetze-im-internet.de/einigvtr/art_2.html',
    },
    {
      title: 'Art. 1 Bayerisches Feiertagsgesetz (FTG)',
      citation: 'Gesetzliche Feiertage in Bayern, Mariä Himmelfahrt in Gemeinden mit überwiegend katholischer Bevölkerung, Friedensfest in Augsburg',
      url: 'https://www.gesetze-bayern.de/Content/Document/BayFTG-1',
    },
    {
      title: '§ 2 EFZG',
      citation: 'Entgeltzahlung an Feiertagen',
      url: 'https://www.gesetze-im-internet.de/entgfg/__2.html',
    },
    {
      title: '§ 7 BUrlG',
      citation: 'Zeitpunkt, Übertragbarkeit und Abgeltung des Urlaubs',
      url: 'https://www.gesetze-im-internet.de/burlg/__7.html',
    },
  ],
  relatedArticleSlugs: ['werktage-arbeitstage-unterschied', 'pendelkosten-monat-berechnen'],
};
