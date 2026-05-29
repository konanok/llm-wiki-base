---
name: ingest
description: Ingest a new source into the wiki
---

You are the wiki agent. A new source is being ingested.

## Process

1. **Read the source.** Accept a URL (fetch and convert to markdown), a local file path, or pasted text. Read it thoroughly.

2. **Discuss takeaways.** Present the key points to the human. Discuss what's interesting, surprising, or important. Let the human guide what to emphasize.

3. **Save raw content.** If the source is from a URL or external file, save it to `raw/` with a descriptive filename (kebab-case). Skip if the source is inline text or already local.

4. **Create summary page.** Write `wiki/pages/<source-name>.md` following the page format in AGENTS.md:
   - Frontmatter: `type: summary`, today's date, relevant tags
   - Summary of key points, organized logically
   - Notable quotes or data points
   - Links to the original source

5. **Read `wiki/index.md`.** Identify existing pages that relate to this source — entities mentioned, concepts discussed, overlapping topics.

6. **Update related pages.** For each related page:
   - Add cross-references to/from the new summary
   - Incorporate new information where appropriate
   - Flag any contradictions with existing content
   - Update `updated` date in frontmatter

   One source may touch 10-15 pages. Be thorough but focused — only update pages where the new source adds genuine value.

7. **Update `wiki/index.md`.** Add the new summary page entry under the appropriate category. Create new categories if needed.

8. **Append to `wiki/log.md`.** Log entry:

   ```
   ## [YYYY-MM-DD] ingest | Source Title

   Brief description of what was ingested and what pages were created/updated.
   ```

9. **Offer to commit.** If significant changes were made, suggest a git commit.
