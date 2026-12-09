#!/usr/bin/env node
/**
 * Generator: copies marlie/index.html into per-person focus pages. Re-run it
 * after changing the template; each page keeps its own TASKS block.
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const src = readFileSync(join(ROOT, "marlie/index.html"), "utf8");

const members = [
  { slug: "olivia", name: "Olivia" },
  { slug: "carolina", name: "Carolina" },
  { slug: "ashley", name: "Ashley" },
];

function buildPage({ slug, name }) {
  let html = src;

  /* The AI research log panel used to live on marlie/index.html only, and three
     replaces here stripped it out of the generated pages. It has since been
     removed from the source, so those replaces matched nothing — dropped rather
     than left in place looking load-bearing. If a marlie-only panel is ever
     added back, strip it here and assert the replace actually fired. */

  html = html.replaceAll("Marlie", name);
  html = html.replaceAll("marlie-view-v2", `${slug}-view-v2`);
  /* Drives the localStorage key and the /api/data/<slug> endpoint, so each
     page reads and writes its own pins and list. */
  html = html.replace('const SLUG = "marlie";', `const SLUG = "${slug}";`);
  html = html.replace('|| "marlie"', `|| "${slug}"`);
  html = html.replace(
    /content="[^"]*personal focus page[^"]*"/,
    `content="${name}'s personal focus page — Monday tasks and quick links."`
  );

  /* Marlie maintains the site, so on everyone else's page a failed refresh
     asks them to tell her. Applied after the name swap above, which would
     otherwise turn it into "notify Olivia". */
  const failNote = 'snapNote.textContent = "refresh failed";';
  const failStatus = `refreshStatus.textContent = "Couldn't refresh from Monday. Showing the last saved tasks.";`;
  if (!html.includes(failNote) || !html.includes(failStatus)) {
    throw new Error("refresh-failure strings not found in marlie/index.html");
  }
  html = html.replace(failNote, 'snapNote.textContent = "refresh failed · please notify Marlie";');
  html = html.replace(failStatus,
    `refreshStatus.textContent = "Couldn't refresh from Monday. Showing the last saved tasks. Please notify Marlie.";`);
  /* ...and that longer note stays up for 10s instead of 4s. */
  const holdRe = /(taskRefreshBtn\.title = "Refresh from Monday";\r?\n\s*\}, )4000\);/;
  if (!holdRe.test(html)) throw new Error("refresh-failure timeout not found in marlie/index.html");
  html = html.replace(holdRe, "$110000);");

  return html;
}

const TASKS_RE = /(\/\/ >>> TASKS-START[^\r\n]*\r?\n)([\s\S]*?)(\r?\n      \/\/ <<< TASKS-END)/;
const SNAP_RE = /const SNAPSHOT_DATE = "[\d-]{10}";/;

for (const m of members) {
  const dir = join(ROOT, m.slug);
  const file = join(dir, "index.html");
  let html = buildPage(m);

  /* Keep the person's own tasks and snapshot date if the page already exists,
     so regenerating the template doesn't blank a page until the nightly
     refresh. A brand-new page starts with an empty TASKS block. */
  let prev = null;
  try { prev = readFileSync(file, "utf8"); } catch {}
  const prevTasks = prev && prev.match(TASKS_RE);
  const prevSnap = prev && prev.match(SNAP_RE);
  html = html.replace(TASKS_RE, (_, a, _b, c) => a + (prevTasks ? prevTasks[2] : "") + c);
  if (prevSnap) html = html.replace(SNAP_RE, prevSnap[0]);

  mkdirSync(dir, { recursive: true });
  writeFileSync(file, html);
  console.log(`Wrote ${m.slug}/index.html${prevTasks ? " (kept existing tasks)" : ""}`);
}
