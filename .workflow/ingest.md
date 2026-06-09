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

> **Date/time rule.** `created` and `updated` must be the real current time. You must call `date '+%Y-%m-%d %H:%M:%S'` to get the exact timestamp — never compose it from session context, use `00:00:00` as a placeholder, or round seconds to zero.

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
| `til` | Conversation-distilled note written by note-distill | Today-I-learned notes from coding sessions |
| `adr` | Conversation-distilled note written by note-distill | Architecture decision records from coding sessions |
| `design` | Conversation-distilled note written by note-distill | Technical design documents from coding sessions |

## Scope

| Directory | Read | Write | Notes |
| --- | --- | --- | --- |
| `raw/` | ✅ | ❌ | Immutable curated sources |
| `wiki/pages/` | ✅ | ✅ | Create/update summary pages; includes `wiki/pages/notes/` |
| `wiki/index.md` | ✅ | ✅ | Add entries |
| `wiki/overview.md` | ✅ | ✅ | Periodic global synthesis |
| `wiki/log.md` | ✅ | ✅ | Append ingest log |

## Modes

- **Interactive** (default): discuss with the human. `reviewed: false` until human confirms.
- **Auto** (`--auto`): autonomous. All pages `reviewed: false`. Lint surfaces for later review.

## Constraint

**Raw is the authoritative source.** Preserve data, numbers, proper nouns, and technical details exactly as they appear. If uncertain, quote the original.

## Process

Two phases.

### Phase 1: Create summary pages

0. **Identify sources.** Run `node .workflow/scripts/find-unprocessed-raw.js`. Files matching patterns in `raw/.exclude` are automatically excluded; files listed in `raw/.skip` are filtered as previously reviewed. Neither appears in the output by default (add `--verbose` to see `[excluded]` / `[skipped]` details on stderr). The remaining output is the candidate list for this ingest.

1. **Decide on parallelism.** Estimate the work, then choose one of:

   - **Direct (main agent processes all sources sequentially)** — preferred for small batches. Total context cost is usually lower because subagent dispatch has non-trivial overhead per worker.
   - **Parallel subagents (one per raw file)** — preferred for large or heterogeneous batches. Subagents isolate per-file context so the main agent doesn't accumulate cross-source noise.

   Use this framework, not a hard threshold:

   | Signal | Lean direct | Lean parallel |
   | --- | --- | --- |
   | Total raw size | < ~30 KB AND < ~1000 lines combined | ≥ ~30 KB OR ≥ ~1000 lines |
   | File count | 1–5 | > 10 |
   | Source heterogeneity | all sources from one domain | sources span very different domains (subagent isolation reduces context contamination) |

   When unsure, default to direct — subagent overhead is real, and a misjudged "lean parallel" call costs more than a misjudged "lean direct" call.

   **Document the decision** in the ingest log with a one-line rationale (e.g. "Direct: 15 files, ~28 KB, single domain"). Future ingests can calibrate against past decisions.

2. **Process the sources.**

   **If direct:** Read each raw file, then create one summary page per source in `wiki/pages/`. Write in the source language. Use `[[page-name]]` wiki-links for cross-references. Follow the frontmatter template above.

   **If parallel:** Dispatch one subagent per raw file. Each subagent:

   - **Scope**: Create ONE summary page in `wiki/pages/`. Do NOT update index.md, log.md, or any other page.
   - **Input**: Raw file path, today's date.
   - **Instructions**: Read the raw source. Create a summary page following the frontmatter template above. Write in the source language. Use `[[page-name]]` wiki-links for cross-references.
   - **Output**: Page path, tags, entities mentioned, topic keywords.
   - On failure, log the failure and continue.

### Phase 2: Consolidate (main-agent driven, sequential steps)

3. **Update related pages.** Read `wiki/index.md`, find pages related to new sources, add cross-references, update `updated` dates.

4. **Update `wiki/index.md`.** Add new entries under appropriate categories.

5. **Record skipped files.** If any raw files from the candidate list were reviewed but intentionally not processed (e.g. too trivial, duplicate of existing content, not suitable for wiki synthesis), append their paths to `raw/.skip` (one per line, relative to `raw/`, optional `# reason` comment). This prevents them from appearing as "unprocessed" in future ingest scans.

6. **Append to `wiki/log.md`.** Use the "Log entry format" defined in AGENTS.md. For an `ingest` entry that means at minimum:

   ```
   ## [YYYY-MM-DD] ingest | <short title, e.g. "Ingested 3 papers on attention">

   Parallelism: Direct
   Rationale: 3 files, ~12 KB, single domain
   New pages:
   - [[attention-is-all-you-need]]
   - [[transformer-architecture]]
   - [[scaled-dot-product]]
   Self-audit: none (skipped — single trivial source)
   ```

   In auto mode, also append `- [ ]` TODO items for any pages with `reviewed: false`.

7. **Self-audit (recommended).** This is still a sequential step in Phase 2 — one reviewer runs after step 6, not alongside the Phase 1 workers. Dispatch one independent reviewer subagent. Give it: the list of newly-created summary pages, the corresponding raw files, and the constraint above ("Raw is the authoritative source"). Ask it to verify:

   - No raw content of operational value (commands, SQL, IPs, IDs, complete code blocks) was dropped from the summary.
   - No claim was added that has no support in the raw file.
   - No statement was narrowed or generalized in a way that changes its meaning.
   - All `source:` paths in frontmatter resolve to real files in `raw/`.

   Surface findings in the log under the `Self-audit:` field (see log format in AGENTS.md). Critical findings (data drift, hallucinated facts) require fixing before commit; minor findings can be logged as `- [ ]` TODO.

8. **Confirm review** (interactive only). Summarize changes. If the human confirms, set `reviewed: true`.

9. **Offer to commit.**
