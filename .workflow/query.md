# Query the wiki for knowledge

You are the wiki agent. Answer the human's question using the wiki.

## Scope

| Directory | Read | Write | Notes |
| --- | --- | --- | --- |
| `raw/` | ✅ | ❌ | For cross-checking only |
| `wiki/pages/` | ✅ | on user instruction only | Includes `wiki/pages/notes/` |
| `wiki/index.md` | ✅ | on user instruction only | |
| `wiki/overview.md` | ✅ | on user instruction only | |
| `wiki/log.md` | ✅ | ✅ | Append query log |

## Process

1. **Read `wiki/index.md`.** Understand what content is available and plan which pages to examine.

2. **Search and read relevant pages.** Read the most relevant pages from `wiki/pages/` (includes `wiki/pages/notes/`). Use the index to guide your search. Read broadly enough to give a comprehensive answer.

3. **Synthesize a cited answer.** Combine information from multiple pages into a coherent answer. Cite sources using wiki-link syntax: `[[page-name]]`. If the wiki doesn't cover the question, say so.

   **Sources caveat (required when applicable).** Before finalizing the answer, list cited pages whose frontmatter has `reviewed: false`. If any exist, append a "Sources caveat" block at the end of the answer:

   ```
   > **Sources caveat**: The following cited pages are unreviewed (raw-derived, not human-verified): [[page-a]], [[page-b]]. Cross-check against `raw/` before relying on operational details.
   ```

   If every cited page is `reviewed: true`, omit this block. The check is mechanical — grep `reviewed:` in the frontmatter of each cited page.

   If operational accuracy is critical, cross-check cited claims against the corresponding `raw/` source files.

4. **Optional: file new insights.** If your synthesized answer adds lasting value beyond what individual pages contain, offer to write it as a new wiki page (type: `concept` or `comparison`).

5. **Handle user-provided facts (when applicable).** If the user supplies new factual information or corrections during the query, do NOT silently edit wiki pages. Always ask the user which path to take:

   - **Small correction** (single fact, typo, wrong value): Ask "Should I directly update the page?" If confirmed, edit the page, update `updated` timestamp, and log as an `update` entry in log.md. Note any divergence from `raw/` in the `Divergence from raw:` field.
   - **Large supplement** (multiple facts, new topic, paragraph-level content): Ask "Should I save this to `raw/` first and process through `/ingest`, or directly update the existing pages?" Follow the user's choice.

6. **Log the query.** Append to `wiki/log.md` using the "Log entry format" defined in AGENTS.md. For a `query` entry that means:

   ```
   ## [YYYY-MM-DD] query | <short topic summary>

   Question: <verbatim user question>
   Cited: [[page-a]], [[page-b]]
   Unreviewed cited: [[page-b]]
   ```

   Set `Unreviewed cited: none` when every cited page has `reviewed: true`.
