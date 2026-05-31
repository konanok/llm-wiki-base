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

// path.resolve (not path.join) so absolute user-supplied paths work as-is.
const pagesDir = path.resolve(projectRoot, process.argv[2] || "wiki/pages");
const indexFile = path.resolve(projectRoot, process.argv[3] || "wiki/index.md");

const pageNames = new Set(
  fs
    .readdirSync(pagesDir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.replace(/\.md$/, ""))
);

// Match [[target]] or [[target|alias]] -> target
const LINK_RE = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g;

// Replace fenced code blocks, HTML comments, and inline code with equal-length
// blanks so [[wiki-link]] occurrences inside them are ignored. Preserving
// length keeps line numbers and column offsets accurate for downstream
// reporting. We don't need a full CommonMark parser — just enough to filter
// out the "this is example markup, not a real link" cases.
function stripNonProse(text) {
  // Fenced code blocks: ``` or ~~~ at start of line (up to 3 leading spaces),
  // closed by a fence of the same character with length >= the opener.
  text = text.replace(
    /(^|\n)([ \t]{0,3})(`{3,}|~{3,})[^\n]*\n([\s\S]*?)(?:\n[ \t]{0,3}\3[ \t]*(?=\n|$)|$)/g,
    (match, lead) => lead + match.slice(lead.length).replace(/[^\n]/g, " ")
  );
  // HTML comments (may span lines).
  text = text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " "));
  // Inline code: single-backtick spans (do not cross newlines).
  text = text.replace(/`[^`\n]*`/g, (m) => " ".repeat(m.length));
  return text;
}

function checkFile(absPath, displayPath) {
  const broken = [];
  if (!fs.existsSync(absPath)) return broken;
  const raw = fs.readFileSync(absPath, "utf-8");
  const lines = stripNonProse(raw).split(/\r?\n/);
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

// Build a deduped scan list so a misconfiguration where indexFile lives inside
// pagesDir (or vice versa) doesn't double-count broken links.
const scanTargets = new Map(); // realpath -> displayPath
for (const f of fs.readdirSync(pagesDir).filter((x) => x.endsWith(".md"))) {
  const abs = path.resolve(pagesDir, f);
  const real = fs.realpathSync(abs);
  const rel = path.relative(projectRoot, abs).replace(/\\/g, "/");
  scanTargets.set(real, rel);
}
if (fs.existsSync(indexFile)) {
  const realIdx = fs.realpathSync(indexFile);
  if (!scanTargets.has(realIdx)) {
    const indexRel = path.relative(projectRoot, indexFile).replace(/\\/g, "/");
    scanTargets.set(realIdx, indexRel);
  }
}

const allBroken = [];
for (const [absPath, displayPath] of scanTargets) {
  allBroken.push(...checkFile(absPath, displayPath));
}

if (allBroken.length === 0) {
  process.exit(0);
}

const fileW = Math.max(...allBroken.map((b) => `${b.file}:${b.line}`.length));
for (const b of allBroken) {
  const left = `${b.file}:${b.line}`.padEnd(fileW);
  console.log(`${left}  ->  ${b.target}`);
}

process.exit(1);
