import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  aboutLines, expectedAbout, missingProjects, projectRowProblems, readmeProjects, section,
  stackDiff, staleFutureClaims, unknownProjects,
} from "../scripts/readme-checks.mjs";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const fixture = JSON.parse(readFileSync(new URL("./fixtures/portfolio.json", import.meta.url), "utf8"));

test("every portfolio project is named and linked in the README", () => {
  assert.deepEqual(missingProjects(readme, fixture), []);
});

test("the README names no project the portfolio lacks", () => {
  assert.deepEqual(unknownProjects(readme, fixture), []);
});

test("project rows carry the site tagline and 2 to 4 distinct tools from that project", () => {
  assert.deepEqual(projectRowProblems(readme, fixture), []);
});

test("Tech Stack categories equal the portfolio core skills", () => {
  assert.equal(stackDiff(readme, fixture), null);
});

test("About Me lines are verbatim from the portfolio", () => {
  assert.deepEqual(aboutLines(readme), expectedAbout(fixture));
});

test("the README has no future-tense claim about a past date", () => {
  assert.deepEqual(staleFutureClaims(readme, new Date(fixture.snapshotDate)), []);
});

test("full write-ups link is kept outside the illustration and disclosure", () => {
  assert.ok(readme.split("<details>")[0].includes("[All projects](https://1r6.dev/projects)"));
});

test("each project has exactly one entry in the project catalogue", () => {
  assert.equal(readmeProjects(readme).length, fixture.projects.length);
});

test("catalogue links stand out even if GitHub link underlines are off", () => {
  const catalogue = section(readme, "Projects");
  for (const { name, slug } of fixture.projects) {
    assert.ok(catalogue.includes(`- **[${name}](https://1r6.dev/projects/${slug})** · `), `Missing emphasis for ${name}`);
  }
});
