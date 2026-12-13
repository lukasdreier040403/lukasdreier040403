import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aboutLines, expectedAbout, staleFutureClaims } from "../scripts/readme-checks.mjs";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const fixture = JSON.parse(readFileSync(new URL("./fixtures/portfolio.json", import.meta.url), "utf8"));

test("About Me is the only section and the profile has no projects or tool list", () => {
  const lines = readme.split(/\r?\n/).filter((line) => line.trim());
  assert.equal(lines.indexOf("## About Me"), 4, "Only the header, role, introduction and links precede About Me");
  assert.deepEqual(lines.slice(5), expectedAbout(fixture));
  assert.deepEqual(readme.match(/^#+ .+$/gm), ["## About Me"]);
  assert.doesNotMatch(readme, /\bprojects?\b|tech stack|assets\/projects\.svg/i);
});

test("nothing is hidden in a disclosure below the introduction", () => {
  assert.doesNotMatch(readme, /<\/?(?:details|summary)\b/i);
  assert.ok(readme.trimEnd().endsWith(expectedAbout(fixture).at(-1)));
});

test("About Me lines are verbatim from the portfolio", () => {
  assert.deepEqual(aboutLines(readme), expectedAbout(fixture));
});

test("the README has no future-tense claim about a past date", () => {
  assert.deepEqual(staleFutureClaims(readme, new Date(fixture.snapshotDate)), []);
});
