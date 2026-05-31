#!/usr/bin/env node
//
// Report incoming/outgoing wiki-link counts for every page in wiki/pages/.
//
// A page with 0 incoming AND 0 outgoing links is an orphan. A page with
// 0 incoming but >0 outgoing is a "dead-end source". The agent uses this
// table as ground truth instead of grep'ing by hand (which has produced
// off-by-one errors when an outgoing link was misread as incoming).
//
// Usage:
//   node .workflow/scripts/find-orphan-pages.js [pages-dir]
//
// Output (one line per page, sorted by incoming asc, outgoing asc, name):
//   <incoming>  <outgoing>  <page-name>
//
// Conventions:
// - Incoming counts links from OTHER files in pages-dir only.
//   index.md is intentionally EXCLUDED: in this wiki's design (Karpathy-style
//   LLM wiki), index.md is a flat catalog for the LLM to navigate, not a
//   semantic relation. Letting index.md count as incoming would defeat the
//   orphan check (every listed page gets +1 for free) and let the index
//   substitute for real page-to-page topical links.
// - Self-links and links from log.md are ignored.
// - Outgoing counts unique [[page-name]] references in the page itself,
//   excluding self-references and links to non-existent pages.

const fs = require("fs");
const path = require("path");

const realScript = fs.realpathSync(__filename);
const projectRoot = path.resolve(path.dirname(realScript), "../..");

const pagesDir = path.join(projectRoot, process.argv[2] || "wiki/pages");

const pageFiles = fs
  .readdirSync(pagesDir)
  .filter((f) => f.endsWith(".md"))
  .sort();

const pageNames = new Set(pageFiles.map((f) => f.replace(/\.md$/, "")));

// Extract [[target]] or [[target|alias]] -> target
const LINK_RE = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;

function extractLinks(content) {
  const links = new Set();
  let m;
  while ((m = LINK_RE.exec(content)) !== null) {
    const target = m[1].trim();
    if (pageNames.has(target)) links.add(target);
  }
  return links;
}

// Read all page contents once
const pageContents = {};
for (const f of pageFiles) {
  pageContents[f.replace(/\.md$/, "")] = fs.readFileSync(
    path.join(pagesDir, f),
    "utf-8"
  );
}

// Build outgoing map: page -> Set of pages it links to (excluding self)
const outgoing = {};
for (const page of Object.keys(pageContents)) {
  const links = extractLinks(pageContents[page]);
  links.delete(page); // ignore self-links
  outgoing[page] = links;
}

// Build incoming counts (page-to-page only; index.md intentionally excluded)
const incoming = {};
for (const page of Object.keys(pageContents)) incoming[page] = 0;
for (const [_, targets] of Object.entries(outgoing)) {
  for (const t of targets) incoming[t] += 1;
}

// Output
const rows = Object.keys(pageContents).map((p) => ({
  page: p,
  in: incoming[p],
  out: outgoing[p].size,
}));

rows.sort(
  (a, b) => a.in - b.in || a.out - b.out || a.page.localeCompare(b.page)
);

const inW = Math.max(2, ...rows.map((r) => String(r.in).length));
const outW = Math.max(3, ...rows.map((r) => String(r.out).length));

// Note: incoming counts are page-to-page only; index.md is excluded by design.
console.log(`${"in".padStart(inW)}  ${"out".padStart(outW)}  page`);
for (const r of rows) {
  const tag =
    r.in === 0 && r.out === 0
      ? "  [ORPHAN]"
      : r.in === 0
      ? "  [no-incoming]"
      : "";
  console.log(
    `${String(r.in).padStart(inW)}  ${String(r.out).padStart(outW)}  ${
      r.page
    }${tag}`
  );
}
