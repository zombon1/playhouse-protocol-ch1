# ARCHITECTURE.md — Playhouse Protocol: Chapter 1

## 1. Major Architectural Decisions (2 Options Each)

### Decision 1: 3D Rendering & Physics/Collision Engine
- **Option A (Recommended): Three.js + Custom AABB/Raycast Kinematics**
  - *Pros:* Lightweight (~150KB gzipped), deterministic first-person movement, instant raycast checks for GrabPack hands/wires/blast doors, zero WASM initialization lag, and 100% testable in Vitest without a browser DOM.
  - *Cons:* Requires writing custom Axis-Aligned Bounding Box (AABB) player collision and tether-wrapping math instead of full rigid-body physics.
- **Option B: Three.js + Rapier3D / Cannon-es Full Rigid-Body Physics**
  - *Pros:* Built-in rigid-body collisions and spring constraints for ropes.
  - *Cons:* Heavy bundle size, multi-jointed ropes/cables frequently jitter or clip through walls at high speed during chases, and WASM physics complicates fast unit testing.
- **Recommendation:** **Option A**. *Poppy Playtime Ch. 1* puzzles rely on deterministic node-to-node wire wrapping and snappy raycast tethers, which are cleaner, bug-free, and more responsive with custom raycasts + AABB kinematics.

### Decision 2: UI / HUD & Settings Layer
- **Option A (Recommended): Vanilla TypeScript DOM Overlays + CSS3 Shaders**
  - *Pros:* Zero framework overhead, no React re-render pauses during 60 FPS WebGL pointer-lock gameplay, direct binding from Settings sliders to `localStorage` and Three.js uniforms.
  - *Cons:* Manual DOM updates for menus and HUD elements.
- **Option B: React + Three-Fiber (`@react-three/fiber`)**
  - *Pros:* Declarative component tree for UI and 3D meshes.
  - *Cons:* Adds React runtime overhead, complicates imperative 60Hz chase/animation loops, and increases dependency surface.
- **Recommendation:** **Option A**. Our HUD (reticle, 2 hand icons, subtitles) and Pause/Settings modal are compact and benefit from zero garbage-collection pauses during intense chases.

### Decision 3: State Management & Persistence (`schema.sql` vs. Client Storage)
- **Option A (Recommended): Pure TypeScript Store + Versioned `localStorage` JSON Schema (No SQL Database)**
  - *Pros:* Matches `SPEC.md` Non-Goals (100% client-side, offline-ready, zero backend latency when auto-saving checkpoints mid-game).
  - *Cons:* Save data is tied to the user's browser profile.
- **Option B: SQLite / Backend REST API (`schema.sql`)**
  - *Pros:* Cross-device cloud saves and global leaderboards.
  - *Cons:* Requires running a backend server and database for a single-player narrative experience.
- **Recommendation:** **Option A** (thus `schema.sql` is not needed; instead we enforce a strict TypeScript `SaveSchema` and `SettingsSchema` validated on load/save).

### Decision 4: Monster ("Patches") Animation & Chase Logic
- **Option A (Recommended): Procedural Bone Hierarchy + Waypoint/Rubber-Band Chase Director**
  - *Pros:* Smooth real-time blending between Upright Statue, Stalking Retreat, Feral Quadrupedal Sprint, Blast-Door Impact, and Camera-Locked Jumpscare; distance rubber-banding guarantees the chase stays terrifyingly close without unfair instant deaths.
  - *Cons:* Requires tuning procedural sine/IK joint curves in code.
- **Option B: Pre-baked External GLTF Animations + NavMesh Pathfinding**
  - *Pros:* Visual authoring in Blender.
  - *Cons:* Requires external binary asset pipeline and can get stuck on tight vent geometry.
- **Recommendation:** **Option A**.

---

## 2. Components & Data Flow (UI → State → Storage)

```mermaid
flowchart LR
    subgraph UI_Input ["1. UI & Input Layer"]
        DOM["DOM Menus & HUD\n(Settings, Reticle, Subtitles)"]
        Input["PointerLock + Keyboard/Mouse\n(WASD, Crouch, LMB/RMB Hands)"]
    end

    subgraph Core_State ["2. State & Logic Layer (Pure TS)"]
        Store["GameState Store\n(Current Zone, Inventory, Puzzle Flags)"]
        Settings["Settings Store\n(Sens, FOV, Vol, MotionBlur, Shake)"]
        Puzzles["Puzzle & Wire Solvers\n(Keypad, Poles, Make-A-Friend)"]
        Chase["Chase Director\n(Blast Door Timers, Near-Misses, Crate Drop)"]
    end

    subgraph Presentation ["3. 3D & Audio Presentation"]
        Three["Three.js Scene + Post-Process\n(Zones 1-7, GrabPack, Patches Rig)"]
        Audio["Web Audio Synth Engine\n(Roars, Footsteps, VHS, Slams)"]
    end

    subgraph Storage ["4. Persistence Layer"]
        LS[("Browser localStorage\n• playhouse_save_v1\n• playhouse_settings_v1")]
    end

    DOM -->|Slider/Toggle Change| Settings
    DOM -->|New Game / Load Checkpoint| Store
    Input -->|Raycast / Action| Puzzles
    Input -->|Slam Door / Pull Crate| Chase
    Puzzles -->|Unlock / Solve| Store
    Chase -->|Checkpoint / Jumpscare Reset| Store
    Store -->|Auto-Save on Zone Transition| LS
    Settings -->|Immediate Persist| LS
    LS -->|Hydrate on Boot| Store
    LS -->|Hydrate on Boot| Settings
    Store -->|Sync World & HUD| Three
    Store -->|Sync Prompts & Subtitles| DOM
    Store -->|Trigger SFX/Voice| Audio
    Settings -->|Apply FOV, Blur, Shake, Gain| Three
    Settings -->|Apply Master Volume| Audio
```

1. **UI / Input → State:** Moving a slider in the Settings modal dispatches an action to `SettingsStore`. Firing a GrabPack hand (`LMB`/`RMB`) or pressing `F` dispatches an interaction event to `PuzzleSolver` or `ChaseDirector`, which mutates `GameStateStore`.
2. **State → Presentation:** `GameStateStore` and `SettingsStore` notify subscribers (`Renderer`, `AudioEngine`, `HUD`) to update camera FOV, motion-blur pass, audio gain, door positions, or monster animation state (`STATUE` → `FERAL_CHASE` → `JUMPSCARE`).
3. **State → Storage:** Every zone transition (`Zone 1` through `Zone 7`) and settings change serializes and validates the state into `localStorage` (`playhouse_save_v1` and `playhouse_settings_v1`).

---

## 3. Folder Structure (Strict < 250 Lines Per File)

```text
Game01/
├── index.html                  # Viewport canvas, CRT scanlines, HUD & Settings DOM
├── package.json                # Scripts: dev, build, test, lint
├── tsconfig.json               # Strict TypeScript config
├── vite.config.ts              # Vite bundler config
├── SPEC.md                     # Product specification
├── ARCHITECTURE.md             # System architecture & decisions
├── AGENTS.md                   # Project rules & commands
├── src/
│   ├── main.ts                 # App bootstrap & requestAnimationFrame loop
│   ├── types/
│   │   └── game.ts             # Data contracts (SaveData, SettingsState, ZoneId)
│   ├── state/
│   │   ├── store.ts            # Checkpoint state machine & localStorage sync
│   │   └── settings.ts         # Settings validation, defaults & persistence
│   ├── core/
│   │   ├── renderer.ts         # Three.js WebGL2 setup, lights, motion-blur pass
│   │   ├── input.ts            # PointerLock, keyboard/mouse input state
│   │   ├── player.ts           # First-person movement, crouch, AABB collision, shake
│   │   └── audio.ts            # Web Audio synth (roars, slams, footsteps, VHS voice)
│   ├── mechanics/
│   │   ├── grabpack.ts         # Dual extendable hands, tether cables, scan/pull
│   │   ├── wireCircuit.ts      # Conductive pole wrapping & breaker activation logic
│   │   ├── puzzles.ts          # 4-color keypad, fuse box, Make-A-Friend 3-lever state
│   │   └── vhsPlayer.ts        # Collectible VHS tapes, CRT playback & subtitles
│   ├── monster/
│   │   ├── patchesModel.ts     # 3D stitched feral dog rig (split jaw, 4 limbs, eyes)
│   │   ├── patchesAnimator.ts  # Keyframe/procedural animations & jumpscare lunge
│   │   └── chaseDirector.ts    # Vent chase timers, blast doors, near-misses, crate drop
│   ├── world/
│   │   ├── textures.ts         # Procedural Canvas textures (stitches, tiles, rust)
│   │   ├── worldBuilder.ts     # Scene assembly & zone transition triggers
│   │   ├── zonesEarly.ts       # Zones 1–3 (Lobby, Gift Shop, Rotunda, Power Room)
│   │   ├── zonesMid.ts         # Zones 4–5 (Crane Hub, Make-A-Friend Assembly Hall)
│   │   └── zonesFinale.ts      # Zones 6–7 (Vent Chase, Blast Doors, Catwalk, Parlor)
│   └── ui/
│       ├── hud.ts              # Reticle, hand indicators, scan ring, subtitles
│       └── menus.ts            # Title screen, Settings modal, Jumpscare & Victory UI
└── tests/
    ├── store.test.ts           # Auto-save checkpoints & state transitions
    ├── settings.test.ts        # Settings bounds & persistence
    ├── wireCircuit.test.ts     # Pole wrapping & distance math
    ├── puzzles.test.ts         # Keypad, fuses, and Make-A-Friend machine tests
    └── chaseDirector.test.ts   # Blast door slam windows, near-misses & jumpscare tests
```
