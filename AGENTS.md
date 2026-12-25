# Rules

## Stack
- Language: TypeScript (ES2022, strict mode)
- Framework / Engine: Three.js (WebGL2) + Web Audio API + HTML5/CSS3 HUD
- Database / Persistence: Browser `localStorage` (client-side JSON checkpoints & settings)
- Bundler / Dev Server / Hosting: Vite (static SPA build)

## Commands
- Test: `npm test` (`vitest run`)
- Lint: `npm run lint` (`eslint src tests --max-warnings 0 && tsc --noEmit`)
- Build: `npm run build` (`tsc --noEmit && vite build`)

## Never do
- Only change what the current task requires. Don't refactor, rename,
  or reformat unrelated code. If you notice something else worth
- Never hardcode or expose API keys, secrets or passwords. Use
  fixing, tell me instead of fixing it.
  environment variables and never commit .env files.
- Rate-limit any endpoint that costs money or calls a paid API.
- Validate all user input on the server, never only in the browser.
- Don't change the database schema without my approval.
- Don't add new dependencies without asking me.
- Don't change the stack or any decision in ARCHITECTURE.md. If a task
  needs a change to the data flow, stop and tell me so we update
  ARCHITECTURE.md first.
- Keep files small and modular (aim for under ~250 lines per file).
- Never delete or weaken tests just to make them pass.
- Never say "done" unless tests and lint pass.
Set up CI (lint, type-check and tests on every push to GitHub). This is the guardrail that lives in the repo instead of in one tool. The AI generates it in Phase 4, and you only confirm it shows green.

## Automatické logování (Self-updating rules)
- Kdykoli v tomto chatu opravíš bug, změníš chování existující mechaniky nebo tě opravím v tom, jak má něco fungovat, na konci úkolu automaticky přidej jednořádkové pravidlo do sekce `## Known Pitfalls / Invariants` níže (nebo do `ARCHITECTURE.md` u architektonických rozhodnutí).
- Zapiš pouze obecné pravidlo, které zabrání opakování chyby v dalších slicech (ne deníček toho, co se kdy měnilo).
- Pokud by stejné pravidlo už existovalo, nezapisuj duplicitu, ale uprav stávající řádek.


## Known Pitfalls / Invariants
- Every new gameplay/door/puzzle flag must be registered in `FLAG_ZONE_MAP` (`src/state/store.ts`) and zone-gated abilities (`hasRightHand` unlocked in `zone4_crane`) must be stripped by `loadCheckpoint(zone)` for the owning zone and earlier zones so reloading a checkpoint cannot skip progression.
- Key props and scripted monster scare set-pieces must reuse full articulated 3D rigs (`createPatchesRig()`, multi-part props — never single untextured primitives) with procedural Canvas textures (`src/world/textures.ts`), sit flush on walls/floors/supports (never floating, overlapping coplanar faces/Z-fighting, or clipping through doors/walls), and check ancestor visibility during recursive interactable raycasts.
- Zone-entry scripted scares must also fire when `applyCheckpoint()` spawns directly inside that zone (since `updateZone()` only fires on zone transitions), and ephemeral HUD prompts must hide immediately (`display: none`) rather than clearing text during an opacity fade.
- Never duplicate the primary monster rig (use distinct smaller variants like `createFeralPupRig()` for side-grate near-miss lunges while the primary pursuer stays visible and follows corridor centerlines/bends continuously without teleporting or clipping walls), keep monster postures physically below corridor ceilings and jammed low-clearance gates via crouch/crawl blending, never teleport or block a pursuer behind a blast door once they have already crossed its threshold, and align camera-locked jumpscares to the rig's world-space head/mouth transform with GrabPack hands hidden.
- Render camera-locked jumpscares and their strobe light in a dedicated depth-cleared overlay scene (`gameRenderer.jumpscareScene`) so facing walls/props never occludes or glares out the jumpscare, trigger chase side-grate scares with a forward `triggerLead` ahead of the physical grate, and always seal width-mismatched room junctions and keep `collide = true` on all flanking/chasm boundary walls.
- Keep zero coplanar overlapping box geometry across all zones (enforced by `tests/world.test.ts`), activate a solid chasm-gap collider whenever breakaway catwalk planks collapse so the player cannot clip through broken barricades or levitate over the void, and only breach the vent exit bulkhead to start the catwalk finale once the player has crossed past the breakaway section onto the North deck so Patches emerges continuously from behind the bulkhead instead of teleporting in front of the player.
