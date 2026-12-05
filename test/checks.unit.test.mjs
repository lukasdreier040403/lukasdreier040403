import { test } from "node:test";
import assert from "node:assert/strict";
import { missingProjects, unknownProjects, staleFutureClaims } from "../scripts/readme-checks.mjs";

const fx = { projects: [{ name: "alpha" }, { name: "beta" }] };
const md = (...names) => `# x\n\n## Projects\n\n${names.map((n) => `- **${n}** - y`).join("\n")}\n\n## Other\n`;
const at = (iso) => new Date(iso);

test("missingProjects reports a missing project", () => {
  assert.deepEqual(missingProjects(md("alpha"), fx), ["beta"]);
  assert.deepEqual(missingProjects(md("alpha", "beta"), fx), []);
});

test("unknownProjects reports a project the portfolio lacks", () => {
  assert.deepEqual(unknownProjects(md("alpha", "beta", "fake"), fx), ["fake"]);
  assert.deepEqual(unknownProjects(md("alpha", "beta"), fx), []);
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
