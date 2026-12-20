# Little Wilds on phones

## Decision

Keep the TypeScript game and test a bundled build with [Capacitor](https://capacitorjs.com/docs) on Android and iOS. The question to answer first is whether someone can raise a recognizably different pet over several short sessions on a phone. Watch a player teach a behavior, close the game, come back and describe what their pet learned.

The 240-neuron brain, reward shaping, inheritance and version 1 saves already run locally. React owns menus and Canvas draws a small fixed-resolution scene with a cached background. Keeping these interfaces lets the same training experiments run in Node and the same save format travel between builds.

| Option | When it earns its cost |
| --- | --- |
| Unity | Revisit for a shift to 3D, extensive animation authoring or a measured rendering limitation across target phones. Budget for input, UI and rendering work plus compatibility tests for learned behavior and saves. |
| Rust | If device traces show brain stepping dominates, first benchmark a worker. Then compare a small Rust/Wasm kernel including data transfer against the same seeded TypeScript trials. |
| Python | Useful for offline training analysis and balance experiments. Shipping a Python runtime would add mobile packaging work while still requiring a renderer and store integration. |

## Milestones and exit checks

1. **Touch and return visits.** Support tap, hold, carry and release with a single active pointer. Cancel a hold on interruption. Check a narrow portrait phone, landscape, mouse and keyboard. Verify a 16-character name, Journal, roster and Guide fit. Switch apps mid-drag and mid-hold, then resume and relaunch. Check that no extra reward fires and the saved companion returns.
2. **Feedback on a budget.** Give praise, petting and impacts distinct pixel silhouettes. Bound simultaneous effects and reuse storage. Preserve learning, random draws and save compatibility. Compare identical interaction bursts with effects on and off.
3. **Installed pilot.** Bundle Vite's `dist/` with Capacitor and build one Android internal release first, then an iOS TestFlight build. Verify offline launch including font fallbacks, safe areas, audio resume and OS back navigation. Profile a lower-end Android and an older supported iPhone for ten minutes each. Target 60 Hz, 16.7 ms per frame, with under 0.5 ms p95 CPU time for effects. Record device, OS, build, p95 frame work, missed frames and thermal slowdown. Time the five-second synchronous autosave separately.
4. **Protect the pet.** Test storage quota errors, interrupted writes, app updates and migrations from existing version 1 exports. Surface failed saves, keep a recoverable previous copy and assign stable companion IDs before attaching equipment. The roster currently matches by name and species. Keep a pet's identity across renames and give offspring a new identity.
5. **Prove one cosmetic.** Start with a free alternative praise sparkle. Give it a stable catalog ID, preview, equip and unequip it, then reload. Store the equipped ID per pet and resolve unknown or unavailable IDs to the default. Verify identical learning with either choice. Keep the player's ownership separate from exported brains and inherited traits.
6. **Sandbox purchases.** Map one permanent cosmetic and one permanent upgrade (for example extra roster slots) to non-consumable store products. Fetch localized prices from the store. Verify transactions on a service, grant once per transaction and acknowledge or finish after durable delivery. Reconcile pending, cancelled, refunded and restored purchases on launch and provide a restore action. Test retries, reinstall and offline use. Preserve existing pets if capacity decreases. Decide on account linking before promising cross-store ownership.

Review audience, privacy, asset and font licenses, and current store rules before public release. For the billing pilot use the platform sandbox guides for [StoreKit](https://developer.apple.com/documentation/storekit/in-app-purchase) and [Google Play Billing](https://developer.android.com/google/play/billing/integrate).

## Reproduce the effects budget

Run `node --import tsx --test scripts/*.test.mjs` with Node 24 for gesture, particle reuse, RNG and impact regressions. Start `npm run dev` and run `(await import('/scripts/bench_vfx.ts')).benchmark()` in the browser console.

The benchmark draws a frozen 384 × 240 frame with 32 active particles and one bounce on a detached CPU-oriented canvas. Each pair compares background alone to background plus effects, alternating order. After 10 warmups it returns p95 across 100 pairs of 100-draw batches in milliseconds per draw. `addedMs` measures paired differences. Three runs on Windows with desktop Chrome 158 gave 0.120, 0.125 and 0.159 ms. This isolates drawing work. Profile simulation, compositing, saves and frame pacing together on phones in milestone 3.

Stars and hearts are original 7 × 7 pixel maps cached in one 28 × 7 sheet. At capacity, new particles are skipped while the simulation still consumes its historical random draws. Keep new cosmetic variants renderer-side so equipping them preserves the pet's learning.
