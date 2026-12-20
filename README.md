# Little Wilds

Raise a companion in a 16-bit meadow. Each pet has a local spiking neural network that changes as you play. React handles the menus, Canvas 2D draws a 384 × 240 playpen, and TypeScript runs the simulation at 60 ticks per second.

## Run locally

Use Node.js 24 and npm (verified with npm 11 on Windows). From the repository root run `npm ci`, then `npm run dev`. Vite serves the game on port 3000. The playpen runs without an API key.

- `npm run lint` checks TypeScript.
- `npm run build` creates the production bundle in `dist/`. Use `npm run preview` to serve it locally.
- `npx tsx scripts/test_fetch_emergence.ts` runs the headless fetch experiment. It reports training outcomes across sessions.

Saves and the companion roster live in this browser's local storage. Export a companion through the Meadow Journal before changing devices or clearing site data.

See the [mobile release plan](docs/mobile.md) for the engine decision, device checks and first purchase milestone.
