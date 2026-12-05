# Repository guidance for AI agents

This file is the shared instructions file for all AI coding agents working in
this repository (Claude, Codex, Gemini, etc.), not just one vendor's tool.

## Working with the owner

The owner is not a programmer and cannot debug or fix the code on their own.

- Report results in plain language: what changed in the game, what to look at,
  and anything they need to decide. Keep it short.
- Do not explain how things work under the hood (file internals, math, rendering
  or export pipelines, test mechanics) unless they ask.
- If something is broken or risky, say so plainly and propose the fix, rather
  than explaining the mechanism and leaving them to act on it.
- Do not push changes to GitHub automatically; always ask the owner for
  confirmation before running `git push`.

## Commands

- `npm install` — install dependencies
- `npm run dev` — start the Vite dev server; `npm run dev:lan` binds `0.0.0.0` for testing from another device on the LAN
- `npm run build` — type-check (`tsc`), produce the production bundle, then inject the offline precache manifest
- `npm test` — run all headless gameplay tests (`node --test --experimental-strip-types tests/*.test.ts`); requires Node 22.18+
- `node --test --experimental-strip-types tests/simulation.test.ts` — run a single test file the same way
- `npm run assets:goose` / `assets:goose:author` — export the goose glTF from the Blender source (`--author` also regenerates authoring artifacts)
- `npm run assets:janitor` / `assets:kids` / `assets:cafe` — regenerate procedural janitor/splash-kid/coffee-shop-people glTF assets from their generator scripts

There is no separate lint script; `tsc` (run via `npm run build`) is the type-checking gate.

## Architecture

- `src/game/simulation/` is the authoritative gameplay layer: fixed-step state, typed commands/events, and objectives. It has no DOM, Three.js, or audio dependencies — see the rules below.
- `src/game/Game.ts` is the presentation loop that wires input, camera, and rendering to the simulation; it does not decide gameplay outcomes.
- World content is data-driven: `src/game/worldAssets.ts` (catalog of render/collision/occlusion metadata), `src/game/worldLayout.ts` (chunked area documents, browser drafts, import/export), and `src/game/worldLevel.ts` (renderer-independent collision/chunk queries) work together; `src/game/WorldView.ts` renders an authored area and `src/game/WorldEditor.ts` is the in-game builder (`?edit`).
- `src/game/content/plaza-layout.json` and `src/game/plazaLayout.ts`/`plazaLevel.ts` are the legacy plaza-only layout format, retained for automatic migration into the newer world-document format.
- `legacy/phaser-prototype/` (2D) and `scenes/`/`scripts/` (Godot) are earlier prototypes kept for reference only — the active game is the Three.js code under `src/`.
- Full project layout and per-file descriptions are in [README.md](README.md#project-layout).

## Gameplay development rules

Read `docs/game-architecture.md` before changing gameplay or adding areas. It is
the project's development direction and distinguishes implemented systems from
future acceptance gates.

- Keep one fixed gameplay step. Route input through commands and emit events only
  for resolved actions. Keep presentation events separate from durable world facts.
- Use independent outcome-based objectives with stable IDs. Do not make a linear
  mission index, end play at an area boundary, or erase progress on being caught.
  Give every task in `src/game/challenges.ts` an `areaId`: it decides which level's
  to-do list shows the task, while completion is still checked in every area (the
  coffee shop's tip-jar task finishes out in the square).
- Add objects with shared affordances and persistent identity. Humans and the goose
  must use the same interaction rules; crossing neighborhoods must preserve items.
- Human AI acts on perception and remembered observations, not knowledge of hidden
  live positions. Setbacks are non-violent and recoverable.
- Keep traversal, sight blocking, hearing, and cover distinct. Shared authored data
  must keep visual obstacles consistent with their gameplay behavior.
- Follow the garden milestones before expanding the village. Do not claim future
  physics, NPC, music, or persistence capabilities are already implemented.
- Preserve the cel-shaded art direction in README.md and use the shared palette and
  toon material factory for visual additions.
- Run `npm test` and `npm run build` for gameplay changes. Add behavioral regression
  coverage for new gameplay invariants; do not require browser UI to test rules.
- Write tests only for logic: rules, behavior, state changes, and calculations.
  Do not write tests that pin constants or tuning values, or that check where an
  asset sits in the world or how big it is; check those by looking in the browser.

## Game UI look

Menus and on-screen messages follow Untitled Goose Game's paper-and-objects style
([reference screens](https://www.gameuidatabase.com/gameData.php?id=258)). The
to-do list, settings and Play together menus are the worked examples (markup in
`index.html`, styles at the end of `src/style.css`).

- **Few words.** Each screen gets a title and at most one short line; the rest is
  choices. Status messages are a few words ("Sam joined!", "Can't reach Sam.
  Same Wi‑Fi?"). Put extra help on a yellow sticky note beside the sheet, not in
  the sheet.
- **Menus are a typed notebook sheet** on flat blue (`.options-menu`,
  `.options-sheet`): hole-punched left edge, torn corner, italic typewriter text,
  title as `~~~ TITLE ~~~`. Settings are rows with a lowercase label on the left
  and `< VALUE >` on the right (`.options-row`); actions are underlined
  `[bracketed]` links (`.options-link`); the bottom button is `back`, and it goes
  one page back, not straight to the game.
- **Player lists and notes are handwritten** on lined school paper (`.todo-list`,
  `.task-strip`); finished items are crossed out.
- **Little on screen during play.** Show news briefly (a torn strip slides up and
  away) instead of opening panels over the game.
- Use the `--notebook-*`, `--options-blue`, `--sticky-yellow`, `--type-font` and
  `--hand-font` tokens in `src/style.css`; don't add new hard-coded UI colors.

## Adding a world asset

Follow this checklist for each new prop, landmark, or building (see
`src/game/GasMeterBankView.ts` and the `oldtown.gas-meter-bank` entries for a
worked example).

1. **Model.** Prefer a procedural Three.js builder in its own
   `src/game/<Name>View.ts` that returns a `THREE.Group`, built only from
   `toonMaterial()` meshes. Use a GLB under `assets/props/` loaded like
   `TrashCanView.ts` only when the shape needs Blender; convert its materials to
   toon materials by name. Model in meters, ground at `y = 0`, and face local `+z`
   away from any wall it mounts against.
2. **Colors.** Add a named group to `src/game/palette.ts`; never hard-code hex
   colors in the builder.
3. **Catalog.** Add an entry to `WORLD_ASSETS` in `src/game/worldAssets.ts` with a
   stable `<area>.<name>` ID, category, `halfWidth`/`halfDepth` that enclose the
   mesh, colliders that match what the goose should bump into, and
   `occludesCamera` for anything tall. Characters usually set `warnForOverlap:
   false`, so the editor won't flag them standing inside furniture — check by hand.
   Never delete or rename an asset ID that saved drafts may contain: a draft that
   names an unknown asset fails validation and is discarded whole, including the
   user's edits to other areas. Keep retired IDs in the catalog (label them
   "Retired…") and let the draft upgrade in step 6 move drafts off them.
   A new carryable also needs a `BEAK_GRIPS` entry (and, if people hold it, a
   `HAND_GRIPS` entry) in `src/game/WorldView.ts` saying where the goose's bill
   or a hand grips it; otherwise it hangs from a generic point.
4. **Renderer.** Add a `case` for the ID in `createWorldAssetView` in
   `src/game/PlazaWorld.ts`.
   Draw calls are the game's main performance cost, so `WorldView` automatically
   stops pieces under ~35 cm from casting shadows and combines the plain-colored
   pieces of anything that never moves into a few meshes (`src/game/staticMeshBake.ts`).
   Build each piece as its own `toonMaterial()` mesh as usual and let the bake
   combine them, rather than hand-merging. Anything with parts that move, hide, or
   change color after it is built must say so, or the bake will freeze those parts:
   expose `userData.update` / `userData.syncState` (see `CafePropsView.ts`), be a
   gameplay view class listed in `WorldView.addInstance`, or be carryable. Meshes with a texture or
   custom shader are left as their own mesh.
5. **Placement.** Insert the instance into `src/game/content/world-layout.json`
   by editing the text (re-serializing the file reformats the coffee-shop area).
   Keep it on paving inside a playable chunk; `generate-old-town-layout.mjs` is
   stale, so do not regenerate from it.
6. **Existing drafts.** Bump `canonicalRevision` in the JSON and add a
   `*_CONTENT_REVISION` constant plus an `add<Name>Content` step in
   `src/game/worldLayout.ts` (chained outermost in `loadWorldLayout`) that adds the
   instance once to older browser drafts. The same pattern covers renaming or
   restructuring existing instances, not just additions (see
   `renameNorthSouthRows`). When a whole room is rebuilt, a step can swap an older
   draft's copy of that one area for the canonical area and leave every other area
   as edited (see `replaceCoffeeShop`); tell the user their edits to that room were
   replaced. A saved draft always wins over canonical, so editing
   the JSON alone won't change an already-open editor tab until its draft
   migrates past the new revision. Update tests that assert the latest
   revision. Parallel asset branches will collide on this number; renumber when
   merging.
7. **Tests.** Test logic only (see the testing rule above). If you added a draft
   upgrade, check in `tests/oldTownRebuild.test.ts` that it adds the instance once
   without disturbing edits. To test collision behavior (where the goose is
   blocked, `resolveWorldAreaMovement`), place the asset in a test-built area
   rather than the canonical layout. Do not add tests for its bounds, footprint,
   or collider placement, and never assert where things sit in
   `world-layout.json` (no hard-coded coordinates, routes, or "does not overlap
   its neighbours" checks): the layout is still being arranged in the editor, so
   check placement by eye in step 8. When a behavioral test needs a placed
   object, read its position from the layout.
8. **Look at it.** Run `npm test` and `npm run build`, then view it in the browser:
   `?overview&dev&start=old-town-square.central-plaza` for placement, and a
   temporary close-up page that imports the builder for detail (delete it before
   committing). If the dev server redirects every page to the game, unregister the
   offline service worker in that browser first.

## Playtesting in the built-in browser

- The game pauses whenever the page loses focus, and in the app's browser pane it
  can stay paused after focus returns. With `?dev`, the running game is available
  as `gooseGame` in the page's console: call
  `gooseGame.pauseReasons.set("hidden", false)` and
  `gooseGame.pauseReasons.set("focus", false)`, then set `gooseGame.paused = false`.
  `gooseGame.simulation.setPlayerTransform({ x, y: 0, z }, heading)` moves the goose.
- Saved progress is written again when the page closes, so clearing
  `localStorage` while the game is open does not stick. Use Settings → Start over,
  or add `&fresh` to a `?dev` URL to play with an empty to-do list without erasing it.
- The pane is often small; set a viewport size (e.g. 900×700) before judging
  detail, and reload afterwards so the canvas resizes.

## Prototyping character animation

Iterate on character clips and character meshes in a lab page before changing what
the game plays. The janitor lab (`/assets/characters/janitor/anim-lab.html`, source in
`src/dev/janitorLab/`) is the reference implementation; the goose has its own
`?animation` studio. Give other characters a lab in the same shape when they need
animation work.

1. **Build from source, not the export.** A lab builds the rig from the character's
   `*Model.ts` so edits hot-reload in about a second with no `npm run assets:*` step.
   Keep lab code under `src/dev/` so `tsc` checks it; it is not a production entry.
2. **Compare side by side.** Show 2–3 variants next to the clip the game ships
   today, each with a game-camera view plus orthographic side and front views, frame
   stepping, slow motion, and a treadmill floor at the clip's travel speed so foot
   sliding is visible. Label each variant with what it is trying so the user can
   give feedback by name ("A's bounce with C's arms").
3. **The user picks.** Present options and let the user choose and refine them;
   do not ship a clip they have not seen in the lab.
4. **Port, then keep the lab honest.** Move the chosen clip into the model's clip
   list, regenerate the GLB, and point the lab's "In game" cards at the exported
   clips so later variants are compared against what actually ships.
5. **Match locomotion to gameplay speed.** Walk-type clips must be generated for the
   speed the simulation moves the character at (e.g. `walkSpeed`/`jogSpeed` in
   `src/game/worldLevel.ts`); change the style and the speed together, never one
   alone. Gait styles with leg IK live in `src/game/janitorGaits.ts`.
6. **Respect the rig's joint directions.** For the humanoid rigs, forward is `-Z`:
   `+x` swings a hanging limb forward and leans the spine/neck/head back, knees bend
   with `-x`, elbows bend with `+x`, `+y` turns toward the character's left, and `+z`
   lifts the right side, so an arm moves out from the body with `-z` on the left
   shoulder and `+z` on the right. Probe an unfamiliar rig with a one-joint test pose
   in the lab before authoring clips, and keep a regression test like the janitor's
   hyperextension check.
8. **Measure hand and prop poses; don't eyeball them.** For poses that must land a
   hand somewhere (a cup at the lips, hands on a table, a book held in front), load
   the model headlessly, play the clip, and read the hand socket's world position,
   or search shoulder/elbow angles for a target point. Poses that looked right in
   the small lab views were off by 20 cm or more. Props held in both hands are
   easier parented to the chest than to one hand.
9. **Hair hugs the head.** Build hair as a shell around the head trimmed to a
   hairline (as `hairShell` in `CafePersonModel.ts` does). Tilting a sphere cap to
   clear the forehead moves the whole cap and lets the scalp poke through on top.
7. **Close-up checks.** Lab pages accept `?group=<tab>&zoom&paused` (plus `&only=<card name text>` and `&t=<seconds>`) so a specific
   view can be opened in a separate tab without disturbing the user's saved settings.
