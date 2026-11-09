# SPEC.md — Project "Playhouse Protocol: Chapter 1"

## 1. Goal
Build a first-person 3D mascot-horror puzzle-adventure game in the browser (Three.js + TypeScript) modeled directly on the gameplay loop, pacing, level flow, and tension of *Poppy Playtime: Chapter 1* ("A Tight Squeeze"). The game features an original mascot antagonist — **"Scrap-Hound Rex" (or "Patches the Hound")**, a towering, lanky, stitched-together feral dog mascot capable of switching between an innocent bipedal statue pose and a terrifying, erratic quadrupedal/hunched feral hunt — culminating in an **intense, claustrophobic vent & catwalk chase sequence** with interactive blast-door slamming, scripted near-miss scares, full-body skeletal/procedural animations, and full-screen animated jumpscares.

---

## 2. Non-Goals
- **Multiplayer / Co-op:** Strictly a single-player narrative horror experience.
- **Chapters 2+ Content:** Self-contained to the complete Chapter 1 arc (~20–30 minutes of gameplay across all 7 classic progression zones).
- **Backend / Accounts / Paid APIs:** Runs 100% client-side in the browser with `localStorage` checkpoint and settings persistence; no server database or external paid API calls.
- **External Paid/Proprietary 3D Assets:** All 3D environments, props, CRT shaders, audio synthesis, and the stitched-dog monster rig are built modularly in Three.js + Web Audio API so the project builds and runs reliably out-of-the-box.

---

## 3. Target Users & Platform
- **Players:** Fans of mascot horror (*Poppy Playtime*, *Bendy*, *FNAF*) who want tactile dual-hand tether puzzles, creepy VHS lore, and an adrenaline-pumping chase sequence.
- **Platform:** Desktop Web Browser (Keyboard + Mouse via Pointer Lock API, 60 FPS target on modern WebGL2/Three.js).

---

## 4. Core Gameplay Systems & User Stories

### US-1: First-Person Movement & Atmosphere
- **As a player**, I can walk, sprint, crouch (to enter vents and duck under jammed blast gates), and look around smoothly with flashlight toggle, optional motion blur, optional camera shake, and dynamic FOV shifts during chases.

### US-2: The Dual-Hand Tether Gadget ("GrabPack" Equivalent)
- **As a player**, once I unlock the dual-hand backpack rig in the Security Room (starts with Left Blue Hand; Right Red Hand unlocked in the Control/Crane Room), I can:
  - Left-click (`LMB` / `Q`) and Right-click (`RMB` / `E`) to fire extendable mechanical hands on taut cables.
  - Hold and retract hands to pull physics props, slam heavy blast doors shut during a chase, or yank off vent grates.
  - Scan color-matched handprint terminals (requiring a 5-second hold with an animated progress indicator).
  - Conduct electricity from live power sockets around conductive metal poles to power receptacles while respecting cable length and obstacle wrapping.

### US-3: Collectible VHS Tapes & CRT TV Playback
- **As a player**, I can find color-coded VHS tapes in each major zone and insert them into matching CRT TV/VCR units to watch in-world lore recordings (complete with CRT scanline distortion, synthesized voice/audio cues, and subtitles) that tell the dark history of the factory and give puzzle hints.

### US-4: The Stitched Feral Dog Monster ("Patches") & Stalking Beats
- **As a player**, I first encounter the 14-foot stitched dog mascot posing innocently on the central pedestal in the Main Rotunda (patchwork fur seams, floppy stitched ears, button/glowing eyes, and a wide sewn muzzle that unhinges to reveal rows of jagged teeth).
- When the power cuts out, the Power Room key dangles from its raised paw; after I restore power in the Power Room, the pedestal is empty.
- As I explore the Crane Room and Conveyor tunnels, I see scripted stalking moments (its long stitched paw and snout retreating into dark doorways and ceiling vents with low guttural growls and metallic scraping).

### US-5: High-Intensity Vent & Catwalk Chase + Jumpscare System
- **As a player**, after powering and operating the 3-station Toy Assembly Machine ("Make-A-Friend"), the stitched feral dog emerges from the pitch-black exit corridor—dropping onto all fours with glowing eyes and lunging after me:
  - **Stage 1 (Conveyor Entrance):** Sprint back into the open conveyor tunnel as the feral hound charges right behind.
  - **Stage 2 (Claustrophobic Vent Maze):** Navigate high-speed conveyor belts and tight turns guided by emergency lights and warning arrows.
    - **Interactive Blast Doors:** Use the GrabPack in mid-sprint to grab overhead/side emergency handles and **slam blast doors shut behind you** to momentarily slow the monster down (watching it violentlydent the metal door from the other side).
    - **Scripted Near-Miss Scares:** Stitched paws and snapping jaws burst through side vent grates right next to the player with sparks, screeching metal, and audio stingers; jammed gates force a last-second crouch-slide.
  - **Stage 3 (The Catwalk Finale):** Burst out onto a high industrial catwalk, hit a dead-end at a broken bridge, and use both hands to grab and pull down an overhead suspended heavy crate—smashing the catwalk beneath the charging hound and sending it tumbling off the pipes into the abyss below.
  - **Capture / Jumpscare:** If the player fails to slam a required blast door, takes a wrong turn for too long, or fails the catwalk crate pull in time, camera control locks onto the feral dog lunging at the screen—jaw unhinging wide, stitched limbs thrashing, violent camera shake (if enabled), and a multi-layered roar/stinger before cutting to CRT static and respawning immediately at the chase checkpoint.

---

## 5. Acceptance Criteria per Feature

### Feature 1: All 7 Classic Chapter 1 Progression Beats
1. **Zone 1 — Reception Lobby & Gift Shop (Beat 1):**
   - 4-color security keypad locks the Security Room door.
   - Clue is found in the Gift Shop (4 colored train cars / hanging signs showing the exact color sequence).
   - Green VHS Tape + VCR at the reception desk introduces the facility.
   - Entering the 4-color code opens the Security Room containing the Blue VHS Tape + VCR and unlocks the GrabPack with the **Blue Left Hand**.
2. **Zone 2 — Hallway & Central Rotunda (Beat 2 Setup):**
   - Player uses the Blue Hand on the handprint scanner above the turnstile shutter door.
   - Enters the Central Rotunda where the giant stitched dog mascot stands on the center display stage.
   - Attempting to scan the main hallway door triggers a power outage; the Power Room door unlocks, and the Power Room key appears dangling from the mascot's raised paw.
3. **Zone 3 — Power Room Wire-Routing Puzzle (Beat 2):**
   - Player yanks the key from the mascot's paw, unlocks the Power Room, and enters.
   - Inside, a ceiling vent grate bangs as a long stitched arm yanks a piece of debris into the dark.
   - Player connects the live power socket around 2 conductive poles to the transformer breaker, restoring facility power.
   - Returning to the Rotunda: **the stitched dog is gone from the pedestal**, and the main corridor to the Crane Hub opens.
4. **Zone 4 — Crane Hub & Control Room (Beat 3):**
   - Player sees the monster's stitched tail/arm slip into an upper doorway as they enter.
   - Player collects 4 fuse cells scattered in the lower bay and routes power in the upper balcony trench to energize the control panel.
   - Overhead crane lowers the **Red Right Hand** onto the extraction terminal for the player to equip.
   - Dual-hand scanner (Blue + Red simultaneously) opens the heavy maintenance hatch into the Conveyor Vent tunnels.
5. **Zone 5 — The Assembly Hall / "Make-A-Friend" Machine (Beat 4):**
   - Multi-level industrial hall with upper catwalks and movable conductive pole bridges.
   - Player routes a long electrical circuit across the upper catwalk poles to power the massive central Toy Assembly Machine.
   - Player activates the main power button and pulls 3 station levers (Molding → Painting → Assembling) to produce a completed toy figure.
   - Placing the toy on the exit scanner opens the final corridor door—where the stitched feral dog emerges from the darkness, triggering the chase.
6. **Zone 6 — The Vent Chase, Blast Doors, Near-Misses & Catwalk Finale (Beat 5):**
   - Auto-saves checkpoint right as the chase begins.
   - Includes **at least 2 interactive blast doors** the player must grab/slam shut while running to survive, and **at least 2 scripted near-miss scares** (jaws/paws smashing through side grates with sparks and camera jolt).
   - Catwalk climax requires grabbing both handles of the overhead crate and pulling down within a 6-second window while the feral hound charges down the catwalk; success triggers the animated fall where the monster crashes off the pipes into the fog below.
7. **Zone 7 — The Final Case / Ending Room:**
   - Player walks across the extended catwalk into the wallpapered parlor hallway (with a final Pink/Yellow VHS tape).
   - Opening the illuminated display case at the end of the parlor triggers the Chapter 1 cliffhanger ending and completion screen.

### Feature 2: Monster Rig, Animations & Jumpscare Polish
- **Visual Design:** Tall, lanky stitched-together feral dog ("Patches") with mismatched fabric patches, visible cross-stitching seams, long articulated lupine snout with a split jaw and sharp inner teeth, dangling ragged ears, and glowing pinprick pupils inside dark sockets.
- **Animation States:**
  - *Pedestal Pose:* Upright mascot wave with subtle eerie breathing sway.
  - *Stalking Retreat:* Smooth procedural limb/head retraction into vents and doorways when approached.
  - *Feral Chase:* Fast, erratic quadrupedal/hunched bounding stride in vents and on the catwalk, synchronized with heavy paw-thuds, claw scrapes, and rabid snarling audio.
  - *Blast Door Impact:* Custom animation and metallic dent/shake effect when slamming into a closed blast door.
  - *Jumpscare Animation:* Full-screen lunge locking the player camera, jaw snapping open and shut, claws gripping the screen borders, strobe flash, and multi-layered scream/snarl audio before static cut.

### Feature 3: Auto-Save Checkpoints & Settings Menu
- **Auto-Save System:** Automatically saves player progress (`currentZone`, unlocked hands, collected VHS tapes, puzzle states) to `localStorage` upon entering each major zone (Zones 1 through 7) and right at the start of the Zone 6 Chase so a jumpscare death respawns immediately at the chase entrance.
- **Settings Menu (Accessible via `ESC` Pause Menu & Title Screen):**
  - **Mouse Sensitivity:** Slider (`0.1` to `3.0`, default `1.0`).
  - **Field of View (FOV):** Slider (`65°` to `105°`, default `80°`).
  - **Master Volume:** Slider (`0%` to `100%`, default `80%`).
  - **Motion Blur:** Toggle (`ON` / `OFF`) — velocity/camera-rotation post-processing blur.
  - **Camera Shake:** Toggle (`ON` / `OFF`) — controls head-bob intensity, near-miss jolt, blast-door impact shake, and jumpscare shake.
  - **Checkpoint Controls:** "Restart Current Checkpoint" and "New Game (Reset Save)".

---

## 6. Open Questions
All core gameplay, monster design, puzzle beats, chase mechanics, auto-save rules, and settings requirements are locked in and complete.
