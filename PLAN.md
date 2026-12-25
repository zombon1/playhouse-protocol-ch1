# PLAN.md — Vertical Slice Implementation Plan

All slices are ordered by dependency, self-contained, shippable, and verifiable via automated tests (`npm test` + `npm run lint` + `npm run build`) and playable in the browser. Every large (`L`) feature has been split into Small (`S`) or Medium (`M`) slices, and every source file remains strictly under ~250 lines.

---

## Slice 1 (MVP): 3D Room with First-Person Mouse Look & WASD Movement
- **Size:** `S`
- **Goal:** Deliver a playable 3D room (`Zone 1` Reception Lobby shell) that the player can walk around in using first-person Pointer Lock mouse look and `WASD` movement with wall collision. Nothing else.
- **Files Touched:**
  - `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `index.html`
  - `src/types/game.ts`
  - `src/core/input.ts`
  - `src/core/player.ts`
  - `src/core/renderer.ts`
  - `src/world/textures.ts`
  - `src/world/worldBuilder.ts`
  - `src/main.ts`
  - `tests/player.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies `PlayerController` updates yaw/pitch from mouse deltas (clamping vertical pitch) and moves position along the horizontal plane with `WASD` while resolving room AABB wall collisions.
  - **End-to-End Playable:** Player clicks the canvas to lock the pointer, looks around the 3D room smoothly with the mouse, and walks around with `WASD` without clipping through walls.

---

## Slice 2: Sprint & Crouch Movement Mechanics
- **Size:** `S`
- **Goal:** Add sprint (`Shift`) and crouch (`Ctrl`/`C`) states to `PlayerController`, adjusting movement speed, eye-height camera interpolation, and collision capsule height so the player can duck under low clearances.
- **Files Touched:**
  - `src/core/input.ts`
  - `src/core/player.ts`
  - `tests/player.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies sprint speed multiplier, crouch speed reduction, lowered camera eye height when crouched, and refusal to uncrouch when underneath a low ceiling AABB.
  - **End-to-End Playable:** Player sprints across the room with `Shift` and crouches smoothly with `Ctrl`/`C` to lowers their viewpoint.

---

## Slice 3: Settings Store & Title/Pause Settings UI
- **Size:** `S`
- **Goal:** Add the persistent `SettingsStore` (`localStorage`) and HTML5/CSS3 Title & Pause menus allowing the player to adjust Mouse Sensitivity, FOV, Master Volume, Motion Blur, and Camera Shake.
- **Files Touched:**
  - `src/state/settings.ts`
  - `src/ui/menus.ts`
  - `src/core/player.ts`
  - `src/core/renderer.ts`
  - `src/main.ts`
  - `tests/settings.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies `SettingsStore` clamps, updates, and persists all 5 settings (`mouseSensitivity`, `fov`, `masterVolume`, `motionBlur`, `cameraShake`) to `localStorage`.
  - **End-to-End Playable:** Player opens Settings from the Title or Pause menu (`Esc`), adjusts FOV and Mouse Sensitivity sliders, resumes the game, and feels the immediate camera/look changes (which persist on page reload).

---

## Slice 4: Single-Hand GrabPack Launch & Retract Mechanic
- **Size:** `M`
- **Goal:** Implement the extendable Blue Left Hand GrabPack (`grabpack.ts`) with a 3D cable tether, raycast target hit detection, extension/retraction state machine, and procedural Web Audio launch/retract sound effects.
- **Files Touched:**
  - `src/mechanics/grabpack.ts`
  - `src/core/audio.ts`
  - `src/ui/hud.ts`
  - `src/main.ts`
  - `tests/grabpack.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies `GrabPack` state transitions (`IDLE` → `EXTENDING` → `ATTACHED` → `RETRACTING` → `IDLE`), max cable reach limit, and retraction speed calculation.
  - **End-to-End Playable:** Player left-clicks to fire the Blue Hand across the room onto a surface, sees the taut cable connecting the hand to the player, and watches/hears it snap back on release.

---

## Slice 5: Handprint Scanner with 5-Second Hold Progress
- **Size:** `S`
- **Goal:** Add the interactive handprint scanner prop and HUD progress ring that requires the GrabPack Blue Hand to stay attached for a continuous 5-second scan with rising pitch audio feedback, resetting if retracted early.
- **Files Touched:**
  - `src/mechanics/grabpack.ts`
  - `src/world/worldBuilder.ts`
  - `src/ui/hud.ts`
  - `src/core/audio.ts`
  - `tests/grabpack.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies `ScannerController` increments hold progress while the matching GrabPack hand is attached, resets to `0` on early detachment, and transitions to `COMPLETED` at `5.0` seconds.
  - **End-to-End Playable:** Player fires the Blue Hand at the wall-mounted handprint scanner, holds for 5 seconds while watching the HUD progress ring fill, and sees the scanner turn green (or reset if released early).

---

## Slice 6: Security Shutter Door Opening & Zone 2 Transition
- **Size:** `S`
- **Goal:** Connect the completed handprint scanner to an animated security shutter door and corridor leading into `Zone 2`, updating the dynamic door AABB collider so the player can walk through once raised.
- **Files Touched:**
  - `src/world/worldBuilder.ts`
  - `src/core/player.ts`
  - `src/main.ts`
  - `tests/world.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies the shutter door collider blocks passage while `CLOSED`/`OPENING` and removes collision blocking once `OPEN` after the scanner completes.
  - **End-to-End Playable:** Player completes the 5-second scan, watches the heavy security shutter door slide upward with mechanical audio, and walks through the doorway into `Zone 2`.

---

## Slice 7: Checkpoint Save Store & Auto-Save on Zone Transition
- **Size:** `S`
- **Goal:** Implement `GameStateStore` (`src/state/store.ts`) to persist player zone, checkpoint state, and unlocked flags to `localStorage`, automatically saving when crossing into a new zone and displaying a HUD auto-save indicator.
- **Files Touched:**
  - `src/state/store.ts`
  - `src/ui/hud.ts`
  - `src/ui/menus.ts`
  - `src/main.ts`
  - `tests/store.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies `GameStateStore` serializes/deserializes checkpoint state to `localStorage`, triggers auto-save on zone changes, and restores the saved zone on `Continue`.
  - **End-to-End Playable:** Player walks through the open shutter door into `Zone 2`, sees the HUD auto-save indicator, refreshes the browser, clicks "Continue", and spawns directly at the `Zone 2` checkpoint.

---

## Slice 8: Zone 1 Complete — Gift Shop Clue, 4-Color Security Keypad & Collectible VHS/CRT System
- **Size:** `M`
- **Goal:** Complete Beat 1 of Chapter 1: add the Gift Shop with the hanging 4-color train clue (`Green → Pink → Yellow → Red`), the interactive 4-color keypad locking the Security Room, collectible VHS tapes + CRT TV playback with scanlines/subtitles/synthesized voice, and unlocking the GrabPack inside the Security Room instead of starting with it equipped.
- **Files Touched:**
  - `src/mechanics/puzzles.ts`
  - `src/mechanics/vhsPlayer.ts`
  - `src/world/zonesEarly.ts`
  - `src/world/worldBuilder.ts`
  - `src/ui/hud.ts`
  - `tests/puzzles.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies the 4-color keypad rejects wrong sequences, resets cleanly, and unlocks the Security Door on the exact 4-color sequence; verifies VHS collection and playback state transitions.
  - **End-to-End Playable:** Player picks up the Green VHS tape at Reception, inserts it into the Green VCR, reads the Gift Shop train colors, enters the 4 colors on the keypad, enters the Security Room, watches the Blue VHS tape, and equips the Blue Hand GrabPack.

---

## Slice 9: The Stitched Feral Dog Monster Rig ("Patches") + Zone 2 Rotunda Reveal & Blackout
- **Size:** `M`
- **Goal:** Build the articulated 3D stitched-together feral dog monster ("Patches") with procedural patchwork fur, cross-stitch seams, split lupine jaw with teeth, and multi-jointed limbs. Place Patches on the central Rotunda pedestal (`Zone 2`), trigger the facility power outage when scanning the main corridor gate, dangle the Power Room key from Patches' raised paw, and make Patches vanish from the pedestal once power is restored.
- **Files Touched:**
  - `src/monster/patchesModel.ts`
  - `src/monster/patchesAnimator.ts`
  - `src/world/zonesEarly.ts`
  - `src/core/audio.ts`
  - `tests/store.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies monster state transitions (`STATUE` → `KEY_DANGLING` → `VANISHED` after power restoration) and Zone 2 blackout trigger rules.
  - **End-to-End Playable:** Player enters the Rotunda, sees the 14-foot stitched dog statue breathing subtly on the pedestal, triggers the blackout at the locked gate, and yanks the Power Room key from Patches' raised paw using the Blue Hand.

---

## Slice 10: Conductive Pole Wire-Routing Engine + Zone 3 Power Room Puzzle
- **Size:** `M`
- **Goal:** Implement the electrical tether routing mechanic (`wireCircuit.ts`) where a live power socket connects through the GrabPack cable around conductive metal poles to energize a breaker, plus the Zone 3 Power Room level and the scripted ceiling-vent limb scare.
- **Files Touched:**
  - `src/mechanics/wireCircuit.ts`
  - `src/mechanics/grabpack.ts`
  - `src/world/zonesEarly.ts`
  - `tests/wireCircuit.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies `WireCircuitSolver` tracks live socket connection, validates max tether length, detects line-segment intersection around required conductive poles, and fires breaker completion only when all poles are wrapped and connected to the receptor.
  - **End-to-End Playable:** Player unlocks the Power Room, witnesses Patches' stitched arm yank debris into a ceiling vent, routes power from the live socket around 2 conductive poles to the breaker, restores facility lights, and returns to the Rotunda to find the pedestal empty.

---

## Slice 11: Zone 4 Crane Hub (Red Right Hand Unlock) & Zone 5 "Make-A-Friend" Assembly Hall
- **Size:** `M`
- **Goal:** Build Zones 4 and 5: collect 4 fuse modules in the Crane Hub while catching a stalking glimpse of Patches retreating into an upper doorway, route upper-balcony power, lower the overhead crane to unlock the **Red Right Hand**, open the dual-hand scanner hatch, route the multi-level catwalk power circuit in the Assembly Hall, pull the 3 machine levers (Molding → Painting → Assembling), and place the finished toy on the exit pedestal.
- **Files Touched:**
  - `src/world/zonesMid.ts`
  - `src/mechanics/puzzles.ts`
  - `src/mechanics/grabpack.ts`
  - `src/world/worldBuilder.ts`
  - `tests/puzzles.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies 4-fuse collection state, dual-hand simultaneous scanner requirement (`leftHand` + `rightHand` active), and the 3-stage Make-A-Friend machine state machine (`UNPOWERED` → `POWERED` → `MOLDING` → `PAINTING` → `ASSEMBLED` → `TOY_PLACED`).
  - **End-to-End Playable:** Player unlocks the Red Hand, opens the dual-hand hatch, powers the Assembly Machine across the catwalks, pulls all 3 levers, places the finished toy by the dark exit corridor, and triggers Patches emerging on all fours from the darkness.

---

## Slice 12: Zone 6 High-Intensity Vent Chase — Feral AI, Interactive Blast Doors & Scripted Near-Miss Scares
- **Size:** `M`
- **Goal:** Build the claustrophobic conveyor-vent chase sequence (`chaseDirector.ts` & `zonesFinale.ts`): auto-save checkpoint at chase start, rubber-banded feral quadrupedal pursuit by Patches, **2 interactive blast doors** the player must grab and slam shut mid-sprint (with metallic dent/impact animations as Patches rams them), **1 jammed crouch-slide gate**, **2 scripted near-miss scares** (stitched paws and snapping jaws smashing through side vent grates with sparks and camera shake), and the **full-screen animated jumpscare** + static respawn if caught.
- **Files Touched:**
  - `src/monster/chaseDirector.ts`
  - `src/monster/patchesAnimator.ts`
  - `src/world/zonesFinale.ts`
  - `src/core/audio.ts`
  - `src/ui/menus.ts`
  - `tests/chaseDirector.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies `ChaseDirector` triggers near-miss scares at exact waypoint distances, enforces blast-door reaction windows (slamming adds monster delay; missing triggers capture/jumpscare), and resets cleanly to the Zone 6 checkpoint after a jumpscare.
  - **End-to-End Playable:** Player sprints into the vents as Patches charges behind on all fours, slams 2 blast doors shut with the GrabPack, ducks under the jammed gate, survives 2 grate-smash near-misses, or experiences the full-screen jaw-unhinging jumpscare and instant checkpoint retry.

---

## Slice 13: Catwalk Crate Finale & Patches Fall Sequence
- **Size:** `S`
- **Goal:** Implement the Catwalk climax where pulling down the suspended overhead crate with both GrabPack hands within the 6-second window crashes the catwalk, sends Patches tumbling off the pipes into the fog below, and unlocks the path to `Zone 7`.
- **Files Touched:**
  - `src/monster/chaseDirector.ts`
  - `src/monster/patchesAnimator.ts`
  - `src/world/zonesFinale.ts`
  - `src/state/store.ts`
  - `src/main.ts`
  - `tests/chaseDirector.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies dual-hand crate pull within the 6-second window transitions Patches to `CATWALK_FALL` and unlocks `Zone 7` access, while missing the window triggers capture and checkpoint reset.
  - **End-to-End Playable:** Player bursts onto the catwalk, grabs both overhead crate handles within 6 seconds to drop Patches into the abyss, and sees the path forward to `Zone 7` open.

---

## Slice 14: Zone 7 Victorian Parlor, Final VHS Tape & Display Case Ending
- **Size:** `S`
- **Goal:** Build `Zone 7` with the Victorian floral parlor room, the final collectible VHS tape and CRT playback, and the illuminated display case cliffhanger that triggers the Chapter 1 completion screen.
- **Files Touched:**
  - `src/world/zonesFinale.ts`
  - `src/world/textures.ts`
  - `src/state/store.ts`
  - `src/ui/menus.ts`
  - `src/main.ts`
  - `tests/world.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies `Zone 7` checkpoint/flag state, final VHS tape playback trigger, and display case interaction transitioning the game to Chapter 1 completion.
  - **End-to-End Playable:** Player walks across the catwalk into the Victorian parlor room, plays the final VHS tape on the CRT, and opens the illuminated display case to trigger the Chapter 1 completion screen.

---

## Slice 15: GitHub Actions CI Guardrail
- **Size:** `S`
- **Goal:** Add the GitHub Actions CI workflow to automatically run linting, type-checking, unit tests, and the production build on every push and pull request.
- **Files Touched:**
  - `.github/workflows/ci.yml`
- **Acceptance Test:**
  - **Automated:** `npm run lint`, `npm test`, and `npm run build` all pass with zero warnings or errors, and `.github/workflows/ci.yml` runs those exact checks on push and pull request events.
  - **End-to-End Playable:** Pushing a commit to GitHub triggers the workflow and reports a green check across lint, type-check, tests, and build.

