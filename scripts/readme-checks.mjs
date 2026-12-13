// Pure checks shared by test/readme.test.mjs and scripts/sabotage.mjs.

export function section(readme, title) {
  const re = new RegExp(`^## ${title}\\s*$([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m");
  return readme.match(re)?.[1] ?? "";
}

const PROJ = /^- \[([^\]]+)\]\(https:\/\/1r6\.dev\/projects\/([\w-]+)\)$/;

/** Each project is a link, optional site tagline, then its tools. Keep malformed rows visible. */
export function readmeProjects(readme) {
  return section(readme, "Projects").trim().split(/\r?\n/).filter(Boolean).map((row) => {
    const [link, ...fields] = row.split(" · ");
    const [, name, slug] = link.replace(/^- \*\*(.+)\*\*$/, "- $1").match(PROJ) ?? [];
    const tools = fields.pop()?.split(", ") ?? [];
    return { slug, name, tagline: fields.join(" · ") || null, tools };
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

/** Keep the same 2 to 4 tools per project, without third-party images. */
export function projectRowProblems(readme, fixture) {
  const out = [];
  for (const r of readmeProjects(readme)) {
    const p = fixture.projects.find((x) => x.slug === r.slug);
    if (!p) continue;
    if (r.tagline !== p.tagline) out.push(`${p.name}: tagline`);
    if (r.tools.length < 2 || r.tools.length > 4 || new Set(r.tools).size !== r.tools.length) out.push(`${p.name}: tool count`);
    for (const tool of r.tools) if (!p.skills.includes(tool)) out.push(`${p.name}: tool ${tool}`);
  }
  return out;
}

/** Text lists must still equal the portfolio's CORE skills, per category. */
export function stackDiff(readme, fixture) {
  const sec = section(readme, "Tech Stack");
  const got = sec.trim().split(/\r?\n/).filter((line) => line && line !== "</details>").map((line) => {
    const [, label, skills] = line.match(/^\*\*(.+?)\*\* · (.+)$/) ?? [];
    return [label, skills?.split(", ")];
  });
  const want = [];
  for (const g of fixture.skills) {
    const core = g.skills.filter((s) => s.level === "CORE").map((s) => s.name);
    if (core.length) want.push([g.label, core]);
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
