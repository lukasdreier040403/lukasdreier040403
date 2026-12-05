// Apply each sabotage, run node --test, print DETECTED or SURVIVED, restore.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const R = "README.md", C = "scripts/readme-checks.mjs";
const cases = [
  // README sabotages
  ["remove project row broen", R, /  <tr>\n    <td><a href="https:\/\/1r6\.dev\/projects\/broen">[\s\S]*?<\/tr>\n/, ""],
  ["add fake project row", R, "</table>",
    '  <tr><td><a href="https://1r6.dev/projects/skynet"><b>Skynet</b></a></td><td>x</td><td></td></tr>\n</table>'],
  ["wrong project link", R, "projects/broen\"", "projects/bron\""],
  ["reword project tagline", R, "<td>Rust + Python ML Pipeline</td>", "<td>Rust ML Pipeline</td>"],
  ["foreign badge in project row", R, 'alt="LightGBM" />', 'alt="LightGBM" /> <img src="x" alt="Kubernetes" />'],
  ["non-core badge in Tech Stack", R, 'alt="Docker" />\n\n**Tooling**', 'alt="Docker" /> <img src="x" alt="Vue" />\n\n**Tooling**'],
  ["core badge dropped from Tech Stack", R, / <img src="[^"]*for-the-badge[^"]*" alt="Scrum" \/>/, ""],
  ["extra About Me line", R, "- Road cycling (incl. 2 years at elite level)\n",
    "- Road cycling (incl. 2 years at elite level)\n- Fun fact: learning Mandarin on the side\n"],
  ["reworded About Me line", R, "- Road cycling (incl. 2 years at elite level)", "- Former elite-level cyclist"],
  ["reintroduce stale claim", R, /^Full write-ups/m, "Starting a BSc in autumn 2026.\n\nFull write-ups"],
  ["drop full write-ups link", R, "[1r6.dev/projects](https://1r6.dev/projects)", "1r6.dev/projects"],
  ["shields label changed, alt kept", R, "badge/Python-3776AB", "badge/Pythn-3776AB"],
  // checker sabotages
  ["missingProjects returns []", C, "export function missingProjects(readme, fixture) {",
    "export function missingProjects(readme, fixture) {\n  return [];"],
  ["missingProjects ignores link", C, "r.slug === p.slug && r.name === p.name", "r.name === p.name"],
  ["unknownProjects returns []", C, "export function unknownProjects(readme, fixture) {",
    "export function unknownProjects(readme, fixture) {\n  return [];"],
  ["unknownProjects matches slug only", C, "p.slug === r.slug && p.name === r.name", "p.slug === r.slug"],
  ["badge upper bound removed", C, "|| r.badges.length > 4", ""],
  ["badgeLabelMismatches returns []", C, "export function badgeLabelMismatches(readme) {",
    "export function badgeLabelMismatches(readme) {\n  return [];"],
  ["projectRowProblems returns []", C, "export function projectRowProblems(readme, fixture) {",
    "export function projectRowProblems(readme, fixture) {\n  return [];"],
  ["tagline check removed", C, "if (p.tagline && !r.row", "if (false && !r.row"],
  ["badge stack check removed", C, "if (!p.skills.includes(b))", "if (false)"],
  ["badge count check removed", C, "if (r.badges.length < 2 || r.badges.length > 4)", "if (false)"],
  ["stackDiff returns null", C, "export function stackDiff(readme, fixture) {",
    "export function stackDiff(readme, fixture) {\n  return null;"],
  ["stackDiff ignores level", C, '(s) => s.level === "CORE"', "(s) => s"],
  ["aboutLines returns null", C, "export function aboutLines(readme) {",
    "export function aboutLines(readme) {\n  return null;"],
  ["staleFutureClaims returns []", C, "export function staleFutureClaims(readme, today = new Date()) {",
    "export function staleFutureClaims(readme, today = new Date()) {\n  return [];"],
  ["date comparison flipped", C, "<= today", "> today"],
  ["season month ignored", C, "else if (when in SEASON_END)", "else if (false)"],
  ["season month forced late", C, "SEASON_END[when] - 3", "11"],
];

let survived = 0;
for (const [name, file, from, to] of cases) {
  const orig = readFileSync(file, "utf8");
  const mutated = orig.replace(from, to);
  if (mutated === orig) throw new Error(`sabotage did not apply: ${name}`);
  writeFileSync(file, mutated);
  try {
    const ok = spawnSync(process.execPath, ["--test"], { encoding: "utf8" }).status === 0;
    if (ok) survived++;
    console.log(`| ${name} | ${ok ? "SURVIVED" : "DETECTED"} |`);
  } finally {
    writeFileSync(file, orig);
  }
}
process.exit(survived ? 1 : 0);
