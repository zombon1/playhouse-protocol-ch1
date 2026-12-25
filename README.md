# Playhouse Protocol: Chapter 1

A client-side first-person 3D horror game built with **TypeScript** (strict ES2022), **Three.js** (WebGL2), **Web Audio API**, and **Vite**. Progress checkpoints and settings are persisted locally in browser `localStorage` (`playhouse_save_v1` and `playhouse_settings_v1`).

## Prerequisites

- [Node.js](https://nodejs.org/) 22 (matching `.github/workflows/ci.yml`)
- `npm` (bundled with Node.js)

## Install

Install dependencies from the lockfile:

```bash
npm ci
```

*(Alternatively, use `npm install` when updating dependencies locally.)*

## Run

Start the local Vite development server:

```bash
npm run dev
```

By default, the app is served at `http://localhost:5173` (configured in `vite.config.ts`).

To serve and inspect the production bundle locally after building:

```bash
npm run preview
```

## Test

Run the unit test suite with Vitest:

```bash
npm test
```

*(Executes `vitest run`.)*

## Lint & Type-Check

Run ESLint (with zero warnings allowed) and the TypeScript compiler check:

```bash
npm run lint
```

*(Executes `eslint src tests --max-warnings 0 && tsc --noEmit`.)*

## Build

Type-check and create a static production build in `dist/`:

```bash
npm run build
```

*(Executes `tsc --noEmit && vite build`.)*

## CI

Every push and pull request runs `npm ci`, `npm run lint`, `npm test`, and `npm run build` via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Further Documentation

- [`SPEC.md`](SPEC.md) — product specification
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — architectural decisions, data flow, and folder structure
- [`AGENTS.md`](AGENTS.md) — project conventions and guardrails
