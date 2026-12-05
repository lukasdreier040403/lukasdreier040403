import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { missingProjects, unknownProjects, staleFutureClaims } from "../scripts/readme-checks.mjs";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const fixture = JSON.parse(readFileSync(new URL("./fixtures/portfolio.json", import.meta.url), "utf8"));

test("every portfolio project is named in the README", () => {
  assert.deepEqual(missingProjects(readme, fixture), []);
});

test("the README names no project the portfolio lacks", () => {
  assert.deepEqual(unknownProjects(readme, fixture), []);
});

test("the README has no future-tense claim about a past date", () => {
  assert.deepEqual(staleFutureClaims(readme, new Date(fixture.snapshotDate)), []);
});

test("project one-liners match the portfolio summaries", () => {
  for (const p of fixture.projects) assert.ok(readme.includes(p.summary), `summary for ${p.name}`);
});
