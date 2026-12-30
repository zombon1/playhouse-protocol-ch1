# Playhouse Protocol: Chapter 1

A browser-based first-person 3D mascot-horror puzzle-adventure prototype inspired by *Poppy Playtime: Chapter 1*. Explore an abandoned toy factory across 7 connected zones, unlock a dual-hand mechanical tether rig, route live electrical circuits around conductive poles, collect VHS lore tapes, and survive a high-speed vent and catwalk chase against **Patches** — an articulated, stitched-together feral hound mascot.

Everything in the prototype — 3D geometry, articulated monster rigs, canvas textures, CRT scanline overlays, and sound effects — is generated procedurally in code with zero external binary assets or backend services.

## Gameplay Highlights & Controls

- **7 Progression Zones:** Reception & Gift Shop keypad puzzle → Central Rotunda blackout → Power Room wire puzzle → Crane Hub fuse hunt → "Make-A-Friend" Assembly Hall → Conveyor Vent & Blast-Door Chase → Catwalk Finale & Parlor ending.
- **Controls (Desktop Keyboard + Mouse):**
  - `WASD` or `Arrow Keys` — Move | `Shift` — Sprint | `Ctrl` or `C` — Crouch
  - `Mouse` (Click canvas for Pointer Lock) — Look
  - `LMB` — Fire / hold Blue Left Hand | `RMB` — Fire / hold Red Right Hand
  - `E` or `F` — Interact (pickups, VCRs, keypad, breakers, levers, blast doors) | `Esc` — Pause & Menus

## Tech Stack

- **Language:** TypeScript (ES2022, `strict` mode)
- **3D & Audio:** Three.js (WebGL2) + custom AABB/raycast kinematics + procedural Web Audio API synthesizer
- **UI & Persistence:** Vanilla HTML5/CSS3 HUD & menus + versioned browser `localStorage` checkpoints and settings
- **Tooling & CI:** Vite, Vitest, ESLint (`--max-warnings 0`), and GitHub Actions CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))

## Running Locally

Requires [Node.js](https://nodejs.org/) 22+ and `npm`.

```bash
# Install dependencies
npm ci

# Start local dev server at http://localhost:5173
npm run dev

# Run unit & geometry invariant tests (Vitest)
npm test

# Run ESLint and TypeScript type-checking
npm run lint

# Build production static bundle into dist/ (preview with `npm run preview`)
npm run build
```

## Spec-Driven AI-Assisted Workflow

This prototype was built iteratively using a structured, spec-driven AI-assisted engineering workflow where product scope, architecture, vertical slices, and self-updating agent guardrails were defined and maintained alongside the code:

- [`SPEC.md`](SPEC.md) — Product goals, non-goals, user stories, and 7-zone acceptance criteria.
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — Key technical trade-offs, client-side data flow diagram, and module layout.
- [`PLAN.md`](PLAN.md) — Ordered vertical slices (Slices 1–15) from basic first-person room movement to the chase finale and CI pipeline.
- [`AGENTS.md`](AGENTS.md) — Stack constraints, verification commands, and accumulated domain invariants / known pitfalls enforced during AI-assisted implementation.

## Known Limitations / Work in Progress

- **Procedural Programmer Art & Synth Audio:** Environments, props, character rigs, and audio cues are constructed procedurally from Three.js primitives, HTML5 Canvas textures, and Web Audio oscillators rather than authored 3D models or recorded voice acting.
- **Desktop Browser Only:** Requires a WebGL2-capable desktop browser with Keyboard + Mouse (Pointer Lock API); mobile touch controls and gamepads are not supported.
- **Local-Only Saves:** Checkpoints and settings live solely in browser `localStorage` (`playhouse_save_v1`, `playhouse_settings_v1`).
- **Prototype Rough Edges & File Growth:** While automated tests enforce core state transitions, puzzle logic, and non-overlapping room geometry, some visual/gameplay tuning remains work-in-progress, and several core orchestration/zone files (`src/main.ts`, `src/world/zones*.ts`, `src/monster/chaseDirector.ts`) grew beyond the initial 250-line modular target in [`ARCHITECTURE.md`](ARCHITECTURE.md) and are candidates for future refactoring.

## Screenshots

| | |
| :---: | :---: |
| ![Security Lobby](docs/screenshots/01-security-lobby.png)<br>*Security Lobby* | ![Central Rotunda](docs/screenshots/02-rotunda-patches.png)<br>*Central Rotunda* |
| ![Crane Hub](docs/screenshots/03-crane-hub.png)<br>*Crane Hub* | ![Conveyor Exit](docs/screenshots/04-assembly-exit.png)<br>*Conveyor Exit* |
| ![Vent Chase](docs/screenshots/05-vent-chase.png)<br>*Vent Chase* | ![Blast Door](docs/screenshots/06-blast-door.png)<br>*Blast Door* |