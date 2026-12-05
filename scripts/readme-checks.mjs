// Pure checks so the test and the sabotage script share one implementation.

/** Bold names in the "## Projects" section list, e.g. "- **broen** - ...". */
export function readmeProjectNames(readme) {
  const m = readme.match(/^## Projects\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m);
  if (!m) return [];
  return [...m[1].matchAll(/^\s*[-*]\s+(?:\[)?\*\*(.+?)\*\*/gm)].map((x) => x[1].trim());
}

export function missingProjects(readme, fixture) {
  const names = readmeProjectNames(readme).map((n) => n.toLowerCase());
  return fixture.projects.filter((p) => !names.includes(p.name.toLowerCase())).map((p) => p.name);
}

export function unknownProjects(readme, fixture) {
  const known = fixture.projects.map((p) => p.name.toLowerCase());
  return readmeProjectNames(readme).filter((n) => !known.includes(n.toLowerCase()));
}

const SEASON_END = { spring: 5, summer: 8, autumn: 11, fall: 11, winter: 12 };
const MONTHS = ["january", "february", "march", "april", "may", "june", "july",
  "august", "september", "october", "november", "december"];

/** Future-tense phrases pointing at a period that has already started. */
export function staleFutureClaims(readme, today = new Date()) {
  const re = /\b(starting|will start|will begin|begins|beginning|upcoming|from|in)\b[^\n.]*?\b(?:(spring|summer|autumn|fall|winter|january|february|march|april|may|june|july|august|september|october|november|december)\s+)?(20\d\d)\b/gi;
  const futureWord = /\b(starting|will|begins|beginning|upcoming)\b/i;
  const out = [];
  for (const line of readme.split("\n")) {
    if (!futureWord.test(line)) continue;
    for (const m of line.matchAll(re)) {
      const year = Number(m[3]);
      const when = (m[2] || "").toLowerCase();
      // Month the claimed period starts (0-based); a year alone means January.
      let month = 0;
      if (MONTHS.includes(when)) month = MONTHS.indexOf(when);
      else if (when in SEASON_END) month = SEASON_END[when] - 3;
      if (new Date(Date.UTC(year, month, 1)) <= today) out.push(line.trim());
    }
  }
  return [...new Set(out)];
}
