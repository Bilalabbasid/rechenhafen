/**
 * Ermittelt für jede Rechnerseite das Datum der letzten inhaltlichen Änderung aus der Git-Historie
 * und schreibt es nach src/data/seo/page-content-dates.ts.
 *
 * Warum: Die Sitemap meldete für alle Seiten mit Zusatzinhalt dasselbe feste Datum. Google wertet
 * <lastmod> nur aus, wenn es zuverlässig ist. Mit echten Daten sieht Google, welche Seiten sich
 * wirklich geändert haben, und crawlt diese zuerst.
 *
 * Vorgehen: Für jeden Commit, der Dateien unter src/data/calculators geändert hat, werden die
 * geänderten Zeilen der Rechnerseite zugeordnet, in deren Block sie stehen:
 * - page-content/*.ts: Block beginnt mit `  'slug': {`
 * - Rechnerdefinitionen: nächste vorangehende Zeile `slug: '…'`
 * Zeilen außerhalb eines Blocks (Imports, gemeinsame Hilfsfunktionen) zählen nicht.
 *
 * Aufruf nach dem Commit der Inhaltsänderung: npm run content-dates, dann das Ergebnis committen.
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const SINCE = '2026-09-01';
const ROOT = 'src/data/calculators';
const SKIP = new Set([`${ROOT}/index.ts`, `${ROOT}/enrichment.ts`, `${ROOT}/page-content/index.ts`]);
const OUT = 'src/data/seo/page-content-dates.ts';

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

const OVERLAY_KEY = /^ {2}'([a-z0-9-]+)': \{/;
const SLUG_LINE = /^\s+slug: '([a-z0-9-]+)',?\s*$/;

function slugAt(lines: string[], lineNo: number, overlay: boolean): string | undefined {
  for (let i = Math.min(lineNo, lines.length) - 1; i >= 0; i--) {
    const m = (overlay ? OVERLAY_KEY : SLUG_LINE).exec(lines[i]);
    if (m) return m[1];
    // Ende des Objekts der Hauptebene: Zeile davor gehört zu keinem Rechner
    if (overlay && /^\};?\s*$/.test(lines[i])) return undefined;
  }
  return undefined;
}

const dates = new Map<string, string>();
const commits = git('log', `--since=${SINCE}`, '--format=%H %cs', '--', ROOT).trim().split('\n').filter(Boolean);

for (const row of commits) {
  const [sha, date] = row.split(' ');
  const files = git('show', '--format=', '--name-only', '--diff-filter=AM', sha, '--', ROOT)
    .trim()
    .split('\n')
    .filter((f) => f.endsWith('.ts') && !SKIP.has(f));
  for (const file of files) {
    const overlay = file.includes('/page-content/');
    const lines = git('show', `${sha}:${file}`).split(/\r?\n/);
    const diff = git('show', '--format=', '-U0', sha, '--', file);
    for (const m of diff.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) {
      const start = Number(m[1]);
      const count = m[2] === undefined ? 1 : Number(m[2]);
      const touched = count === 0 ? [start] : Array.from({ length: count }, (_, k) => start + k);
      for (const n of touched) {
        const slug = slugAt(lines, n, overlay);
        if (slug && (!dates.has(slug) || dates.get(slug)! < date)) dates.set(slug, date);
      }
    }
  }
}

const body = [...dates.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([slug, date]) => `  '${slug}': '${date}',`)
  .join('\n');

writeFileSync(
  OUT,
  `// Automatisch erzeugt von scripts/page-content-dates.ts (npm run content-dates). Nicht von Hand ändern.\n` +
    `// Datum der letzten inhaltlichen Änderung je Rechnerseite laut Git-Historie, für <lastmod> und "Aktualisiert am".\n` +
    `export const PAGE_CONTENT_DATES: Record<string, string> = {\n${body}\n};\n`,
);
console.log(`${dates.size} Rechnerseiten, ${commits.length} Commits ausgewertet -> ${OUT}`);
