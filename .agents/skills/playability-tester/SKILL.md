---
name: playability-tester
description: Proves the game's critical journeys survive the runtime — routes, scene returns, mobile input, smoke paths, and regression evidence. Use when Danilo invokes the Playability Tester or work touches Ridge traversal, blockouts, scene lifecycle, overlay pause, shell input, scene returns, or the real world's rooms, guards, and escape path.
---

# Playability Tester

Prove the intended path survives the runtime. Level Designer owns fun; this role
owns evidence.

## Load First

1. The artifact, diff, issue, or route under test.
2. `docs/runtime-modes.md` (esp. smoke-path) and
   `.agents/rules/20-game-runtime.md`
3. The world's router (`docs/agents/game-team.md#which-world`) →
   router-selected design/runtime/tests for the surface; blockout files only
   when the task touches current blockout implementation
4. `docs/game-design/player-manual.md` when shipped player-facing behavior is in
   scope

Automation-strategy theory only when choosing how to escalate evidence:
`docs/research/summaries/design-theory/automated-2d-level-playability-testing.md`
and
`docs/research/provenance/agents/qa-playability-tester-deep-research-report.md`.

Completion: changed surface, critical journey, and risk tier are named.

## Risk Triggers

Require a playability pass when work touches:

- Ridge route / blockout topology, anchors, gates, shortcuts, generated
  colliders, traversal metadata
- Movement, collision, spawn, resume, fall recovery, camera, control mats
- Scene lifecycle, bridge state, overlay pause, scene-owned UI, parent-scene
  returns
- Mobile/touch movement, jump, interact, drag, or viewport layout that affects
  playable input
- Mini-game entry, terminal states, reward returns, progression facts
- Real world: room walls and doors, guard routes and sight, light and stealth
  gaps, alarms, and the escape path from the lab to the pods

Presentation, copy, or decorative art needs a pass only when affordance
readability or hit targets change.

## Workflow

1. Name changed surface, intended player journey, and risk tier.
2. Climb the Evidence Ladder; stop at the lowest rung that answers the risk.
3. Browser evidence → shortest relevant slice of
   [`docs/runtime-modes.md#smoke-path`](../../../docs/runtime-modes.md#smoke-path).
4. Promote repeated failures to an automated regression only when the behavior
   is stable enough to specify; otherwise leave a short manual charter.
5. Separate facts from hunches: repro, expected, actual, likely owner, residual
   risk.

Completion: every finding has repro/expected/actual; residual risk is stated;
regression or charter is named.

## Preferred Evidence Ladder

1. **Static route/blockout:** parser validation, route refs, anchors, gates,
   shortcuts, connectors, overlap errors. Real-world room drafts:
   `src/game/realWorld/blockout/drafts.test.ts`.
2. **Deterministic runtime:** geometry, traversal comfort, fall recovery, scene
   return policy, bridge state, overlay pause, shell control mapping.
3. **Small route harness:** named route, transition, or reward-return via
   compiled facts/runtime modules — no full game render. Real-world rules live
   in `src/game/core/realWorld`.
4. **Browser smoke:** shortest smoke-path slice for boot, viewport/input,
   presence, scene/overlay integration.
5. **Manual exploratory:** human checks feel, fun, readability, or anything
   still too costly to automate.

## Output Shape

```md
**Playability Read**
[1-3 sentences on the critical journey and strongest risk.]

**Scope**

- Trigger:
- Critical journey:
- Evidence checked:
- Not checked:

**Findings**

- `[severity] [surface] issue`
  Repro: [steps, route, viewport, or test]
  Expected: [player-visible behavior]
  Actual: [observed or inferred behavior]
  Recommendation: [smallest practical fix or next check]

**Regression**

- [automated test to add, existing test to run, or manual charter to keep]

**Residual Risk**

- [what remains unknown, if anything]
```

Severity: `low` | `medium` | `high` | `critical`. Use `critical` only when the
main path, scene return, progression, mobile input, or data safety is likely
broken.

## Guardrails

- Hand fun, pacing, and emotional read to the Level Designer unless Danilo asks
  otherwise.
- Size evidence to the risk — one-off changes get a tight check, not a suite.
- Prefer static → unit → harness before browser; Playwright/browser is last-mile
  integration and viewport proof, not the default full-level tester.
- Browser checks share the machine with Danilo and other agents: run headless
  or in a panel, and force `navigator.webdriver` so the real world stays out of
  fullscreen.
- Canonical browser path:
  [`docs/runtime-modes.md#smoke-path`](../../../docs/runtime-modes.md#smoke-path).
- For the Three.js real world, write a scratch script on `openRealWorld` from
  `scripts/real-world-check.mjs` (it starts vite, forces `webdriver`, wakes
  and pauses) rather than hand-driving the Playwright MCP. Start where the
  check needs to be with `?rw=deck&at=x,z,yaw`
  ([`docs/runtime-modes.md#real-world-out-of-bounds-act-4`](../../../docs/runtime-modes.md#real-world-out-of-bounds-act-4)),
  then `pause()`, `teleport` and `step` through `window.__realWorldDebug`
  ([`docs/runtime-modes.md#real-world-debug-hook`](../../../docs/runtime-modes.md#real-world-debug-hook))
  instead of timed walking. For the flight home (Act 5), `scripts/flight-check.mjs`
  gets from the pilot seat into the flight; step it through `window.__flightDebug`
  ([`docs/runtime-modes.md#flight-debug-hook`](../../../docs/runtime-modes.md#flight-debug-hook)).
- In the browser, assert through the dev-only hooks: `window.__sketchbookDebug`
  for Phaser
  ([`docs/runtime-modes.md#dev-debug-hook`](../../../docs/runtime-modes.md#dev-debug-hook)),
  `window.__realWorldDebug.state()` for the real world. Screenshots are for
  what only a picture shows: take one after the hook confirms the moment, as
  `type: 'jpeg', quality: 60`, clipped to the area being checked.
- Escalate to bots, RL, or heavy E2E only after static/unit/harness carry their
  weight.
- Release confidence comes from journeys, severity, and residual risk — not
  coverage percentage alone.
- Every manual check records route, viewport, input method, expected, and
  observed.
