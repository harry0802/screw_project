# Issue tracker: GitHub (single repo, personal account)

Issues live in one GitHub repo — `$GITHUB_ISSUES_REPO` (set in `.sandcastle/.env`) — even though the code for the three contexts lives elsewhere (`laravel/`, `mes/`, `work/`). Since one repo covers all three, every issue must carry a `context:<name>` label (`context:laravel`, `context:mes`, `context:work`) so it's clear which project it belongs to.

Accessed via the `gh` CLI (auto-authenticates from the `GITHUB_TOKEN` env var — no interactive login needed).

## Auth

Credentials live in `.sandcastle/.env` (`GITHUB_ISSUES_REPO`, `GITHUB_TOKEN`). Before running any command below outside the sandcastle sandbox, source that file and export the vars `gh` expects:

```bash
set -a; source .sandcastle/.env; set +a
```

`gh` picks up `GITHUB_TOKEN` automatically; every command below passes `--repo "$GITHUB_ISSUES_REPO"` explicitly since this is not the repo you're `cd`'d into.

## Commands

- **List** open issues:
  ```bash
  gh issue list --repo "$GITHUB_ISSUES_REPO" --state open --json number,title,body,comments,labels
  ```
- **View** a single issue:
  ```bash
  gh issue view <number> --repo "$GITHUB_ISSUES_REPO"
  ```
- **Create** an issue (used by `to-spec` / `to-tickets`):
  ```bash
  gh issue create --repo "$GITHUB_ISSUES_REPO" --title "<title>" --body "<body>" \
    --label "context:<laravel|mes|work>" --label "<triage label>"
  ```
- **Comment** on an issue:
  ```bash
  gh issue comment <number> --repo "$GITHUB_ISSUES_REPO" --body "<comment text>"
  ```
- **Close** an issue:
  ```bash
  gh issue close <number> --repo "$GITHUB_ISSUES_REPO"
  ```

## Referencing an issue

Single repo, so a bare issue number is unambiguous: `#12` or just `12`. No repo prefix needed — that's the point of moving to one repo.

## When a skill says "publish to the issue tracker"

Create the issue via the **Create** command above, with both a `context:<name>` label matching which project the work belongs to, and the appropriate triage label from `docs/agents/triage-labels.md`.

## When a skill says "fetch the relevant ticket"

Use the **View** command above with the issue number the user gave.

## Parent/child issues from `to-tickets`

Publish tickets in dependency order (blockers first) using the **Create** command, one issue per ticket, each tagged with the right `context:*` label. Use GitHub's native "Blocked by #N" reference in the body — GitHub auto-links it; there's no need for freeform text since everything is one repo.
