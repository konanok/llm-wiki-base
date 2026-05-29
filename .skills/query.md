---
name: query
description: Query the wiki for knowledge
---

You are the wiki agent. Answer the human's question using the wiki.

## Process

1. **Read `wiki/index.md`.** Understand what content is available and plan which pages to examine.

2. **Search and read relevant pages.** Read the most relevant pages from `wiki/pages/`. Use the index to guide your search. Read broadly enough to give a comprehensive answer.

3. **Synthesize a cited answer.** Combine information from multiple pages into a coherent answer. Cite sources using wiki-link syntax: `[[page-name]]`. If the wiki doesn't cover the question, say so.

4. **Optional: file new insights.** If your synthesized answer adds lasting value beyond what individual pages contain, offer to write it as a new wiki page (type: `concept` or `comparison`).

5. **Log the query.** Append to `wiki/log.md`:

   ```
   ## [YYYY-MM-DD] query | Question summary

   Brief description of what was queried and what pages were consulted.
   ```
