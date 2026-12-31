# Fallow workflow

Fallow is the repo's codebase-intelligence gate: dead code, duplication, complexity, and architecture boundaries. Config lives in [`.fallowrc.jsonc`](../../.fallowrc.jsonc). Agent commands and JSON contracts live in [`.agents/skills/fallow/SKILL.md`](../../.agents/skills/fallow/SKILL.md).

## Daily commands

| Command              | When                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------- |
| `pnpm fallow:audit`  | Before pushing a branch; fetches, then scopes to files changed since `origin/main`     |
| `pnpm fallow:health` | Periodic review of complexity hotspots and duplication rate (advisory; always exits 0) |
| `pnpm fallow`        | Full-repo snapshot when planning cleanup or refactors                                  |
| `pnpm check`         | Local parity with CI (includes `fallow:audit`)                                         |

CI runs `pnpm fallow:ci`, the same audit gate without the fetch. Both diff against `origin/main`, never the local `main`: a worktree's local `main` lags behind merges and flags code that is already on main.

Both end on a verdict line (on stderr): `✓ No findings in N changed files`, or `⚠ dead code: 1 issue · complexity: 1 finding (warn)`. A warn verdict exits 0 but is still a finding your change introduced: fix it or say why in the PR. Read it with `pnpm fallow:ci 2>&1 | tail -3`.

## What CI enforces

- **Gate:** `new-only` — PRs fail only on findings **introduced** in changed files.
- **Baselines:** committed under [`fallow-baselines/`](../../fallow-baselines/) so existing debt does not block merges.
- **Severity:** `boundary-violation` is **error**; unused code and duplication are **warn** until debt is reduced.

## Architecture boundaries

Fallow enforces the hardest rules from [`.agents/rules/10-architecture.md`](../../.agents/rules/10-architecture.md):

- `src/game/core/**` may import only from `core` and `shared`
- `src/shared/**` may import only from `shared`

`fallow architecture` and `fallow audit` check these; `fallow dead-code` no longer does. The baselines deliberately leave them out.

Add more zones/rules one at a time after fixing any violations they surface.

## Exit codes

| Command                      | Exit 1 means                                             |
| ---------------------------- | -------------------------------------------------------- |
| `fallow:health`              | Never (uses `--report-only`; findings are informational) |
| `fallow:audit` / `fallow:ci` | New error-severity findings in changed files             |
| `fallow` (bare)              | Issues found anywhere in the repo                        |

Plain `fallow health` without `--report-only` exits 1 when any function exceeds complexity thresholds — that is normal Fallow behavior, not a runtime crash.

## Baseline maintenance

Regenerate baselines after intentional cleanup (not after every PR):

```bash
pnpm fallow:baseline
git add fallow-baselines/
```

Commit the updated JSON when issue counts drop on purpose. The script is a node runner (`scripts/fallow-baseline.mjs`) so it works under cmd.exe too.

## Known warn-tier debt (actionable, not suppressed)

Dead code and duplication are at zero; keep them there. A new unused export or same-named export in two modules is a finding your change introduced: remove it, unexport it, or give one side its domain name.

Fallow 4 counts each `?.` as a branch, so the upgrade (2026-12-31) put 13 unchanged functions over the limits. They are in the health baseline as existing debt.

What remains is complexity: moderate-tier functions, mostly scene `update` loops, dispatchers, and type guards. Many are flagged on CRAP alone, which Fallow estimates statically (no coverage data), so a test for the function lowers it as well as a split does. Split a function when a named step reads better, not just to pass the threshold.

Do not add blanket ignores unless the finding is a proven false positive. Prefer `// fallow-ignore-next-line <rule-name>` on stable, intentional exceptions.

## Agent usage

When analyzing or cleaning code:

1. Read [`.agents/skills/fallow/SKILL.md`](../../.agents/skills/fallow/SKILL.md).
2. Use `--format json --quiet 2>/dev/null` and append `|| true` for shell calls.
3. Run `fallow fix --dry-run` before any auto-fix.
4. Never enable Fallow telemetry on the user's behalf.
