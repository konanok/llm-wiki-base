# LLM Wiki — Schema

This is a personal knowledge wiki managed by an LLM agent. The human curates sources and asks questions; the agent handles everything else: reading, summarizing, cross-linking, updating, and maintenance.

## Architecture

Three layers:

1. **`raw/`** — Immutable curated sources. Original documents saved as-is (markdown, text, PDF, images). Never modified after ingestion.
2. **`wiki/`** — LLM-generated content. Summaries, entity pages, concept pages, comparisons, and synthesis. Continuously updated as new sources are ingested.
3. **This file (AGENTS.md)** — Schema. Defines conventions, page templates, and workflows. Changes here reshape how the wiki operates.

## Operations

Three core operations. Invoke via `/ingest`, `/query`, `/lint` (or equivalent skills on other platforms).

### Ingest

Read a new source, discuss takeaways with the human, then:

1. Save raw content to `raw/` (when applicable)
2. Create a summary page in `wiki/pages/`
3. Read `wiki/index.md` — identify related pages
4. Update related pages: add cross-references, incorporate new information, flag contradictions
5. Update `wiki/index.md` with the new entry
6. Append to `wiki/log.md`

One source may touch 10-15 pages.

### Query

Answer a question using the wiki:

1. Read `wiki/index.md` to understand what's available
2. Search and read relevant pages
3. Synthesize a cited answer
4. Optionally file the answer back as a new wiki page if it adds lasting value

### Lint

Periodic health check:

1. Contradictions — two pages making incompatible claims
2. Stale content — claims that may need updating
3. Orphan pages — pages with zero cross-references
4. Missing cross-references — pages that clearly relate but aren't linked
5. Data gaps — topics mentioned but lacking dedicated pages

Output a prioritized report.

## Page Format

Every wiki page uses this frontmatter:

```markdown
---
type: entity | concept | summary | comparison
created: YYYY-MM-DD
updated: YYYY-MM-DD
tags: [tag1, tag2]
---

# Page Title

Content with [[other-page-name]] cross-references.
```

- **entity** — a person, organization, product, or other named thing
- **concept** — an idea, theory, framework, or method
- **summary** — a summary of a specific source from `raw/`
- **comparison** — cross-source comparison or synthesis

### Naming

- File names: `kebab-case.md` (English)
- Keep names descriptive and unambiguous
- Examples: `transformer-architecture.md`, `attention-is-all-you-need.md`

### Cross-references

Use `[[page-name]]` wiki-link syntax (without `.md` extension). These are resolved by Obsidian and most markdown tools. The LLM should maintain these actively during ingest and lint.

## index.md

Content catalog in `wiki/index.md`. Organized by category. Each entry:

```markdown
- [[page-name]] — one-line summary
```

The agent reads index.md first on every query to plan which pages to examine.

## log.md

Append-only chronological record in `wiki/log.md`. Each entry:

```markdown
## [YYYY-MM-DD] type | Title

Brief description of what happened.
```

Types: `ingest`, `query`, `lint`.

## Conventions

- One topic per page. Split when a page exceeds ~2000 words.
- Prefer updating existing pages over creating duplicates.
- When new data contradicts old claims: note the contradiction, update with the newer information, cite both sources.
- The wiki is a git repo. Commit after significant changes.
