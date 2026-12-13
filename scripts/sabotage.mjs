// Run on a clean copy. Never count a broken baseline, crash or syntax error as a detection.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const R = "README.md", C = "scripts/readme-checks.mjs", H = "assets/header.svg", P = "assets/projects.svg";
const cases = [
  // The complete project catalogue, CORE skills and dated facts still match the public snapshot.
  ["remove project row broen", R, /^- \*\*\[broen\].*\n/m, ""],
  ["duplicate project", R, /^- \*\*\[broen\].*$/m, "$&\n$&"],
  ["add fake project", R, "## Projects\n", "$&\n- **[Skynet](https://1r6.dev/projects/skynet)** · x, y\n"],
  ["drop catalogue emphasis", R, "- **[broen](https://1r6.dev/projects/broen)**", "- [broen](https://1r6.dev/projects/broen)"],
  ["wrong project link", R, "projects/broen)", "projects/bron)"],
  ["wrong project name", R, "[broen]", "[bron]"],
  ["reword project tagline", R, "Rust + Python ML Pipeline", "Rust ML Pipeline"],
  ["foreign tool in project row", R, "Python, LightGBM", "Python, Kubernetes"],
  ["repeat a project tool", R, "Python, LightGBM", "Python, Python"],
  ["too few tools", R, "Python, LightGBM, Rust, ONNX Runtime", "Python"],
  ["too many tools", R, "Rust, ONNX Runtime", "Rust, ONNX Runtime, MLOps"],
  ["non-core skill", R, "**DevOps** · Docker", "$&, Vue"],
  ["missing core skill", R, ", Scrum", ""],
  ["extra About Me line", R, "- Road cycling", "- An unsupported claim\n- Road cycling"],
  ["reworded About Me line", R, "2 years at elite level", "5 years at elite level"],
  ["stale claim", R, "## About Me", "Starting a BSc in autumn 2026.\n\n$&"],
  ["drop full write-ups link", R, "[All projects](https://1r6.dev/projects)", "All projects"],

  // Functional links, local graphics, accessible alternatives and Throughline identity.
  ["wrong name alternative", R, "![Lukas Ryborg Dreier]", "![Lukas]"],
  ["empty project alternative", R, "![Explore all projects on 1r6.dev]", "![]"],
  ["missing mail link", R, "[contact@1r6.dev](mailto:contact@1r6.dev)", "Email"],
  ["wrong contact page", R, "[Contact](https://1r6.dev/contact)", "[Contact](https://1r6.dev)"],
  ["wrong LinkedIn address", R, "lukas-ryborg-dreier-", "other-"],
  ["unlisted project outside catalogue", R, "## About Me", "[Extra](https://1r6.dev/projects/missing)\n\n$&"],
  ["remote profile image", R, "assets/header.svg", "https://example.invalid/header.svg"],
  ["tracking pixel", R, "## About Me", '<img src="https://example.invalid/pixel">\n$&'],
  ["reference badge", R, "## About Me", "![views][counter]\n\n[counter]: https://example.invalid/views\n\n$&"],
  ["SVG script", H, "</svg>", "<script/>$&"],
  ["SVG event", H, "<svg ", '<svg onload="alert(1)" '],
  ["SVG remote reference", P, 'href="#wheel"', 'href="https://example.invalid/wheel"'],
  ["dangling local reference", P, 'href="#wheel"', 'href="#missing"'],
  ["missing viewBox", H, / viewBox="[^"]*"/, ""],
  ["remove white paper", P, 'fill="#FFFFFF"', 'fill="none"'],
  ["lose an initial", H, '<path fill="#CF2F14"', '<path fill="#111111"'],
  ["alter the source mark", H, 'id="mark" fill="#CF2F14" d="M12', 'id="mark" fill="#CF2F14" d="M18'],
  ["missing drawing", P, 'id="motorbay"', 'id="missing"'],
  ["invent a role", R, "help build Better Airport", "own Better Airport"],
  ["link Motorbay to the portfolio", R, "projects/apprenticeship-fullstack-system", "projects/1r6-portfolio"],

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
