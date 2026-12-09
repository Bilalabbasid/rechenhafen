/**
 * Calculators hidden from Google only (owner decision, 9 Dec 2026).
 *
 * Why: since 23 Oct 2026 Google shows the whole domain for almost nothing (22 impressions in the
 * 28 days to 7 Dec), and it keeps dropping pages from its index without recrawling them. Google
 * rates a site by its overall quality, so these 116 low-demand pages are taken out of what Google
 * evaluates. Together they brought 1940 of about 28,800 Google impressions (23 Sep – 4 Dec 2026).
 *
 * Bing is unaffected: these pages send `<meta name="googlebot" content="noindex, follow">` while the
 * general `robots` tag stays "index, follow", which Bing follows. An earlier noindex for all search
 * engines (5–11 Nov) cut Bing impressions from about 980 to 270 a day and was reverted, so this one
 * deliberately addresses Google only. The pages stay live, linked and in the sitemap.
 *
 * Kept visible for Google (not in this list): every calculator with at least 1 click or 50 impressions
 * in that window (impressions from redirected old URLs credited to the target), the priority list in
 * indexable-calculators.ts, and every calculator a Ratgeber article links to.
 *
 * To show a page to Google again, delete its line.
 */
export const GOOGLE_NOINDEX_CALCULATORS: ReadonlySet<string> = new Set([
  'altersunterschied', // 34 impr.
  'aushub-erdarbeiten-rechner', // 29 impr.
  'backform-umrechner', // 23 impr.
  'blutdruck-klassifikation-rechner', // 15 impr.
  'bogenmass-grad-rechner', // 2 impr.
  'bremsweg-rechner', // 8 impr.
  'brennholz-raummeter-rechner', // 36 impr.
  'brot-backen-baeckermass-rechner', // 4 impr.
  'bruchrechner', // 1 impr.
  'cashflow-rechner', // 32 impr.
  'churn-rate-rechner', // 15 impr.
  'cocktail-alkoholgehalt-rechner', // 30 impr.
  'daten-speicher-umrechner', // 4 impr.
  'deckungsbeitrag-rechner', // 35 impr.
  'depotgebuehren-rechner', // 10 impr.
  'dezimal-in-bruch-rechner', // 33 impr.
  'dichte-umrechner', // 11 impr.
  'dienstaufwandsentschaedigung-rechner', // 8 impr.
  'dienstjubilaeum-steuerfrei-rechner', // 8 impr.
  'dispozins-rechner', // 18 impr.
  'dividendenrendite-rechner', // 4 impr.
  'drainage-gefaelle-rechner', // 12 impr.
  'drehmoment-umrechner', // 7 impr.
  'dreisatzrechner', // 27 impr.
  'effektivzins-kredit-rechner', // 48 impr.
  'ehegattensplitting-rechner', // 0 impr.
  'ehegattenunterhalt-trennungsunterhalt-rechner', // 31 impr.
  'energie-arbeit-umrechner', // 29 impr.
  'energieeffizienzklasse-rechner', // 10 impr.
  'erbbaurecht-erbbauzins-rechner', // 6 impr.
  'erstausstattung-baby-rechner', // 44 impr.
  'fassadenfarbe-rechner', // 40 impr.
  'festgeld-rechner', // 20 impr.
  'finanzielle-freiheit-rechner', // 21 impr.
  'fleisch-kerntemperatur-garzeit-rechner', // 9 impr.
  'forward-darlehen-rechner', // 16 impr.
  'freistellungsauftrag-rechner', // 46 impr.
  'fundament-rechner', // 5 impr.
  'gehaltserhoehung-rechner', // 4 impr.
  'hausgeld-rechner', // 11 impr.
  'hohlzylinder-rohr-rechner', // 19 impr.
  'holz-balken-durchbiegung-rechner', // 45 impr.
  'indexmiete-rechner', // 0 impr.
  'inflationsrechner', // 15 impr.
  'intervallfasten-16-8-rechner', // 15 impr.
  'jahresgehalt-in-monatsgehalt-rechner', // 22 impr.
  'kaffee-wasser-verhaeltnis-rechner', // 7 impr.
  'kalorien-rezept-rechner', // 29 impr.
  'kegel-volumen-rechner', // 1 impr.
  'kinderkrankentage-kinderkrankengeld-rechner', // 21 impr.
  'koffein-halbwertszeit-rechner', // 12 impr.
  'kreissegment-rechner', // 4 impr.
  'kuehlschrank-haltbarkeit-rechner', // 8 impr.
  'kugel-oberflaeche-rechner', // 7 impr.
  'kurzarbeitergeld-rechner', // 1 impr.
  'laengen-umrechner', // 46 impr.
  'lagerumschlagshaeufigkeit-rechner', // 37 impr.
  'leasingfaktor-rechner', // 1 impr.
  'led-ersparnis-rechner', // 37 impr.
  'liquiditaetsgrad-rechner', // 19 impr.
  'maklerprovision-rechner', // 25 impr.
  'makronaehrstoff-verteilung-rechner', // 41 impr.
  'marge-rechner', // 0 impr.
  'mietkaution-zinsen-rechner', // 33 impr.
  'mietminderung-rechner', // 4 impr.
  'mietrendite-brutto-netto-rechner', // 29 impr.
  'minijob-stunden-rechner', // 0 impr.
  'motorrad-unterhaltskosten-rechner', // 10 impr.
  'mutterschaftsgeld-rechner', // 7 impr.
  'mwst-rechner', // 1 impr.
  'nachtzuschlag-sonntagszuschlag-rechner', // 24 impr.
  'ohmsches-gesetz-rechner', // 1 impr.
  'one-rep-max-rechner', // 1 impr.
  'papierformat-din-rechner', // 41 impr.
  'parallelogramm-rechner', // 9 impr.
  'perzentil-rechner', // 5 impr.
  'pfaendungsrechner', // 0 impr.
  'portionsrechner', // 28 impr.
  'pq-formel-rechner', // 0 impr.
  'proteinbedarf-sportler-rechner', // 16 impr.
  'prozentualer-unterschied-rechner', // 31 impr.
  'putz-rechner', // 25 impr.
  'pythagoras-rechner', // 0 impr.
  'quader-volumen-rechner', // 0 impr.
  'quadratmeterpreis-rechner', // 1 impr.
  'rabattrechner', // 34 impr.
  'rechteckrechner', // 39 impr.
  'reifen-abrollumfang-rechner', // 48 impr.
  'renditerechner', // 20 impr.
  'renteneintritt-rechner', // 8 impr.
  'rentenluecke-rechner', // 1 impr.
  'sauerteig-anstellgut-rechner', // 18 impr.
  'schaltjahr-rechner', // 7 impr.
  'schokolade-temperieren-rechner', // 19 impr.
  'schulbedarfspaket-bu-t-rechner', // 13 impr.
  'sechseck-polygon-rechner', // 27 impr.
  'skonto-jahreszins-rechner', // 1 impr.
  'staffelmiete-rechner', // 15 impr.
  'standardabweichung-rechner', // 3 impr.
  'tage-bis-geburtstag', // 48 impr.
  'tagesgeld-rechner', // 1 impr.
  'tee-ziehzeit-temperatur-rechner', // 8 impr.
  'temperatur-umrechner', // 0 impr.
  'thesaurierend-vs-ausschuettend-rechner', // 6 impr.
  'thg-quote-rechner', // 9 impr.
  'trapez-flaeche-rechner', // 11 impr.
  'trockenbau-gipskarton-rechner', // 37 impr.
  'ueberstunden-auszahlung-rechner', // 16 impr.
  'untermiete-rechner', // 9 impr.
  'urlaubsabgeltung-rechner', // 9 impr.
  'vermoegenswirksame-leistungen-rechner', // 20 impr.
  'vorfaelligkeitsentschaedigung-baufinanzierung-rechner', // 29 impr.
  'wahrscheinlichkeit-wuerfel-muenze-rechner', // 17 impr.
  'wochenrechner', // 18 impr.
  'zaun-pfosten-rechner', // 16 impr.
  'zeit-umrechner', // 9 impr.
]);

export function isHiddenFromGoogle(slug: string): boolean {
  return GOOGLE_NOINDEX_CALCULATORS.has(slug);
}
