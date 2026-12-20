# Little Wilds — life after fetch

**Playtest observation.** Fetch is fun, but a player can train it in about five minutes and feel finished. Keep that early win. By the first successful return, give the player a new question about their pet. Can Pip find something I hid? Will she still know how tomorrow? Would her offspring search the same way?

These are design proposals. The current game has fetch, praise, treats, petting, carrying, resting, a Journal, a roster and breeding. The proposed games below are open for playtesting.

## Build first — Hide & Seek in the grass

One new verb, **Hide**, turns four existing grass tufts into a second game. Fetch rewards pursuit of a visible object. Searching rewards slowing down, sampling clues and committing to a location. The player can gradually take their help away.

1. **Invite.** After the first actual return, a tuft rustles and a little acorn pokes out. A tap starts a demonstration. Also offer Hide directly so a pet that dislikes fetch can play. Skipping the invitation leaves the meadow available.
2. **Teach.** Tap one of two tufts to hide an acorn while the pet covers its eyes. Both tufts settle. The pet senses a short-range scent. Tap a tuft to rustle it as a hint. Praise a turn toward the trail, a sniff or a find. A wrong guess shakes out a leaf and the search continues. The player can reveal the acorn or stop at any time.
3. **Take the hint away.** On the next attempt, hide it somewhere else and wait. Let the pet choose. Show its actual sniff attempts with a nose bubble and flatten checked grass briefly. A find prompts a little dig and an acorn pop. Put the result in the Journal, such as “Pip found 2 of 3 acorns without a hint.”
4. **Change the problem.** Expand to four tufts, then add a breeze that moves the scent sideways. Let the player pick the challenge. Keep the first prototype to two tufts and still air.
5. **Reverse roles.** Later, the pet hides the acorn and the player reads its tells. A pet may hover near its stash or revisit a favorite patch. Base the tells on observed habits. Give the player a reason to learn their companion as well.

**First playable scope.** One acorn, two tufts, one optional hint, one Journal line. A round should fit in 30–60 seconds. Test the following in small PRs, each with the next playable check in its description.

- **World and learning.** Add a search episode with its own start, sniff, find and end events in `src/engine/playpenWorld.ts`. Sample scent locally, let actual movement determine contact and require a brief investigation. Count one result per round. Disqualify hand placement from independent finds. Clear the active trial on a new throw, pet switch or import. Track assisted and independent attempts separately.
- **Reward isolation.** The current `EpisodeShaper.receiveReward` can credit a recent fetch milestone for 220 ticks. Route search praise to its own credit window and expire stale events when switching games. Treats, butterflies and wandering already share directional inputs. Test the cue in isolation before combining them. Avoid steering straight to the answer or disguising a guaranteed find as learned behavior.
- **Touch and memory.** Reuse the yard's single-pointer handling. Distinguish a hint from a carry, cancel interrupted presses and pair sound with a visible cue. Keep persistent skill and attempt counters with the companion. Default missing fields for version 1 saves and exports. Resume in free play. Use the existing sprite sheet and particle cap for any reward flourish.
- **Prove transfer.** Compare rewarded and unrewarded runs from matching seeds for bug, fairy and squid. Vary starting side and hiding spot, then test unassisted after a save and reload. Compare correct first inspections, time to find and hints per attempt. Run the existing fetch experiment again to catch interference. Record results even if the trained group fails to improve.

**Playtest decision.** Give five new players ten minutes with the game. After the first return, stay quiet. Try to get at least three to start another activity voluntarily and two to describe a specific habit they saw. On a return visit ask what they want to try next. If players miss the tuft, improve the invitation. If they find it but stop after one round, change the choices before adding rewards.

## DigitalOrganoid as a training lab

Both repositories have the same owner. Editing or forking DigitalOrganoid is an option. Start by adapting its paired scent sensors in TypeScript and keeping the first experiment in Digitalpet. The offline model uses six sensory pools and two drive motors. Little Wilds has separate ball, feet, grab and drop pathways, so a trained weight vector cannot be dropped into a pet save. [Embodied model and sensors](https://github.com/charlesdvaught-hash/DigitalOrganoid/blob/969dcd6ce8e7d3e6859d1493538dc22dbdd3020c/jules/organoid_simulator/creature_embodied.py#L167-L184)

- **Sniff with two antennae.** Sample scent to the left and right of the pet's heading. Fade strength with distance and start the demonstration in range of both tufts. Mirror the setup to check turn direction because Canvas y increases downward. Give the player a readable signal by twitching the stronger antenna. Try the existing directional treat inputs during search first.
- **Separate scent following from luck.** DigitalOrganoid found that higher food counts could coexist with weak directional steering. Compare first choices on mirrored layouts with normal scent, equal signals and swapped signals. Hold starting pose and help constant. A pet that walks faster may find more acorns by chance. Report the trained gain over its own baseline on fresh layouts, including timeouts. [Experiment notes](https://github.com/charlesdvaught-hash/DigitalOrganoid/blob/969dcd6ce8e7d3e6859d1493538dc22dbdd3020c/HANDOFF.md)
- **Check the brain separately.** Digitalpet's `OrganoidBrain.benchDiode` probes ball and feet responses. Add a left/right scent probe on disposable brain copies. Compare before training, after search training and after another fetch session. If helpful, add the matching probe and seeded two-patch trials to DigitalOrganoid in a separate PR. Exchange small fixtures with heading, cue strength, expected turn and outcome. Run Python sweeps offline. [Reference diagnostic](https://github.com/charlesdvaught-hash/DigitalOrganoid/blob/969dcd6ce8e7d3e6859d1493538dc22dbdd3020c/gpu_evolve.py#L1193)
- **When to fork.** Edit the shared research repo for reusable sensors and diagnostics. Consider a game-specific fork only if save-compatible network layouts or mobile constraints require a long-lived divergence. Keep rewards, episode credit and commercial content in Little Wilds.

## Ranked follow-ups

| Priority | Experiment | Player choice and reason to return |
| --- | --- | --- |
| 2 | **Secret handshake** | Wait for a spontaneous twirl, crouch or burst, tap a two-beat cue, then praise a repeat. Name the trick. Next visit, try the cue without a treat. Compare against uncued behavior before claiming recognition. |
| 3 | **Wait for it** | Roll the ball and teach the pet to wait for a flag before chasing. Vary the delay. The same throw now tests impulse control, and a reliable wait can start a relay. |
| 4 | **Pet picks today's game** | Put a ball, acorn and nap cushion by the porch. Watch which one the pet approaches. Accept its invitation or suggest another game. Show how preferences change over several visits. |
| 5 | **Build a tiny agility course** | Drag two gates and a bell onto the grass. Reward passing through in order, then move a gate to see whether the pet learned a route or a rule. Save favorite layouts. |
| 6 | **Put toys away** | Teach a ball to go in a basket and a leaf to go on a mat. Swap their positions. Later chain search, carry, sort and a celebration trick into a routine the player designed. |
| 7 | **Family field day** | Run two parents and their offspring through the same short course one at a time. Show paths and first choices side by side. Let players spot inherited tendencies and teach the child a different strategy. |
| 8 | **Meadow visitors** | A shy moth lands in the shade. Reward a slow approach and a pause. A successful visit adds a sketch to the Journal. Rotate visitors with different tolerances and replay past encounters freely. |
| 9 | **Pet-made keepsakes** | Turn the actual path of a first solo find or an especially silly fetch into a little stitched trail on a postcard. Add the pet's name and a player caption. Pin favorites in its den. |

## Progress and commercial fit

Use the Journal to surface one observed change and one experiment to try next. For example, “Mochi checked the sunny grass first on four searches. What happens if you hide it in the shade?” Count distinct episodes. Repeated praise can increment `fetchSuccessCount` for the same recent drop, so use `completedFetchThisTick` for the first-return invitation.

Keep core lessons and return visits free. Let ordinary play earn a first trail color or a den pennant. Try cosmetic acorn skins, celebration sprites and postcard frames first. A permanent upgrade could add saved course layouts or roster space. Preserve learned behavior across purchases, refunds and long absences. See [mobile milestones and ownership](docs/mobile.md) before implementing paid content.

## Handoff

Start with the two-tuft headless experiment and a seeded comparison in `scripts/`. Use `scripts/test_fetch_emergence.ts` as a reference for trials and `src/engine/skillSkeleton.ts` for individual movement tendencies. Keep simulation state in the engine, drawing in `src/game/` and menus in React. Run `npm ci`, `npm run lint`, `npm run build` and `node --import tsx --test scripts/*.test.mjs` with Node 24. Record what the pet actually learned and the next unanswered question in each PR.
