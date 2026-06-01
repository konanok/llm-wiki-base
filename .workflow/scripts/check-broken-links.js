#!/usr/bin/env node
//
// Report [[wiki-links]] that point to pages which do not exist in pages-dir.
//
// Scans wiki/pages/ recursively AND wiki/index.md by default. Output is empty
// (exit 0) when there are no broken links or ambiguous page basenames.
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
// Link resolution:
// - [[notes/foo]] resolves by page path relative to pages-dir (without .md).
// - [[foo]] resolves by basename only when that basename is globally unique.
// - Duplicate basenames are reported as ambiguity because bare links would be
//   non-deterministic.
//
// Output (one line per broken link occurrence):
//   <source-file>:<line-number>  ->  <missing-target>
//
// Exit code: 0 if clean, 1 if any broken links or ambiguities are found (so the
// script is pipeline-friendly).

const fs = require("fs");
const path = require("path");

const realScript = fs.realpathSync(__filename);
const projectRoot = path.resolve(path.dirname(realScript), "../..");

// path.resolve (not path.join) so absolute user-supplied paths work as-is.
const pagesDir = path.resolve(projectRoot, process.argv[2] || "wiki/pages");
const indexFile = path.resolve(projectRoot, process.argv[3] || "wiki/index.md");

function walkMarkdownFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkMarkdownFiles(abs));
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      results.push(abs);
    }
  }
  return results.sort((a, b) => a.localeCompare(b));
}

function pagePathFor(absPath) {
  return path
    .relative(pagesDir, absPath)
    .replace(/\\/g, "/")
    .replace(/\.md$/, "");
}

const pageFiles = walkMarkdownFiles(pagesDir);
const pagePaths = new Set(pageFiles.map(pagePathFor));
const basenameToPages = new Map();
for (const page of pagePaths) {
  const base = path.posix.basename(page);
  if (!basenameToPages.has(base)) basenameToPages.set(base, []);
  basenameToPages.get(base).push(page);
}

const basenameAmbiguities = [...basenameToPages.entries()]
  .filter(([, pages]) => pages.length > 1)
  .map(([basename, pages]) => ({ basename, pages: pages.sort() }))
  .sort((a, b) => a.basename.localeCompare(b.basename));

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

function normalizeTarget(target) {
  return target.trim().split("#", 1)[0].replace(/\.md$/, "");
}

function resolveTarget(rawTarget) {
  const target = normalizeTarget(rawTarget);
  if (!target) return { status: "missing", target };
  if (target.includes("/")) {
    return pagePaths.has(target)
      ? { status: "ok", page: target }
      : { status: "missing", target };
  }
  const matches = basenameToPages.get(target) || [];
  if (matches.length === 1) return { status: "ok", page: matches[0] };
  if (matches.length > 1) return { status: "ambiguous", target, matches };
  return { status: "missing", target };
}

function checkFile(absPath, displayPath) {
  const issues = [];
  if (!fs.existsSync(absPath)) return issues;
  const raw = fs.readFileSync(absPath, "utf-8");
  const lines = stripNonProse(raw).split(/\r?\n/);
  lines.forEach((line, idx) => {
    let m;
    LINK_RE.lastIndex = 0;
    while ((m = LINK_RE.exec(line)) !== null) {
      const target = m[1].trim();
      const resolved = resolveTarget(target);
      if (resolved.status === "missing") {
        issues.push({ kind: "broken", file: displayPath, line: idx + 1, target });
      } else if (resolved.status === "ambiguous") {
        issues.push({
          kind: "ambiguous-link",
          file: displayPath,
          line: idx + 1,
          target,
          matches: resolved.matches,
        });
      }
    }
  });
  return issues;
}

// Build a deduped scan list so a misconfiguration where indexFile lives inside
// pagesDir (or vice versa) doesn't double-count broken links.
const scanTargets = new Map(); // realpath -> displayPath
for (const abs of pageFiles) {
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

const allIssues = [];
for (const ambiguity of basenameAmbiguities) {
  allIssues.push({ kind: "ambiguous-page", ...ambiguity });
}
for (const [absPath, displayPath] of scanTargets) {
  allIssues.push(...checkFile(absPath, displayPath));
}

if (allIssues.length === 0) {
  process.exit(0);
}

const located = allIssues.filter((issue) => issue.file);
const fileW = located.length
  ? Math.max(...located.map((b) => `${b.file}:${b.line}`.length))
  : 0;
for (const issue of allIssues) {
  if (issue.kind === "ambiguous-page") {
    console.log(`AMBIGUITY  ${issue.basename}  ->  ${issue.pages.join(", ")}`);
  } else if (issue.kind === "ambiguous-link") {
    const left = `${issue.file}:${issue.line}`.padEnd(fileW);
    console.log(`${left}  ->  ${issue.target} (ambiguous: ${issue.matches.join(", ")})`);
  } else {
    const left = `${issue.file}:${issue.line}`.padEnd(fileW);
    console.log(`${left}  ->  ${issue.target}`);
  }
}

process.exit(1);
