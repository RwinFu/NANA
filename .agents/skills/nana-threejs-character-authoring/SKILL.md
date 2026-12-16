---
name: nana-threejs-character-authoring
description: Design, modify, animate, and visually review this game's Three.js characters, faces, clothing, materials, and poses. Use when a task touches a 3D character or asks for a character screenshot; load the game-development skill too if gameplay or shared scene behavior changes.
metadata:
  project: NANA
  version: "1.0"
---

# NANA 3D character authoring

## Read the project-specific sources

- `src/characters.js` owns the couple's procedural meshes, garment geometry, poses, and character hierarchy.
- `src/likeness.js` owns face likeness details such as eyes, makeup, and glasses.
- `src/charpalette.js` and the edition's content/guest modules own palettes and look choices.
- `tests/birthday-duo.test.js` covers important Fatemeh/Mahshid isolation rules.
- `tools/nocturnal-media/characters.html` is the development-only character viewer; its dev URL is `/nocturnal-think/tools/characters` while `npm run dev:nocturnal` is running.

## Coordinate and ownership rules

- Character geometry uses +Y as up and +Z as the front. Check the existing local coordinate system before placing new surfaces.
- Preserve the existing parent groups, scale, pose/update paths, and names used by animation or tests. A static detail should move with its owning body group.
- Keep each character's look scoped to the correct edition and identity. For Fatemeh-only work, verify Mahshid's face, outfit, and materials remain unchanged.
- Reuse the local `part`, `physMat`, palette, and procedural texture helpers where appropriate. Give new meshes meaningful `name` values for inspection.
- Keep geometry deterministic and lightweight for the game's target devices. Do not add network-loaded models, external image URLs, secret keys, or a new rendering framework without an explicit request.

## Character-change workflow

1. Inspect the current front/side/three-quarter silhouette and identify which group/material owns the feature.
2. Agree on the visual boundary: what changes, what must remain visible, and which other character/edition must remain untouched.
3. Make the smallest local geometry/material/pose change. Avoid fixing a clothing opening by leaving an accidental full-length gap; model a continuous garment surface and a deliberate neckline/edge instead.
4. Open `/nocturnal-think/tools/characters` on the live preview. Drag to orbit, scroll/pinch to zoom, switch characters, reset the front view, and use **ذخیره PNG** for a direct model capture without playing through levels.
5. Inspect at least the front and one three-quarter/side view. Confirm the garment follows the torso, tattoo/face details are not occluded unexpectedly, and nothing floats or clips.
6. Add or update regression tests for appearance settings and cross-character isolation; run the relevant build and full test suite.

## Completion notes

Report the edited character and edition, the views/screenshots actually inspected, tests/builds run, and any remaining visual uncertainty. A successful compile is not a substitute for looking at the model.
