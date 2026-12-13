// Run on a clean copy. Never count a broken baseline, crash or syntax error as a detection.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const R = "README.md", C = "scripts/readme-checks.mjs", H = "assets/header.svg";
const cases = [
  // Protect the short profile against accidental reintroduction of project sections.
  ["restore selected projects", R, "## About Me", "## Selected projects\n\n$&"],
  ["restore visible tooling row", R, "## About Me", "**Tooling** · Git, GitHub\n\n$&"],
  ["restore hidden details", R, "## About Me", "<details><summary>More</summary>Info</details>\n\n$&"],
  ["append hidden stack", R, /\n$/, "\n<details><summary>Tech Stack</summary>Tools</details>\n"],
  ["restore project image", R, "## About Me", "![Projects](assets/projects.svg)\n\n$&"],
  ["restore featured link", R, "## About Me", "[Motorbay](https://1r6.dev/projects/apprenticeship-fullstack-system)\n\n$&"],
  ["extra About Me line", R, "- Road cycling", "- An unsupported claim\n- Road cycling"],
  ["reworded About Me line", R, "2 years at elite level", "5 years at elite level"],
  ["stale claim", R, "## About Me", "Starting a BSc in autumn 2026.\n\n$&"],

  // Functional links, local graphics, accessible alternatives and Throughline identity.
  ["lose visit link", R, "[Visit 1r6.dev](https://1r6.dev)", "1r6.dev"],
  ["wrong name alternative", R, "![Lukas Ryborg Dreier]", "![Lukas]"],
  ["missing mail link", R, "[contact@1r6.dev](mailto:contact@1r6.dev)", "Email"],
  ["wrong LinkedIn address", R, "lukas-ryborg-dreier-", "other-"],
  ["remote profile image", R, "assets/header.svg", "https://example.invalid/header.svg"],
  ["tracking pixel", R, "## About Me", '<img src="https://example.invalid/pixel">\n$&'],
  ["reference badge", R, "## About Me", "![views][counter]\n\n[counter]: https://example.invalid/views\n\n$&"],
  ["SVG script", H, "</svg>", "<script/>$&"],
  ["SVG event", H, "<svg ", '<svg onload="alert(1)" '],
  ["SVG remote reference", H, 'href="#wheel"', 'href="https://example.invalid/wheel"'],
  ["dangling local reference", H, 'href="#wheel"', 'href="#missing"'],
  ["missing viewBox", H, / viewBox="[^"]*"/, ""],
  ["remove white paper", H, 'fill="#FFFFFF"', 'fill="none"'],
  ["lose an initial", H, '<path fill="#CF2F14"', '<path fill="#111111"'],
  ["alter the source mark", H, 'id="mark" fill="#CF2F14" d="M12', 'id="mark" fill="#CF2F14" d="M18'],
  ["missing drawing", H, 'id="bike"', 'id="missing"'],
  ["invent a role", R, "help build Better Airport", "own Better Airport"],

  // Mutate the checkers too. A permanently green helper must not pass its unit tests.
  ["missingProjects returns []", C, "export function missingProjects(readme, fixture) {", "$&\n  return [];"],
  ["missingProjects ignores link", C, "r.slug === p.slug && r.name === p.name", "r.name === p.name"],
  ["unknownProjects returns []", C, "export function unknownProjects(readme, fixture) {", "$&\n  return [];"],
  ["unknownProjects matches slug only", C, "p.slug === r.slug && p.name === r.name", "p.slug === r.slug"],
  ["ignore malformed rows", C, "return readmeProjects(readme)\n", "$&    .filter((r) => r.slug)\n"],
  ["projectRowProblems returns []", C, "export function projectRowProblems(readme, fixture) {", "$&\n  return [];"],
  ["tagline check removed", C, "r.tagline !== p.tagline", "false"],
  ["tool ownership removed", C, "!p.skills.includes(tool)", "false"],
  ["tool lower bound removed", C, "r.tools.length < 2 || ", ""],
  ["tool upper bound removed", C, " || r.tools.length > 4", ""],
  ["tool uniqueness ignored", C, " || new Set(r.tools).size !== r.tools.length", ""],
  ["stackDiff returns null", C, "export function stackDiff(readme, fixture) {", "$&\n  return null;"],
  ["stackDiff ignores level", C, '(s) => s.level === "CORE"', "(s) => s"],
  ["aboutLines returns null", C, "export function aboutLines(readme) {", "$&\n  return null;"],
  ["staleFutureClaims returns []", C, "export function staleFutureClaims(readme, today = new Date()) {", "$&\n  return [];"],
  ["date comparison flipped", C, "<= today", "> today"],
  ["season month ignored", C, "else if (when in SEASON_END)", "else if (false)"],
  ["season month forced late", C, "SEASON_END[when] - 3", "11"],
];

function suite() {
  const result = spawnSync(process.execPath, ["--test", "--test-reporter=tap"], { encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.signal) throw new Error(`Test process killed by ${result.signal}`);
  return result;
}

const baseline = suite();
if (baseline.status !== 0) throw new Error(`Broken baseline:\n${baseline.stdout}${baseline.stderr}`);
const unproven = new Set([...baseline.stdout.matchAll(/^ok \d+ - (.+)$/gm)].map((m) => m[1]));
if (!unproven.size) throw new Error("No tests found");
let survived = 0;
for (const [name, file, from, to] of cases) {
  const orig = readFileSync(file, "utf8");
  const mutated = orig.replace(from, to);
  if (mutated === orig) throw new Error(`sabotage did not apply: ${name}`);
  try {
    writeFileSync(file, mutated);
    const { status, stdout, stderr } = suite();
    const failing = [...stdout.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1]);
    if (status !== 0 && (!failing.length || !stdout.includes("ERR_ASSERTION"))) {
      throw new Error(`Unexpected failure for ${name}:\n${stdout}${stderr}`);
    }
    if (!status) survived++;
    for (const test of failing) unproven.delete(test);
    console.log(`| ${name} | ${status ? "DETECTED" : "SURVIVED"} | ${failing.join(", ")} |`);
  } finally {
    writeFileSync(file, orig);
  }
}
if (unproven.size) console.error("Tests never triggered:", [...unproven]);
if (survived || unproven.size) process.exitCode = 1;
