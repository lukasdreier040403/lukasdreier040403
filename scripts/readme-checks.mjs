// Pure checks shared by test/readme.test.mjs and scripts/sabotage.mjs.

export function section(readme, title) {
  const re = new RegExp(`^## ${title}\\s*$([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m");
  return readme.match(re)?.[1] ?? "";
}

const PROJ = /<a href="https:\/\/1r6\.dev\/projects\/([^"]+)"><b>(.+?)<\/b><\/a>/;

/** Rows of the Projects table: slug, name, and the badge alts in that row. */
export function readmeProjects(readme) {
  return section(readme, "Projects").split("<tr>").slice(1).map((row) => {
    const m = row.match(PROJ) ?? [];
    const alts = [...row.matchAll(/<img [^>]*alt="([^"]*)"/g)].map((x) => x[1]);
    return { slug: m[1], name: m[2], row, badges: alts };
  });
}

/** Portfolio projects with no README row whose name and link both match. */
export function missingProjects(readme, fixture) {
  const rows = readmeProjects(readme);
  return fixture.projects
    .filter((p) => !rows.some((r) => r.slug === p.slug && r.name === p.name))
    .map((p) => p.name);
}

/** README rows naming or linking a project the portfolio lacks. */
export function unknownProjects(readme, fixture) {
  return readmeProjects(readme)
    .filter((r) => !fixture.projects.some((p) => p.slug === r.slug && p.name === r.name))
    .map((r) => r.name ?? r.slug ?? "(row without project link)");
}

/** Projects whose row lacks the tagline or has badges outside its stack. */
export function projectRowProblems(readme, fixture) {
  const out = [];
  for (const r of readmeProjects(readme)) {
    const p = fixture.projects.find((x) => x.slug === r.slug);
    if (!p) continue;
    if (p.tagline && !r.row.includes(`<td>${p.tagline}</td>`)) out.push(`${p.name}: tagline`);
    if (r.badges.length < 2 || r.badges.length > 4) out.push(`${p.name}: badge count`);
    for (const b of r.badges) if (!p.skills.includes(b)) out.push(`${p.name}: badge ${b}`);
  }
  return out;
}

/** Tech Stack badges must equal the portfolio's CORE skills, per category. */
export function stackDiff(readme, fixture) {
  const sec = section(readme, "Tech Stack");
  const got = {};
  for (const part of sec.split(/^\*\*(.+?)\*\*\s*$/m).slice(1).reduce((a, x, i, arr) => (i % 2 ? a : [...a, [x, arr[i + 1]]]), []))
    got[part[0]] = [...part[1].matchAll(/alt="([^"]*)"/g)].map((x) => x[1]);
  const want = {};
  for (const g of fixture.skills) {
    const core = g.skills.filter((s) => s.level === "CORE").map((s) => s.name);
    if (core.length) want[g.label] = core;
  }
  return JSON.stringify(got) === JSON.stringify(want) ? null : { got, want };
}

/** About Me lines, built verbatim from the fixture. */
export function expectedAbout(fixture) {
  const e = fixture.experience[0], d = fixture.education[0];
  return [
    `- **${e.role}** · ${e.org} · ${e.startDate.slice(0, 7)} to present`,
    `- **${d.degree}** · ${d.institution} · ${d.startDate.slice(0, 7)} to ${d.endDate.slice(0, 7)}`,
    `- ${fixture.interests[0]}`,
  ];
}

export function aboutLines(readme) {
  return section(readme, "About Me").split("\n").filter((l) => /^\s*[-*] /.test(l)).map((l) => l.trim());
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

/** Decode a shields.io static badge label from its URL path. */
export function shieldsLabel(src) {
  const m = src.match(/img\.shields\.io\/badge\/([^?"]*)/);
  if (!m) return null;
  const parts = m[1].match(/^((?:[^-]|--)*)-([^-]+)$/);
  if (!parts) return null;
  return decodeURIComponent(parts[1])
    .replace(/__/g, "\0").replace(/_/g, " ").replace(/\0/g, "_").replace(/--/g, "-");
}

/** shields.io badges whose rendered label differs from their alt text. */
export function badgeLabelMismatches(readme) {
  const out = [];
  for (const m of readme.matchAll(/<img src="([^"]*img\.shields\.io\/badge\/[^"]*)" alt="([^"]*)"/g)) {
    const label = shieldsLabel(m[1]);
    if (label !== m[2]) out.push(`${m[2]} != ${label}`);
  }
  return out;
}
