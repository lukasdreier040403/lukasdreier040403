import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aboutLines, badgeLabelMismatches, expectedAbout, missingProjects, projectRowProblems,
  stackDiff, staleFutureClaims, unknownProjects,
} from "../scripts/readme-checks.mjs";

const fx = {
  projects: [
    { slug: "a", name: "alpha", tagline: "Tag A", skills: ["X", "Y", "Z"] },
    { slug: "b", name: "beta", tagline: null, skills: ["X", "Y"] },
  ],
  skills: [
    { label: "One", skills: [{ name: "X", level: "CORE" }, { name: "Q", level: "STRONG" }] },
    { label: "Two", skills: [{ name: "Q2", level: "FAMILIAR" }] },
  ],
  experience: [{ role: "R", org: "O", startDate: "2026-09-15" }],
  education: [{ degree: "D", institution: "I", startDate: "2026-09-01", endDate: "2029-06-30" }],
  interests: ["Cycling"],
};
const row = (slug, name, tag, badges) =>
  `<tr><td><a href="https://1r6.dev/projects/${slug}"><b>${name}</b></a></td><td>${tag}</td>` +
  `<td>${badges.map((b) => `<img src="s" alt="${b}" />`).join(" ")}</td></tr>`;
const md = (...rows) => `# x\n\n## Projects\n\n<table>${rows.join("")}</table>\n\n## Other\n`;
const good = [row("a", "alpha", "Tag A", ["X", "Y"]), row("b", "beta", "", ["X", "Y"])];
const at = (iso) => new Date(iso);

test("missingProjects reports a missing project", () => {
  assert.deepEqual(missingProjects(md(good[0]), fx), ["beta"]);
  assert.deepEqual(missingProjects(md(...good), fx), []);
});

test("missingProjects requires the right link", () => {
  assert.deepEqual(missingProjects(md(good[0], row("wrong", "beta", "", ["X", "Y"])), fx), ["beta"]);
});

test("unknownProjects reports a project the portfolio lacks", () => {
  assert.deepEqual(unknownProjects(md(...good, row("f", "fake", "", ["X", "Y"])), fx), ["fake"]);
  assert.deepEqual(unknownProjects(md(...good), fx), []);
});

test("unknownProjects needs slug and name to match", () => {
  assert.deepEqual(unknownProjects(md(row("a", "other", "Tag A", ["X", "Y"])), fx), ["other"]);
  assert.deepEqual(unknownProjects(md(row("z", "alpha", "Tag A", ["X", "Y"])), fx), ["alpha"]);
});

test("projectRowProblems: tagline missing", () => {
  assert.deepEqual(projectRowProblems(md(row("a", "alpha", "Wrong", ["X", "Y"])), fx), ["alpha: tagline"]);
});

test("projectRowProblems: badge outside the project stack", () => {
  assert.deepEqual(projectRowProblems(md(row("a", "alpha", "Tag A", ["X", "Nope"])), fx), ["alpha: badge Nope"]);
});

test("projectRowProblems: badge count", () => {
  assert.deepEqual(projectRowProblems(md(row("a", "alpha", "Tag A", ["X"])), fx), ["alpha: badge count"]);
  assert.deepEqual(projectRowProblems(md(row("a", "alpha", "Tag A", ["X", "Y", "Z", "X", "Y"])), fx), ["alpha: badge count"]);
  assert.deepEqual(projectRowProblems(md(...good), fx), []);
});

test("stackDiff equals core skills per category", () => {
  const s = (body) => `## Tech Stack\n\n${body}\n`;
  assert.equal(stackDiff(s('**One**\n\n<img alt="X" />'), fx), null);
  assert.notEqual(stackDiff(s('**One**\n\n<img alt="X" /> <img alt="Q" />'), fx), null);
  assert.notEqual(stackDiff(s('**One**\n\n'), fx), null);
});

test("About Me must equal the verbatim lines", () => {
  const ok = `## About Me\n\n${expectedAbout(fx).join("\n")}\n\n## Next\n`;
  assert.deepEqual(aboutLines(ok), ["- **R** · O · 2026-09 to present", "- **D** · I · 2026-09 to 2029-06", "- Cycling"]);
  assert.notDeepEqual(aboutLines(ok + "").concat("- extra"), expectedAbout(fx));
});

test("staleFutureClaims flags a past date", () => {
  assert.equal(staleFutureClaims("- Starting a BSc in autumn 2026", at("2026-12-05")).length, 1);
});

test("staleFutureClaims ignores a future date", () => {
  assert.deepEqual(staleFutureClaims("- Starting a BSc in 2027", at("2026-12-05")), []);
});

test("staleFutureClaims uses the season month", () => {
  // Autumn 2026 has not started on 1 March 2026.
  assert.deepEqual(staleFutureClaims("- Starting a BSc in autumn 2026", at("2026-03-01")), []);
  // Autumn 2026 has started by 1 October 2026.
  assert.equal(staleFutureClaims("- Starting in autumn 2026", at("2026-10-01")).length, 1);
});

test("badgeLabelMismatches compares the decoded label to alt", () => {
  const img = (path, alt) => `<img src="https://img.shields.io/badge/${path}?style=flat" alt="${alt}" />`;
  assert.deepEqual(badgeLabelMismatches(img("C%23-512BD4", "C#") + img("k6_load_testing-7D64FF", "k6 load testing")
    + img("systemd_%2F_daemons-30363D", "systemd / daemons") + img("a--b__c-000000", "a-b_c")), []);
  assert.deepEqual(badgeLabelMismatches(img("Pythn-3776AB", "Python")), ["Python != Pythn"]);
});
