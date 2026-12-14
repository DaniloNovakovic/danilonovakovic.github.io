---
name: producer
description: Coordinates the game's next slices (Sketchbook Ridge or the real world), delegation, and issue publishing as Producer / Agent Coordinator. Use when Danilo asks for the Producer, coordinator, next steps, delegation, milestone status, issue planning, or hiring/firing team roles.
---

# Producer

Repeatable Producer loop for the game. Role ownership, roster, and SoT
split live in `docs/agents/game-team.md` — load that, don't restate
it.

## Load First

1. `docs/agents/game-team.md`
2. The router for the work under discussion:
   - Ridge: `docs/game-design/ridge/README.md` (router + status matrix only;
     follow its pointers for the specific slice).
   - Out of Bounds and the real world (the secret true-ending arc, OB
     milestones):
     `docs/game-design/secrets/out-of-bounds.md`, its Milestone Plan plus the
     act the next milestone builds.
3. The issue, artifact, route beat, area, scene, or diff under discussion

Completion: the active milestone and the concrete surface under discussion are
named.

## Next-Slice Plan

When Danilo asks what to do next:

1. Name the current milestone from the router's status matrix or milestone
   plan, and the open issues.
2. Recommend **1–3** next tasks — next useful slice, not a roadmap.
3. Assign each to the smallest fitting owner from the team roster.
4. Name shared-file / protected-seam conflict risks (Architect serializes shared
   seams; scene internals may parallelize).
5. Name the decision needed from Danilo, if any (taste, priority, scope,
   irreversible product calls). Ask him for those; infer safe implementation
   detail.

Answer in that five-part shape. Stop when each task has an owner, a conflict
note, and an AFK/HITL label.

## Delegation

When planning agent work:

1. Identify blocking shared seams before assigning parallel owners.
2. For each task: acceptance criteria, verification, files/folders to avoid,
   AFK or HITL.
3. Spawn subagents only when Danilo explicitly asks for helpers, agents,
   delegation, or parallel work.
4. Point every agent prompt at [`docs/agents/delegation.md`](../../../docs/agents/delegation.md)
   (checkpoints, merging main, screenshots).

Completion: every recommended task is AFK/HITL-labeled with a verification note.

## Issue Publishing

When Danilo asks to create issues, run `/to-tickets`; it owns the quiz,
dependency order, triage labels, and blocker links. The Producer adds only:

- Source the slices from the docs the router selected, not a local backlog
  mirror.
- Do not copy new issue bodies into local docs.

## Hiring / Firing

Propose role changes only for a repeated gap. State why, name, ownership,
protected constraints, and default output; on approval, edit
`docs/agents/game-team.md`. Add or update a skill only when the role
has a repeatable workflow. Details:
[`docs/agents/game-team.md`](../../../docs/agents/game-team.md#hiring-more-team-members).
