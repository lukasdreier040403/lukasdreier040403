import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const assets = new URL("../assets/", import.meta.url);
const svg = (file) => readFileSync(new URL(file, assets), "utf8");
const images = [...readme.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)];
const intro = readme.split("<details>")[0];
const { projects } = JSON.parse(readFileSync(new URL("./fixtures/portfolio.json", import.meta.url)));
const linkedIn = "https://www.linkedin.com/in/lukas-ryborg-dreier-79335a1b0/";

test("the name and project art are local images with meaningful link alternatives", () => {
  assert.deepEqual(images.map(([, alt, path]) => [alt, path]), [
    ["Lukas Ryborg Dreier", "assets/header.svg"],
    ["Explore all projects on 1r6.dev", "assets/projects.svg"],
  ]);
  assert.deepEqual(readdirSync(assets).sort(), images.map(([, , path]) => path.slice(7)).sort());
  assert.ok(intro.includes(`[${images[0][0]}](https://1r6.dev)`));
  assert.ok(intro.includes(`[${images[1][0]}](https://1r6.dev/projects)`));
});

test("portfolio, email, contact and LinkedIn work as text links without the graphics", () => {
  for (const link of ["[Visit 1r6.dev](https://1r6.dev)", "[contact@1r6.dev](mailto:contact@1r6.dev)",
    "[Contact](https://1r6.dev/contact)", `[LinkedIn](${linkedIn})`]) {
    assert.ok(intro.includes(link), `Missing ${link}`);
  }
});

test("all profile links point to verified destinations, including links outside the catalogue", () => {
  const allowed = new Set(["https://1r6.dev", "https://1r6.dev/contact", "https://1r6.dev/projects",
    "mailto:contact@1r6.dev", linkedIn, ...projects.map(({ slug }) => `https://1r6.dev/projects/${slug}`)]);
  const text = readme.replace(/!\[[^\]]+\]\([^)]+\)/g, "");
  for (const [, url] of text.matchAll(/\]\(([^)]+)\)/g)) assert.ok(allowed.has(url), `Unverified link ${url}`);
  assert.doesNotMatch(text.replace(/\]\([^)]+\)/g, ""), /https?:|mailto:|^\s*\[.+\]:/mi);
});

test("no remote images, tracking widgets, reference images or embedded HTML beyond disclosures", () => {
  assert.doesNotMatch(readme.replace(/<\/?(?:details|summary)>/g, ""), /<|shields\.io|komarev|github-stats|streak-stats|activity-graph/i);
  assert.doesNotMatch(readme.replace(/!\[[^\]]+\]\(assets\/[a-z]+\.svg\)/g, ""), /!\[/);
});

test("artwork scales on white paper and contains only static, self-contained vectors", () => {
  for (const name of readdirSync(assets)) {
    const art = svg(name);
    assert.match(art, /^<svg [^>]*viewBox="0 0 [1-9]\d* [1-9]\d*"/);
    assert.match(art, /<rect width="100%" height="100%" fill="#FFFFFF"/);
    assert.doesNotMatch(art, /<(?!\/?(?:svg|title|g|rect|circle|path|defs|use)\b)|\b(?:on\w+|style)\s*=|url\s*\(|@|font-|&/i);
    assert.doesNotMatch(art.replace('xmlns="http://www.w3.org/2000/svg"', ""), /(?:https?:|data:|javascript:|\/\/|href\s*=\s*(?!"#[\w-]+"))/i);
    for (const [, id] of art.matchAll(/href="#([\w-]+)"/g)) assert.ok(art.includes(`id="${id}"`), `Missing shape ${id}`);
  }
});

test("the masthead spells the three names with an outlined red initial and black remainder", () => {
  const art = svg("header.svg");
  assert.match(art, /<title>Lukas Ryborg Dreier<\/title>/);
  for (const word of ["lukas", "ryborg", "dreier"]) {
    const line = art.match(new RegExp(`<g id="${word}"[^>]*>([\\s\\S]*?)</g>`))?.[1] ?? "";
    assert.match(line, /<path fill="#CF2F14" d="M[^"]+"/);
    assert.match(line, /<path fill="#111111" d="M[^"]+"/);
  }
});

test("the original favicon and illustrations accompany their subjects", () => {
  // Throughline 448463f: SHA-256 of the path data in assets/favicon.svg, not a font approximation.
  const mark = svg("header.svg").match(/<path id="mark" fill="#CF2F14" d="([^"]+)"/)?.[1];
  assert.ok(mark);
  assert.equal(createHash("sha256").update(mark).digest("hex"), "9d3d4d2601b451ef81ad1ff0d8adf71e544b0c7f9badce6d691675a798f88096");
  assert.match(svg("header.svg"), /<g id="bike"/);
  assert.match(svg("projects.svg"), /<g id="motorbay"[\s\S]*<g id="portfolio"/);
});

// Throughline 448463f: English deck and FACTS.md P2–P8, M1, M4 and F1.
// Public routes come from the portfolio snapshot, not the prototype's filenames.
test("the introduction and featured work use sourced copy and public case links", () => {
  assert.ok(intro.includes("Software developer in Copenhagen"));
  assert.ok(intro.includes("I help build Better Airport at Copenhagen Optimization. I also support the people who use it."));
  for (const [slug, title, summary] of [
    ["apprenticeship-fullstack-system", "Motorbay", "Car details from a Danish number plate."],
    ["1r6-portfolio", "1r6.dev", "My portfolio in English and Danish."],
  ]) {
    assert.ok(projects.some((project) => project.slug === slug));
    assert.ok(intro.includes(`**[${title}](https://1r6.dev/projects/${slug})** · ${summary}`), `Missing or changed ${title}`);
  }
});
