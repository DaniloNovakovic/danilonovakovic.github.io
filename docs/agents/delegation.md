# Delegated agent work

Rules for an agent working an issue on its own branch, usually one of 2–3 in
parallel worktrees. Paste this file's path into every delegation prompt.
Usage limits can cut an agent off at any point, and Danilo merges every PR himself.

## Checkpoint as you go

- Commit and push after each meaningful step: the core logic, then the tests,
  then the view. A WIP commit may fail `pnpm check`: prefix it `wip:`.
- Open the PR as a **draft** after the first push.
- Keep a `## Progress` checklist at the top of the PR body: done, in progress, next.
  On resume, read `git status` and the checklist before anything else.

## Branch and merge

- Branch from `origin/main`. Stack on another open PR's branch only when the
  work cannot run without it, and say so in the PR body.
- Bring main in with `git merge origin/main`, never a rebase, so pushed
  checkpoints stay valid. Merge it again right before marking the PR ready,
  then run `pnpm check` (and `pnpm rw:check` / `pnpm rw:flight` for real-world
  slices) on the merged result.
- Mark the PR ready and report back. Leave merging to Danilo.

## Screenshots

PR images live on the single `pr-shots` branch, one folder per issue:

1. `git fetch origin pr-shots`, commit the images as `<issue>/<name>.png`
   on top of `origin/pr-shots`, and fast-forward push. On rejection, fetch and retry.
2. Embed them by branch path:
   `https://raw.githubusercontent.com/DaniloNovakovic/danilonovakovic.github.io/pr-shots/<issue>/<name>.png`.

Every image goes on `pr-shots`, linked by branch path: a link by commit SHA breaks once that commit is gone.

## Browser checks

Headless only: the check scripts start their own dev server on a free port
([`runtime-modes.md`](../runtime-modes.md)); stop any server you start yourself.
