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
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md"))) {
    const content = fs.readFileSync(path.join(dir, file), "utf-8");
    // [^\r\n] avoids capturing CR on CRLF files; trim handles trailing spaces.
    const match = content.match(/^---\r?\n[\s\S]*?^source:\s*([^\r\n]+)/m);
    if (match) sources.add(match[1].trim());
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
