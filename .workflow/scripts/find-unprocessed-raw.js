#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

// Resolve project root from this script's real location (handles symlinks)
const realScript = fs.realpathSync(__filename);
const projectRoot = path.resolve(path.dirname(realScript), "../..");

// ---------- Exclude patterns ----------
// Read .workflow/raw-exclude.txt and compile glob patterns.
// Supports * (any non-/ chars) and ** (any chars including /).

function loadExcludePatterns() {
  const excludeFile = path.join(projectRoot, ".workflow/raw-exclude.txt");
  if (!fs.existsSync(excludeFile)) return [];
  const lines = fs.readFileSync(excludeFile, "utf-8").split(/\r?\n/);
  const patterns = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    // Convert glob to RegExp: ** → .*, * → [^/]*, else escape
    let re = "";
    let i = 0;
    while (i < trimmed.length) {
      if (trimmed[i] === "*" && trimmed[i + 1] === "*") {
        re += ".*";
        i += 2;
      } else if (trimmed[i] === "*") {
        re += "[^/]*";
        i += 1;
      } else {
        re += trimmed[i].replace(/[.+?^${}()|[\]\\]/g, "\\$&");
        i += 1;
      }
    }
    patterns.push(new RegExp("^" + re + "$"));
  }
  return patterns;
}

const excludePatterns = loadExcludePatterns();

function isExcluded(relPath) {
  // relPath is relative to raw/, e.g. "03/2024/绩效自评-2024.md"
  return excludePatterns.some((p) => p.test(relPath));
}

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

// Recursively walk raw/ directory, following symlinks
const rawFiles = [];
// Track visited real paths to prevent infinite loops from symlink cycles
const visited = new Set();

function walkRaw(d) {
  if (!fs.existsSync(d)) return;
  let real;
  try {
    real = fs.realpathSync(d);
  } catch {
    return; // broken symlink or unreadable path
  }
  if (visited.has(real)) return;
  visited.add(real);

  for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
    const abs = path.join(d, entry.name);
    if (entry.isSymbolicLink()) {
      try {
        const stat = fs.statSync(abs); // follows symlink to target
        if (stat.isDirectory()) {
          walkRaw(abs);
        } else if (stat.isFile() && entry.name.endsWith(".md")) {
          rawFiles.push(abs);
        }
      } catch {
        // broken symlink, skip
      }
    } else if (entry.isDirectory()) {
      walkRaw(abs);
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      rawFiles.push(abs);
    }
  }
}

walkRaw(rawDir);
rawFiles.sort();

for (const absPath of rawFiles) {
  const rel = path.relative(projectRoot, absPath).replace(/\\/g, "/");
  const relToRaw = path.relative(rawDir, absPath).replace(/\\/g, "/");
  if (isExcluded(relToRaw)) {
    console.error("[excluded] " + rel);
    continue;
  }
  if (!processed.has(rel)) console.log(rel);
}
