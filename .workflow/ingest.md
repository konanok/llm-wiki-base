# Ingest new sources into the wiki

## Frontmatter Template

```yaml
---
title: Page Title
type: summary
source: raw/filename.md
created: YYYY-MM-DD HH:MM:SS
updated: YYYY-MM-DD HH:MM:SS
tags: []
reviewed: false
---
```

| Field | Description |
| --- | --- |
| `title` | Human-readable page title |
| `type` | Page type, see enum below |
| `source` | Path to the raw source file (summary type only) |
| `created` | Creation timestamp |
| `updated` | Last modified timestamp |
| `tags` | Topic tags for categorization and search |
| `reviewed` | Whether a human has reviewed this page |

### Type Enum

| type | Description | Examples |
| --- | --- | --- |
| `entity` | Named things | People, organizations, products, tools |
| `concept` | Abstract knowledge | Theories, frameworks, methodologies |
| `summary` | Summary of a raw source | An article, a book's notes |
| `comparison` | Cross-source comparison | Comparing perspectives from articles |

## Modes

- **Interactive** (default): discuss with the human. `reviewed: false` until human confirms.
- **Auto** (`--auto`): autonomous. All pages `reviewed: false`. Lint surfaces for later review.

## Constraint

**Raw is the authoritative source.** Preserve data, numbers, proper nouns, and technical details exactly as they appear. If uncertain, quote the original.

## Process

Two phases. For a single file, skip subagent and process directly.

### Phase 1: Create summary pages (parallel)

0. **Identify sources.** Run `node .workflow/scripts/find-unprocessed-raw.js`.

1. **Dispatch subagents.** One per raw file. Each subagent:

   **Scope**: Create ONE summary page in `wiki/pages/`. Do NOT update index.md, log.md, or any other page.

   **Input**: Raw file path, today's date.

   **Instructions**: Read the raw source. Create a summary page following the frontmatter template above. Write in the source language. Use `[[page-name]]` wiki-links for cross-references.

   **Output**: Page path, tags, entities mentioned, topic keywords.

   If a subagent fails, log the failure and continue.

### Phase 2: Consolidate (main agent, serial)

2. **Update related pages.** Read `wiki/index.md`, find pages related to new sources, add cross-references, update `updated` dates.

3. **Update `wiki/index.md`.** Add new entries under appropriate categories.

4. **Append to `wiki/log.md`.** In auto mode, add `- [ ]` TODO for unreviewed pages.

5. **Confirm review** (interactive only). Summarize changes. If confirmed, set `reviewed: true`.

6. **Offer to commit.**
