# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`CONTEXT-MAP.md`** at the repo root if it exists — it points at one `CONTEXT.md` per context. Read each one relevant to the topic.
- **`docs/adr/`** at the repo root — system-wide decisions.
- **`<context>/docs/adr/`** — context-scoped decisions for the app you're about to work in.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved.

## File structure

Multi-context repo. Unlike the usual `src/<context>/` layout, each context here is a top-level directory holding its own independently deployed app:

```
/
├── CONTEXT-MAP.md                     ← not yet created
├── docs/adr/                          ← system-wide decisions (not yet created)
├── laravel/                           ← Laravel backend
│   ├── CONTEXT.md                     ← not yet created
│   └── docs/adr/                      ← exists (0001-0004)
├── mes/                                ← frontend app
│   ├── CONTEXT.md                     ← not yet created
│   └── docs/adr/                      ← not yet created
└── work/                               ← frontend app (production reporting domain)
    ├── CONTEXT.md                     ← exists
    └── docs/adr/                      ← exists (0001-0009)
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in the relevant context's `CONTEXT.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal — either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders) — but worth reopening because…_
