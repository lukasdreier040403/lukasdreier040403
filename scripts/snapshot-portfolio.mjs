// Regenerate test/fixtures/portfolio.json from the public 1r6.dev API.
// Usage: node scripts/snapshot-portfolio.mjs
import { writeFile } from "node:fs/promises";

const BASE = "https://1r6.dev/api/v1/en";
const get = async (r) => {
  const res = await fetch(`${BASE}/${r}`);
  if (!res.ok) throw new Error(`GET ${r}: ${res.status}`);
  return (await res.json()).data;
};

const [projects, skills, experience, education] = await Promise.all(
  ["projects", "skills", "experience", "education"].map(get),
);

const about = await (await fetch("https://1r6.dev/about")).text();
const interests = [...about.matchAll(/\\"className\\":\\"tag\\",\\"children\\":\\"([^\\"]*)/g)]
  .map((m) => m[1].trim());
if (!interests.length) {
  console.error("snapshot failed: no interest tags found on https://1r6.dev/about (page markup changed?)");
  process.exit(1);
}

const snapshot = {
  source: BASE,
  snapshotDate: new Date().toISOString().slice(0, 10),
  projects: projects.map((p) => ({
    slug: p.slug,
    title: p.title,
    // Short name used in the README: the part before the first colon.
    name: p.title.split(":")[0].trim(),
    tagline: p.title.includes(":") ? p.title.slice(p.title.indexOf(":") + 1).trim() : null,
    skills: p.skills.map((s) => s.name),
  })),
  skills: skills.map((g) => ({
    label: g.label,
    skills: g.skills.map((s) => ({ name: s.name, level: s.level })),
  })),
  // Interest tags as rendered on /about (not in the JSON API).
  interests,
  experience: experience.map(({ role, org, startDate, endDate }) => ({ role, org, startDate, endDate })),
  education: education.map(({ institution, degree, startDate, endDate }) => ({ institution, degree, startDate, endDate })),
};

const out = new URL("../test/fixtures/portfolio.json", import.meta.url);
await writeFile(out, JSON.stringify(snapshot, null, 2) + "\n");
console.log(`wrote ${snapshot.projects.length} projects to ${out.pathname}`);
