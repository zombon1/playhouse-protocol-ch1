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
  fixing, tell me instead of fixing it.
- Never hardcode or expose API keys, secrets or passwords. Use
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
