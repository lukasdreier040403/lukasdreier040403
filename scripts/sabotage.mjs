// Apply each sabotage, run node --test, print DETECTED or SURVIVED, restore.
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const R = "README.md", C = "scripts/readme-checks.mjs";
const cases = [
  ["remove project broen", R, /^- \*\*broen\*\*.*\n/m, ""],
  ["add fake project", R, /^Full write-ups/m, "- **Skynet** - fake.\n\nFull write-ups"],
  ["reintroduce stale BSc claim", R, /^- Full-stack background/m,
    "- Starting a **BSc in Machine Learning** in autumn 2026\n- Full-stack background"],
  ["missingProjects returns []", C, "export function missingProjects(readme, fixture) {",
    "export function missingProjects(readme, fixture) {\n  return [];"],
  ["unknownProjects returns []", C, "export function unknownProjects(readme, fixture) {",
    "export function unknownProjects(readme, fixture) {\n  return [];"],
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
