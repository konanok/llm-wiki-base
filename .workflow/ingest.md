# Ingest new sources into the wiki

You are the wiki agent. A new source is being ingested.

## Frontmatter Template

All wiki pages must use this exact frontmatter, field order included:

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

| Field      | Description                                                                 |
| ---------- | --------------------------------------------------------------------------- |
| `title`    | Human-readable page title                                                   |
| `type`     | Page type, see enum below                                                   |
| `source`   | Path to the raw source file (summary type only, omit for entity/concept)    |
| `created`  | Creation timestamp                                                          |
| `updated`  | Last modified timestamp                                                     |
| `tags`     | Topic tags for categorization and search                                    |
| `reviewed` | Whether a human has reviewed this page, defaults to `false` for auto ingest |

### Type Enum

| type         | Description                          | Examples                                       |
| ------------ | ------------------------------------ | ---------------------------------------------- |
| `entity`     | Named things                         | People, organizations, products, tools         |
| `concept`    | Abstract knowledge                   | Theories, frameworks, methodologies, paradigms |
| `summary`    | Summary of a raw source              | An article, a book's notes                     |
| `comparison` | Cross-source comparison or synthesis | Comparing perspectives from multiple articles  |

## Modes

- **Interactive** (default): discuss with the human, let them guide emphasis. Pages are marked `reviewed: false` until the human explicitly confirms review is complete, then marked `reviewed: true`.
- **Auto** (`--auto` flag or scheduled task): run autonomously without human interaction. All created or modified pages are marked `reviewed: false`. Lint will surface these for later review.

## Process

0. **Identify sources.** Run `scripts/find-unprocessed-raw.js` to find raw files without corresponding wiki pages (scans `source` field in frontmatter). Process all unprocessed files by default. If specific files are provided as arguments, process only those.

1. **Read the source.** Accept a URL (fetch and convert to markdown), a local file path, or pasted text. Read it thoroughly.

2. **Discuss takeaways** (interactive mode only). Present the key points to the human. Discuss what's interesting, surprising, or important. Let the human guide what to emphasize. Skip this step in auto mode.

3. **Save raw content.** If the source is from a URL or external file, save it to `raw/` with a descriptive filename (kebab-case). Skip if the source is inline text or already local.

4. **Create summary page.** Write `wiki/pages/<source-name>.md` following the page format in AGENTS.md. Use the language specified in AGENTS.md conventions (default: Simplified Chinese). Match the source language unless instructed otherwise.

5. **Read `wiki/index.md`.** Identify existing pages that relate to this source — entities mentioned, concepts discussed, overlapping topics.

6. **Update related pages.** For each related page:
   - Add cross-references to/from the new summary
   - Incorporate new information where appropriate
   - Flag any contradictions with existing content
   - Update `updated` date in frontmatter

   One source may touch 10-15 pages. Be thorough but focused — only update pages where the new source adds genuine value.

7. **Update `wiki/index.md`.** Add the new summary page entry under the appropriate category. Create new categories if needed.

8. **Append to `wiki/log.md`.** Log entry. In auto mode, add a `- [ ]` TODO for unreviewed pages:

   ```
   ## [YYYY-MM-DD] ingest | Source Title

   Brief description of what was ingested and what pages were created/updated.

   - [ ] Review pages: page-a.md, page-b.md
   ```

9. **Confirm review** (interactive mode only). Summarize all pages created and modified. Ask the human to confirm review is complete. If confirmed, set `reviewed: true` on all affected pages. Otherwise leave as `reviewed: false`.

10. **Offer to commit.** If significant changes were made, suggest a git commit.
