#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

// Resolve project root from this script's real location (handles symlinks)
const realScript = fs.realpathSync(__filename);
const projectRoot = path.resolve(path.dirname(realScript), "../..");

// path.resolve (not path.join) so absolute user-supplied paths work as-is.
const wikiDir = path.resolve(projectRoot, process.argv[2] || "wiki/pages");
const rawDir = path.resolve(projectRoot, process.argv[3] || "raw");

function getProcessedSources(dir) {
  const sources = new Set();

  // Recursively walk markdown files (pages may be in subdirectories).
  const mdFiles = [];
  function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const abs = path.join(d, entry.name);
      if (entry.isDirectory()) walk(abs);
      else if (entry.isFile() && entry.name.endsWith(".md")) mdFiles.push(abs);
    }
  }
  walk(dir);

  for (const file of mdFiles) {
    const content = fs.readFileSync(file, "utf-8");
    const fmMatch = content.match(/^---\r?\n([\s\S]*?)\n---/m);
    if (!fmMatch) continue;
    const fm = fmMatch[1];

    // Single-line: source: raw/foo.md
    // Note: `m` flag with `[^\r\n]+` can cross line boundaries when source:
    // is on its own line, so `- raw/foo.md` appears as the "single-line" value.
    // Detect this with the `- ` prefix and fall through to multi-line parsing.
    const singleMatch = fm.match(/^source:\s*([^\r\n]+)/m);
    if (
      singleMatch &&
      /\S/.test(singleMatch[1]) &&
      !/^\s*-/.test(singleMatch[1])
    ) {
      sources.add(singleMatch[1].trim());
      continue;
    }

    // Multi-line YAML list: source:\n  - raw/foo.md\n  - raw/bar.md
    const lines = fm.split(/\r?\n/);
    let inSource = false;
    for (const line of lines) {
      if (/^source:\s*$/.test(line)) {
        inSource = true;
        continue;
      }
      if (inSource) {
        const item = line.match(/^\s*-\s+(.+)$/);
        if (item) {
          sources.add(item[1].trim());
        } else if (/^\S/.test(line)) {
          inSource = false; // non-indented line, source block ended
        }
      }
    }
  }
  return sources;
}

const processed = getProcessedSources(wikiDir);
const rawFiles = fs
  .readdirSync(rawDir)
  .filter((f) => f.endsWith(".md"))
  .sort();

for (const file of rawFiles) {
  const rel = path
    .relative(projectRoot, path.join(rawDir, file))
    .replace(/\\/g, "/");
  if (!processed.has(rel)) console.log(rel);
}
