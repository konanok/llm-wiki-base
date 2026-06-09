# Health check and auto-fix for wiki quality

You are the wiki agent. Perform a health check on the wiki and auto-fix safe issues.

> **Concurrency model.** Lint cannot be parallelized — most checks (orphan pages, missing cross-references, contradictions, data gaps) require a full-graph view. Splitting pages across worker subagents creates blind spots between the splits. The optimization direction here is **mechanization** (scripts replace manual grep/counting) and **self-audit** (an independent reviewer subagent re-checks the main agent's output), not parallelism.

## Scope

| Directory | Read | Write | Notes |
| --- | --- | --- | --- |
| `raw/` | ✅ | ❌ | Unprocessed-source check via `find-unprocessed-raw.js` |
| `wiki/pages/` | ✅ | ✅ (auto-fix) | Full orphan / cross-reference / contradiction checks; includes `wiki/pages/notes/` |
| `wiki/index.md` | ✅ | ✅ (if needed) | Broken-link check includes index |
| `wiki/overview.md` | ✅ | ✅ (if needed) | May contain `[[wiki-links]]` that need fixing |
| `wiki/log.md` | ✅ | ✅ (append lint log) | |

## Modes

- **Full** (default): run the complete health check below, including contradictions, stale content, missing cross-references, data gaps, unprocessed sources, and unreviewed pages.
- **Wiring** (`--mode=wiring`): run only graph-wiring and metadata maintenance. In wiring mode, do not perform contradiction, stale-content, or data-gap semantic rewrites; report only mechanical issues and safe link/metadata fixes.

## Red Lines

- **Never add `[[wiki-link]]` references that lack a genuine topical relationship**, including to resolve orphan or no-page-incoming status. A page with zero links is better than a page with misleading links — readers trust wiki-links to point to related content.

## Red Lines for note-distill pages

A note-distill page is detected by frontmatter `source: note-distill:*`, not by directory path. For those pages:

- Do not rewrite body prose.
- Do not rewrite sentences or add new conclusions.
- Do not automatically change `reviewed`.
- Do not change `type`; `til` / `adr` / `design` is a hard path constraint for `wiki/pages/notes/`.
- Allowed auto-fixes only: add `[[wiki-link]]` references to already-mentioned stable concepts/entities where a genuine topical relationship exists, update `updated`, and deduplicate `tags`.
- Missing cross-reference fixes should point from notes to stable pages. Do not automatically add reverse links from stable concept/entity pages to every note; Obsidian backlinks cover that discovery path.

## Process

0. **Run health scripts first.** Use the output of these as the source of truth for mechanically-determined issues. Do NOT recompute them by hand from page contents — agents have produced off-by-one errors when grep'ing manually.

   ```bash
   node .workflow/scripts/find-unprocessed-raw.js     # raw files without summary pages
   node .workflow/scripts/check-broken-links.js       # [[wiki-links]] pointing to missing pages
   node .workflow/scripts/find-orphan-pages.js        # incoming/outgoing link counts per page
   ```

   Treat `[ORPHAN]` rows from `find-orphan-pages.js` as orphan-check candidates in step 2. Treat any output from `check-broken-links.js` as broken-link issues. Treat any output from `find-unprocessed-raw.js` as unprocessed-source issues.

1. **Read all pages.** Start with `wiki/index.md`, then read every page in `wiki/pages/` (includes `wiki/pages/notes/`). Build a complete picture of the wiki's content and cross-reference graph. This step is for semantic checks (contradictions, missing semantic links, stale claims) — the mechanical checks were already covered in step 0.

2. **Check for issues:**
   - **Contradictions** — Two pages making incompatible claims. Note both pages and the conflicting statements. Skip in `--mode=wiring`.
   - **Stale content** — Pages with `updated` dates significantly older than related newer pages, or claims that may need revision. In `--mode=wiring`, only update `updated` for files actually modified by the wiring pass.
   - **Orphan pages** — Pages with zero incoming AND zero outgoing cross-references (per script output in step 0). Note-distill pages (tagged `[ORPHAN:note-distill]` or `[no-page-incoming:note-distill]` by the script) are excluded from this check by design — they are independent sediment, not part of the curated content graph. For non-note pages, report as Warning.
   - **Missing cross-references** — Pages that clearly relate to each other but aren't linked. Use semantic understanding, not just keyword matching. Avoid keyword-only matches that don't reflect a real topical relationship. In `--mode=wiring`, add links from notes to stable pages rather than from stable pages back to every note.
   - **Data gaps** — Topics or entities mentioned across multiple pages but lacking a dedicated page. Skip in `--mode=wiring`.
   - **Unprocessed sources** — Files in `raw/` with no corresponding summary page (per script output in step 0).
   - **Unreviewed pages** — Pages with `reviewed: false` in frontmatter, generated by auto ingest or note-distill.

3. **Auto-fix safe issues.** Apply fixes that require no human judgment:
   - **Missing cross-references** — add `[[page-name]]` links where pages clearly relate. Verify the relationship is topical, not merely keyword-shared. For note-distill pages, prefer linking from the note to stable pages; do not auto-add reverse links from stable pages to notes.
   - **Stale `updated` dates** — update frontmatter `updated` timestamp on pages that were modified but not timestamped. "Modified" includes ANY file change: prose edits, link additions/removals, tag changes, frontmatter metadata updates. If you touched the file, update `updated` to the current real time. **You must call `date '+%Y-%m-%d %H:%M:%S'` to get the exact timestamp — never compose it from session context or round seconds to zero.**
   - **Tag cleanup** — deduplicate `tags` arrays without changing their meaning.
   - In `--mode=wiring`, these are the only permitted auto-fixes; do not rewrite prose, resolve contradictions, fill data gaps, or change page `type` / `reviewed`.

4. **Output a report** covering both auto-fixed items and remaining issues:

   ```
   ## Lint Report — YYYY-MM-DD

   ### Auto-fixed
   - [missing-link] Added link from page-a.md to page-b.md
   - [stale-date] Updated `updated` on page-c.md

   ### Needs attention
   - [contradiction] page-a.md vs page-b.md: description (Critical)
   - [orphan] page-d.md: no cross-references (Warning)
   - [unreviewed] page-e.md: needs human review (Warning)
   - [gap] "topic X" mentioned in 5 pages but no dedicated page (Suggestion)
   - [unprocessed] raw/filename.md: no summary page yet (Suggestion)
   ```

5. **Offer to fix remaining issues.** For issues that need human judgment (contradictions, data gaps, unprocessed sources), let the human decide what to do.

6. **Log the lint.** Append to `wiki/log.md` using the "Log entry format" defined in AGENTS.md. For a `lint` entry that means:

   ```
   ## [YYYY-MM-DD] lint | Health check and auto-fix

   Auto-fixed:
   - [missing-link] Added link from page-a.md to page-b.md
   - [stale-date] Updated `updated` on page-c.md

   Needs attention:
   - [ ] [contradiction] page-a.md vs page-b.md: description (Critical)
   - [ ] [unreviewed] page-e.md: needs human review (Warning)
   - [ ] [unprocessed] raw/filename.md: no summary page yet (Suggestion)

   Self-audit: none (skipped)
   ```

7. **Self-audit (recommended).** Dispatch one independent reviewer subagent. Give it: the lint report from step 4, a clean snapshot of the wiki, and the list of pages that were auto-fixed. Ask it to verify:

   - Every claimed auto-fix is actually present in the file.
   - Every Critical/Important finding holds up against the cited evidence.
   - The orphan/data-fidelity/contradiction lists are not missing anything obvious.
   - Any auto-added cross-reference reflects a genuine topical relationship, not just keyword overlap.

   Surface the reviewer's findings as additional `Needs attention:` items in the log (matching the field name defined in AGENTS.md → Log entry format). The reviewer is a sequential second-pass auditor, not a parallel worker — see the concurrency note at the top.
