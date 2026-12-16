---
name: nana-threejs-game-development
description: Plan, implement, debug, and verify browser-game changes in this repository's vanilla Three.js project. Use for gameplay, input, camera, scenes, rendering, performance, UI, builds, and game QA; read the character-authoring skill as well when a task changes 3D characters.
metadata:
  project: NANA
  version: "1.0"
---

# NANA Three.js game development

Use this skill for changes to the playable game, not as permission to redesign unrelated editions or introduce a new engine.

## First inspect

1. Read the root `AGENTS.md`; it contains the live-preview and active-edition requirements.
2. Check the active branch/status, `package.json`, `package-lock.json`, and the relevant tests before editing.
3. Identify the edition being served. The Vite configs alias edition modules (for example, `vite.nocturnal.config.js` maps `memories.js` and `guest.js`); follow the selected config instead of copying or merging edition content.
4. Trace the existing ownership path for the requested feature before adding a parallel system. The main Three.js scene and animation loop live in `src/main.js`; camera/input behavior is in `src/controls.js`; edition content and UI are kept in their own modules.

## Project guardrails

- Preserve the existing vanilla Three.js/WebGL stack and installed Three.js version. Verify version-sensitive APIs against `package-lock.json` and the installed package before using them.
- Keep simulation/state decisions separate from visual meshes where the current system already does so. Do not make a rendered object the source of truth for gameplay state.
- Keep all editions isolated. Only change the edition requested; use its Vite config and edition-specific content/guest modules for verification.
- Preserve desktop and touch controls, safe-area layout, keyboard accessibility, and the game's existing pause/transition behavior.
- Prefer the existing geometry/material helpers and local/procedural assets. Do not add runtime CDN loads, telemetry, remote model generators, credentials, or unrelated dependencies.
- Avoid new per-frame allocations, lights, shader variants, and draw calls unless measured need justifies them. Dispose listeners, geometries, materials, and GPU resources when adding a lifecycle that can be reopened.
- Respect the user's stated visual and narrative constraints. Do not change a second character or edition as a side effect of a targeted change.

## Implementation workflow

1. State the narrow behavior/visual change and its acceptance criteria before editing.
2. Reuse the current feature's module and public interfaces. Keep new helpers small and deterministic; avoid hidden URL, local-storage, or global-window dependencies unless the feature already uses them.
3. Add a focused regression test for the behavior and the edition/isolation boundary. Prefer behavior tests; use source assertions only where the project has no importable seam.
4. For visual work, run the correct local preview, inspect a screenshot at the actual target viewport, and iterate. Do not claim visual success from a build alone.

## Verification

- Run `npm test` for the full suite.
- Run the requested edition build, such as `npm run build:nocturnal`; use `npm run build` when the change can affect shared output.
- Run `node --check` on edited JavaScript and `git diff --check`.
- Keep the live Vite preview on port 5173 as required by `AGENTS.md`; use the matching `dev:*` script and confirm the server is still responding.
- Report any visual review that could not be performed and distinguish non-blocking build warnings from failures.
