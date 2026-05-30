# LLM Wiki — Schema

This is a personal knowledge wiki managed by an LLM agent. The human curates sources and asks questions; the agent handles everything else: reading, summarizing, cross-linking, updating, and maintenance.

## Session Startup

When starting work on this wiki:

1. Read `wiki/index.md` first to understand what content already exists.
2. For any `ingest` / `query` / `lint` operation, read the corresponding `.workflow/<op>.md` SOP before acting.
3. Default output language is Simplified Chinese (zh-CN); match the source language when summarizing.

## Red Lines

- Never modify files in `raw/`. They are immutable curated sources.
- Never set `reviewed: true` in page frontmatter without explicit human confirmation.
- Never delete or rewrite existing wiki pages without first checking `wiki/index.md` and related cross-references.

## Architecture

Three layers:

1. **`raw/`** — Immutable curated sources. Original documents saved as-is (markdown, text, PDF, images). Never modified after ingestion.
2. **`wiki/`** — LLM-generated content. Summaries, entity pages, concept pages, comparisons, and synthesis. Continuously updated as new sources are ingested.
3. **This file (AGENTS.md)** — Schema. Defines conventions, page templates, and workflows. Changes here reshape how the wiki operates.

## Operations

Three core operations. See `.workflow/` for detailed workflows.

| Command | Description |
| --- | --- |
| [ingest](.workflow/ingest.md) | Ingest new sources into the wiki |
| [query](.workflow/query.md) | Query the wiki for knowledge |
| [lint](.workflow/lint.md) | Health check and auto-fix for wiki quality |

## Commands

No build, lint, or test toolchain — this repo is markdown plus a single zero-dependency Node script.

| Command | Purpose |
| --- | --- |
| `node .workflow/scripts/find-unprocessed-raw.js` | List files in `raw/` with no corresponding summary page in `wiki/pages/`. Run this first during ingest. |
| `node .workflow/scripts/find-unprocessed-raw.js <wiki-pages-dir> <raw-dir>` | Same, with custom paths (positional args). |

## Page Format

Every wiki page uses a fixed frontmatter template and Obsidian `[[wiki-link]]` syntax for cross-references. See [`.workflow/ingest.md`](.workflow/ingest.md) for the template, field definitions, and valid `type` values.

### Naming

- File names: `kebab-case.md` (English)
- Examples: `transformer-architecture.md`, `attention-is-all-you-need.md`

## Wiki-root files

All summary/entity/concept/comparison pages live in `wiki/pages/`. Three special files sit at the `wiki/` root:

| File | Role |
| --- | --- |
| `wiki/index.md` | Content catalog, organized by category. Each entry: `- [[page-name]] — one-line summary`. The agent reads this first on every query. |
| `wiki/log.md` | Append-only chronological record. Format: `## [YYYY-MM-DD] type | Title`. Types: `ingest`, `query`, `lint`. Use Obsidian `- [ ]` TODO syntax for items that need human action. |
| `wiki/overview.md` | Global synthesis. Updated periodically as the wiki grows — not tied to individual ingest operations. |

## Conventions

- **Language**: Default output language is Simplified Chinese (zh-CN). Match the language of the source material unless explicitly instructed otherwise.
- One topic per page. Split when a page exceeds ~2000 words.
- Prefer updating existing pages over creating duplicates.
- When new data contradicts old claims: note the contradiction, update with the newer information, cite both sources.
- The wiki is a git repo. Commit after significant changes.
