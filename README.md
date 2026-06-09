# LLM Wiki

A personal knowledge wiki managed by an LLM agent. The human curates sources and asks questions; the agent handles reading, summarizing, cross-linking, updating, and maintenance.

## Architecture

```
raw/           → Immutable curated sources (never modified after ingestion)
wiki/pages/    → LLM-generated content (summaries, entities, concepts, notes)
.workflow/     → SOPs and helper scripts (ingest, query, lint)
AGENTS.md      → Schema: conventions, templates, workflows
```

## Getting Started

1. Drop source documents into `raw/`
2. Run `/ingest` to create wiki pages from sources
3. Run `/query` to search and synthesize knowledge
4. Run `/lint` to health-check and auto-fix the wiki

## Requirements

- Node.js (for helper scripts under `.workflow/scripts/`)
- An LLM agent that reads `AGENTS.md` (Claude Code, CodeBuddy, etc.)

## Operations

| Command | Description |
|---------|-------------|
| `/ingest` | Ingest new sources into the wiki |
| `/query` | Query the wiki for knowledge |
| `/lint` | Health check and auto-fix for wiki quality |

## Page Types

| Type | Description |
|------|-------------|
| `entity` | Named things (people, organizations, tools) |
| `concept` | Abstract knowledge (theories, frameworks) |
| `summary` | Summary of a raw source |
| `comparison` | Cross-source comparison |
| `til` | Today-I-learned notes from coding sessions |
| `adr` | Architecture decision records from coding sessions |
| `design` | Technical design documents from coding sessions |

## License

MIT
