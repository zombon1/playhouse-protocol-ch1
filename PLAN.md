# PLAN.md — Vertical Slice Implementation Plan

All slices are ordered by dependency, self-contained, shippable, and verifiable via automated tests (`npm test` + `npm run lint` + `npm run build`) and playable in the browser. Every large (`L`) feature has been split into Small (`S`) or Medium (`M`) slices, and every source file remains strictly under ~250 lines.

---

## Slice 1 (MVP): Playable 3D Room + First-Person Movement + Single-Hand GrabPack Door Scan + Settings & Checkpoint Store
- **Size:** `M`
- **Goal:** Deliver the smallest end-to-end playable version of the core *Poppy Playtime* loop: boot from Title Screen (or adjust Mouse Sens, FOV, Volume, Motion Blur, Camera Shake in Settings), walk/sprint/crouch inside the Reception Lobby (`Zone 1`), fire the extendable Blue Left Hand on a cable at a handprint scanner, hold for 5 seconds with audio/visual feedback to open a security shutter door into `Zone 2`, and auto-save the checkpoint to `localStorage`.
- **Files Touched:**
  - `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `index.html`
  - `src/types/game.ts`
  - `src/state/settings.ts`
  - `src/state/store.ts`
  - `src/core/input.ts`
  - `src/core/player.ts`
  - `src/core/renderer.ts`
  - `src/core/audio.ts`
  - `src/mechanics/grabpack.ts`
  - `src/world/textures.ts`
  - `src/world/worldBuilder.ts`
  - `src/ui/hud.ts`
  - `src/ui/menus.ts`
  - `src/main.ts`
  - `tests/settings.test.ts`, `tests/store.test.ts`
- **Acceptance Test:**
  - **Automated:** `vitest run` verifies `SettingsStore` clamps & persists all 5 required settings (`mouseSensitivity`, `fov`, `masterVolume`, `motionBlur`, `cameraShake`), `GameStateStore` auto-saves checkpoints on zone transitions, and `GrabPack` hand extension/retraction and 5-second scanner hold complete accurately.
  - **End-to-End Playable:** Player spawns in Zone 1, toggles flashlight/crouch, fires Blue Hand at the door scanner, holds until the progress ring fills, watches the shutter door rise, walks into Zone 2, and sees the auto-save indicator.

---

## Slice 2: Zone 1 Complete — Gift Shop Clue, 4-Color Security Keypad & Collectible VHS/CRT System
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

## Slice 3: The Stitched Feral Dog Monster Rig ("Patches") + Zone 2 Rotunda Reveal & Blackout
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

## Slice 4: Conductive Pole Wire-Routing Engine + Zone 3 Power Room Puzzle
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

## Slice 5: Zone 4 Crane Hub (Red Right Hand Unlock) & Zone 5 "Make-A-Friend" Assembly Hall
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

## Slice 6: Zone 6 High-Intensity Vent Chase — Feral AI, Interactive Blast Doors & Scripted Near-Miss Scares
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

## Slice 7: Catwalk Crate Finale, Zone 7 Ending Parlor & GitHub CI Guardrail
- **Size:** `S`
- **Goal:** Complete the Catwalk climax (pulling down the suspended overhead crate with both GrabPack hands within the 6-second window to crash the catwalk and send Patches tumbling off the pipes into the fog below), build `Zone 7` (the Victorian floral parlor room, final VHS tape, and illuminated display case cliffhanger ending), and add the GitHub Actions CI workflow (`.github/workflows/ci.yml`) running lint, type-check, and tests on every push.
- **Files Touched:**
  - `src/monster/chaseDirector.ts`
  - `src/monster/patchesAnimator.ts`
  - `src/world/zonesFinale.ts`
  - `src/ui/menus.ts`
  - `tests/chaseDirector.test.ts`
  - `.github/workflows/ci.yml`
- **Acceptance Test:**
  - **Automated:** `vitest run`, `npm run lint`, and `npm run build` all pass with zero warnings/errors; tests verify dual-hand crate pull within the 6s window transitions Patches to `CATWALK_FALL` and unlocks Zone 7.
  - **End-to-End Playable:** Player bursts onto the catwalk, grabs both crate handles to drop Patches into the abyss, walks across the extended catwalk into the parlor room, plays the final VHS tape, and opens the display case to trigger the Chapter 1 completion screen.

