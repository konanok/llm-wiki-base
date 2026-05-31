#!/usr/bin/env node
//
// Report [[wiki-links]] that point to pages which do not exist in pages-dir.
//
// Scans wiki/pages/ AND wiki/index.md by default. Output is empty (exit 0)
// when there are no broken links.
//
// Why include index.md here but not in find-orphan-pages.js: those scripts
// answer different questions. find-orphan-pages.js asks "is this page
// connected to siblings semantically?" — index doesn't count as semantic.
// check-broken-links.js asks "do existing references resolve?" — index
// MUST resolve correctly, otherwise the LLM's catalog points at dead pages.
//
// Usage:
//   node .workflow/scripts/check-broken-links.js [pages-dir] [index-file]
//
// Output (one line per broken link occurrence):
//   <source-file>:<line-number>  ->  <missing-target>
//
// Exit code: 0 if clean, 1 if any broken links found (so the script is
// pipeline-friendly).

const fs = require("fs");
const path = require("path");

const realScript = fs.realpathSync(__filename);
const projectRoot = path.resolve(path.dirname(realScript), "../..");

const pagesDir = path.join(projectRoot, process.argv[2] || "wiki/pages");
const indexFile = path.join(projectRoot, process.argv[3] || "wiki/index.md");

const pageNames = new Set(
  fs
    .readdirSync(pagesDir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.replace(/\.md$/, ""))
);

// Match [[target]] or [[target|alias]] -> target
const LINK_RE = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;

function checkFile(absPath, displayPath) {
  const broken = [];
  if (!fs.existsSync(absPath)) return broken;
  const lines = fs.readFileSync(absPath, "utf-8").split(/\r?\n/);
  lines.forEach((line, idx) => {
    let m;
    LINK_RE.lastIndex = 0;
    while ((m = LINK_RE.exec(line)) !== null) {
      const target = m[1].trim();
      if (!pageNames.has(target)) {
        broken.push({
          file: displayPath,
          line: idx + 1,
          target,
        });
      }
    }
  });
  return broken;
}

const allBroken = [];

// Check every page
for (const f of fs.readdirSync(pagesDir).filter((x) => x.endsWith(".md"))) {
  const rel = path
    .relative(projectRoot, path.join(pagesDir, f))
    .replace(/\\/g, "/");
  allBroken.push(...checkFile(path.join(pagesDir, f), rel));
}

// Check index
const indexRel = path.relative(projectRoot, indexFile).replace(/\\/g, "/");
allBroken.push(...checkFile(indexFile, indexRel));

if (allBroken.length === 0) {
  process.exit(0);
}

const fileW = Math.max(...allBroken.map((b) => `${b.file}:${b.line}`.length));
for (const b of allBroken) {
  const left = `${b.file}:${b.line}`.padEnd(fileW);
  console.log(`${left}  ->  ${b.target}`);
}

process.exit(1);
