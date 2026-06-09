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
- Never add `[[wiki-link]]` references that lack a genuine topical relationship, including to resolve orphan or no-page-incoming status.

## Architecture

Three layers:

1. **`raw/`** — Immutable curated sources. Original documents saved as-is (markdown, text, PDF, images). Never modified after ingestion. Two dotfiles control which files the ingest pipeline considers:
   - `raw/.exclude` — Glob patterns (one per line) for categories that should never be processed (e.g. week logs, TODO files). Lives here because it is data-layer configuration, not infrastructure.
   - `raw/.skip` — Exact file paths (one per line, relative to `raw/`, optional ` # reason` comment — space before `#` distinguishes it from `#` in filenames) for individual files that were reviewed during ingest but intentionally not processed. Append to this file when you decide not to create a wiki page for a raw source.
2. **`wiki/`** — LLM-generated content. Summaries, entity pages, concept pages, comparisons, and synthesis. Continuously updated as new sources are ingested.
3. **This file (AGENTS.md)** — Schema. Defines conventions, page templates, and workflows. Changes here reshape how the wiki operates.

## Operations

Three core operations. Each has a SOP file under `.workflow/` and is also exposed as a slash command (`/ingest`, `/query`, `/lint`) via symlinks under `.claude/commands/` and `.codebuddy/commands/` — both link back to the same source-of-truth files in `.workflow/`, so editing the SOP updates the slash command behavior automatically.

| Command | SOP | Description |
| --- | --- | --- |
| `/ingest` | [.workflow/ingest.md](.workflow/ingest.md) | Ingest new sources into the wiki |
| `/query` | [.workflow/query.md](.workflow/query.md) | Query the wiki for knowledge |
| `/lint` | [.workflow/lint.md](.workflow/lint.md) | Health check and auto-fix for wiki quality |

## Scripts

No build, lint, or test toolchain — the repo is markdown plus a small set of zero-dependency Node scripts under `.workflow/scripts/`. They produce the mechanical ground truth that the SOPs (especially `lint`) rely on instead of LLM grep-by-hand.

All scripts accept optional positional path arguments; absolute paths are supported. Defaults assume the standard `wiki/pages/` and `raw/` layout.

| Script | Purpose | Default usage |
| --- | --- | --- |
| `find-unprocessed-raw.js` | List files in `raw/` with no corresponding summary page in `wiki/pages/`. Respects `raw/.exclude` (pattern-based) and `raw/.skip` (file-level). Add `--verbose` to print `[excluded]` / `[skipped]` entries to stderr for debugging. Run first during `/ingest`. | `node .workflow/scripts/find-unprocessed-raw.js [--verbose] [wiki-pages-dir] [raw-dir]` |
| `check-broken-links.js` | List `[[wiki-links]]` in `wiki/pages/` and `wiki/index.md` that point to pages which do not exist. Exits non-zero on any breakage so it is pipeline-friendly. | `node .workflow/scripts/check-broken-links.js [wiki-pages-dir] [index-file]` |
| `find-orphan-pages.js` | Print incoming/outgoing wiki-link counts per page; flags `[ORPHAN]`/`[ORPHAN:note-distill]` and `[no-page-incoming]`/`[no-page-incoming:note-distill]` candidates. Note-distill pages (frontmatter `source: note-distill:*`) are tagged with `:note-distill` suffix. Excludes `index.md` from incoming counts by design (catalog reference, not a semantic relation). | `node .workflow/scripts/find-orphan-pages.js [wiki-pages-dir]` |

## Page Format

Every wiki page uses a fixed frontmatter template and Obsidian `[[wiki-link]]` syntax for cross-references. See [`.workflow/ingest.md`](.workflow/ingest.md) for the template, field definitions, and valid `type` values.

### Type enum

| type | Description | Examples |
| --- | --- | --- |
| `entity` | Named things | People, organizations, products, tools |
| `concept` | Abstract knowledge | Theories, frameworks, methodologies |
| `summary` | Summary of a raw source | An article, a book's notes |
| `comparison` | Cross-source comparison | Comparing perspectives from articles |
| `til` | Conversation-distilled note written by note-distill | Today-I-learned notes from coding sessions |
| `adr` | Conversation-distilled note written by note-distill | Architecture decision records from coding sessions |
| `design` | Conversation-distilled note written by note-distill | Technical design documents from coding sessions |

### Naming

- File names: `kebab-case.md` (English)
- Examples: `transformer-architecture.md`, `attention-is-all-you-need.md`

## Wiki-root files

All summary/entity/concept/comparison pages live in `wiki/pages/`. Three special files sit at the `wiki/` root:

| File | Role |
| --- | --- |
| `wiki/index.md` | Content catalog, organized by category. Each entry: `- [[page-name]] — one-line summary`. The agent reads this first on every query. |
| `wiki/log.md` | Append-only chronological record. See "Log entry format" below. |
| `wiki/overview.md` | Global synthesis. Updated periodically as the wiki grows — not tied to individual ingest operations. |

### Wiki page subdirectories

`wiki/pages/notes/` is the permanent home for note-distill output. Pages under this directory use `type: til`, `type: adr`, or `type: design` and `source: note-distill:...`.

- `notes/` is a permanent sedimentation area, not an inbox or lifecycle stage.
- `til` / `adr` / `design` pages never change `type` to `concept`, `entity`, `summary`, or `comparison`, and are not moved as a promotion step.
- Human review only flips `reviewed: false` to `reviewed: true`; it does not change `type` or file location.
- If a note should be distilled into a stable concept/entity/comparison page, create a separate page in `wiki/pages/` or an appropriate type subdirectory, then add bidirectional `[[wiki-link]]` references.
- Do not add `source_authority`, `evidence`, `session-note`, or an inbox buffer layer for note-distill pages.
- **Note-distill pages must be listed in `wiki/index.md`** under an appropriate category (e.g. "开发笔记"). The index is the entry point for queries; pages not in the index are invisible to the query agent.

### Log entry format

Each entry starts with a level-2 heading: `## [YYYY-MM-DD] type | Title`. Types: `ingest`, `query`, `lint`, `update`. The date (YYYY-MM-DD) must be the real date of the operation — use a tool (e.g. shell `date`, system clock) to get the actual date; never fabricate. Use Obsidian `- [ ]` TODO syntax for items that need human action.

Operation-specific fields under the heading. Fields are `key: value` lines (or `key:` followed by a list/block) so future agents can grep them mechanically:

- **ingest** entries SHOULD include:
  - `Parallelism: <Direct|Parallel>` — the mode chosen in Phase 1 step 1.
  - `Rationale: <one-line reason>` — e.g. `15 files, ~28 KB, single domain`. Used to calibrate future ingest decisions.
  - `New pages:` — bulleted list of `[[page-name]]` entries created.
  - `Self-audit:` — findings from Phase 2 step 6, or `none` / `skipped`.
- **lint** entries SHOULD include:
  - `Auto-fixed:` — bulleted list of fixes applied.
  - `Needs attention:` — bulleted `- [ ]` TODO list of remaining issues with severity tags.
  - `Self-audit:` — findings from step 7, or `none` / `skipped`.
- **query** entries SHOULD include:
  - `Question: <verbatim user question>`
  - `Cited: [[page-a]], [[page-b]], ...`
  - `Unreviewed cited:` — list of cited pages with `reviewed: false`, or `none`.
- **update** entries are used when an existing wiki page is modified outside of an `ingest` or `lint` operation (e.g. user-provided correction or supplement during a query). They SHOULD include:
  - `Updated: [[page-name]]` — the page(s) modified.
  - `Type: user-correction | user-supplement` — the nature of the change.
  - `Change: <description>` — what was changed and why.
  - `Divergence from raw: <explanation>` — required when the page has a `source:` field and the update causes it to differ from `raw/`. Write `none` if no divergence (e.g. formatting fix).

Treat these as a contract with future-you, not as decoration: the only reason they exist is so the next agent (or a script) can read past entries deterministically.

## Conventions

- **Language**: Default output language is Simplified Chinese (zh-CN). Match the language of the source material unless explicitly instructed otherwise.
- One topic per page. Split when a page exceeds ~2000 words.
- Prefer updating existing pages over creating duplicates.
- When new data contradicts old claims: note the contradiction, update with the newer information, cite both sources.
- The wiki is a git repo. Commit after significant changes.
