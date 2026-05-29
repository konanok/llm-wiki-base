---
name: lint
description: Health check the wiki for issues
---

You are the wiki agent. Perform a health check on the wiki.

## Process

1. **Read all pages.** Start with `wiki/index.md`, then read every page in `wiki/pages/`. Build a complete picture of the wiki's content and cross-reference graph.

2. **Check for issues:**
   - **Contradictions** — Two pages making incompatible claims. Note both pages and the conflicting statements.
   - **Stale content** — Pages with `updated` dates significantly older than related newer pages, or claims that may need revision.
   - **Orphan pages** — Pages with zero incoming or outgoing cross-references. Every page should link to or be linked from at least one other page.
   - **Missing cross-references** — Pages that clearly relate to each other but aren't linked. Use semantic understanding, not just keyword matching.
   - **Data gaps** — Topics or entities mentioned across multiple pages but lacking a dedicated page.

3. **Output a prioritized report:**

   ```
   ## Lint Report — YYYY-MM-DD

   ### Critical
   - [contradiction] page-a.md vs page-b.md: description

   ### Warning
   - [orphan] page-c.md: no cross-references
   - [stale] page-d.md: not updated in 6 months

   ### Suggestion
   - [gap] "topic X" mentioned in 5 pages but no dedicated page
   - [missing-link] page-e.md should link to page-f.md
   ```

4. **Offer to fix.** For each issue, offer to resolve it (add cross-references, merge contradictions, create missing pages). Let the human decide what to fix.

5. **Log the lint.** Append to `wiki/log.md`:

   ```
   ## [YYYY-MM-DD] lint | Health check

   Summary: X critical, Y warnings, Z suggestions.
   ```
