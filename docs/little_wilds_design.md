# Little Wilds — life after fetch

A player can train fetch in five minutes and feel finished. Seeking a hidden object can feel like another chase. Try a different decision first. Can my pet resist a tempting shortcut when I stop warning it?

## First conversation with the player

Try one movable briar patch. Let the player see a first approach, warn the pet as it nears the thorns, then move the patch and withhold help. Throw a ball past it to create competing motivations. A brush gives brief feedback and a chance to learn. Keep the lesson free of health loss.

- Give the brain local sensory evidence. Let its spikes, fatigue, past experience and movement style produce the response. Avoid scripted routes, guaranteed dodges and random personality labels.
- Keep warnings distinct from fetch praise. Separate coached approaches from independent ones. A carry or moving the patch cancels the observation. Preserve learned associations per pet across saves. Resume in free play.
- Ask players what they saw before revealing scores. Did they change their timing for this pet? Did the pet keep playing or avoid the whole game? Choose the next interaction with the player.

## Possible building blocks

These are prompts for playtesting. Iterate on one interaction at a time.

- **Obstacle course.** Pair a stationary hazard with a moving one. Let the player cue a pause as a gate swings, then stay quiet on the next lap. Swap timing to separate waiting for an opening from memorizing a delay.
- **Adventure.** Offer a safe long path and a risky shortcut to a berry. Combine approach, avoidance, carrying and return. Give the player one call to spend on the way out or back. Count safe deliveries alongside brushes so standing still buys nothing.
- **Friendly sparring.** Practice a tell with a padded target the player moves. Can the pet feint, wait, dodge or commit against a similarly trained companion? Explore 20+ attacks if the first exchanges feel personal. Cross five approaches (rush, hop, sweep, flank, feint) with four finishes (tap, push, spin, pounce). Keep variants when timing, reach or counters change the player's coaching.
- **Likes and dislikes.** Give two equally reachable activities, swap sides and track repeated voluntary choices and refusals across visits. Show observations in the Journal, such as “Pip waited by the bell on four of six visits.” Let preferences shift with experience. Compare siblings raised by different players.

## Brain capacity and DigitalOrganoid

Player skill should affect what each pet learns. Run `npm run simulate -- --count 12 --trials 12 --strict` before and after changing reward credit. Look for an advantage from timely coaching over both unrewarded practice and the same actions spent early. A premature reward can still catch a good move from the previous throw. Inspect individual misses and timing flags before changing the floors. [Batch simulation and replay](docs/simulation.md)

Start with 240 neurons. Compare matching seeds across bug, fairy and squid, then repeat on fresh layouts after reload. Test with learning disabled, cues mirrored and memories reset. Measure contacts, continued movement, fetch retention and variation within each starter.

DigitalOrganoid found that food counts could increase without reliable steering. Borrow its controlled left/right probes and keep Python sweeps offline. The two projects use different motor and sensor layouts. Transfer experiments and small input fixtures before considering trained weights. [Experiment notes](https://github.com/charlesdvaught-hash/DigitalOrganoid/blob/969dcd6ce8e7d3e6859d1493538dc22dbdd3020c/HANDOFF.md) · [Reference diagnostic](https://github.com/charlesdvaught-hash/DigitalOrganoid/blob/969dcd6ce8e7d3e6859d1493538dc22dbdd3020c/gpu_evolve.py#L1193)

If skills interfere, isolate credit assignment and sensory overlap first. Compare 240, 320 and 480 neurons under identical lessons. Select the smallest model that retains several skills, shows individual variation and fits phone frame budgets. Check old saves and breeding before changing defaults. Edit DigitalOrganoid for reusable diagnostics. Fork if game-specific topology or save constraints require sustained divergence.

## Other ideas to revisit

| Experiment | Player choice and reason to return |
| --- | --- |
| **Hide & Seek** | Try reversed roles. The pet hides an acorn and the player learns its tells. For scent work, mirror the [paired sensors](https://github.com/charlesdvaught-hash/DigitalOrganoid/blob/969dcd6ce8e7d3e6859d1493538dc22dbdd3020c/jules/organoid_simulator/creature_embodied.py#L167-L184) and test equal and swapped cues. |
| **Secret handshake** | Wait for a spontaneous twirl, crouch or burst, tap a two-beat cue, then praise a repeat. Name the trick. Next visit, try the cue without a treat. Compare against uncued behavior before claiming recognition. |
| **Wait for it** | Roll the ball and teach the pet to wait for a flag before chasing. Vary the delay. The same throw now tests impulse control, and a reliable wait can start a relay. |
| **Pet picks today's game** | Put a ball, acorn and nap cushion by the porch. Watch which one the pet approaches. Accept its invitation or suggest another game. Show how preferences change over several visits. |
| **Build a tiny agility course** | Drag two gates and a bell onto the grass. Reward passing through in order, then move a gate to see whether the pet learned a route or a rule. Save favorite layouts. |
| **Put toys away** | Teach a ball to go in a basket and a leaf to go on a mat. Swap their positions. Later chain search, carry, sort and a celebration trick into a routine the player designed. |
| **Family field day** | Run two parents and their offspring through the same short course one at a time. Show paths and first choices side by side. Let players spot inherited tendencies and teach the child a different strategy. |
| **Meadow visitors** | A shy moth lands in the shade. Reward a slow approach and a pause. A successful visit adds a sketch to the Journal. Rotate visitors with different tolerances and replay past encounters freely. |
| **Pet-made keepsakes** | Turn the actual path of a first solo find or an especially silly fetch into a little stitched trail on a postcard. Add the pet's name and a player caption. Pin favorites in its den. |

## Progress and commercial fit

Keep core lessons and return visits free. Let ordinary play earn a first trail color or a den pennant. Try cosmetic course themes, celebration sprites and postcard frames first. A permanent upgrade could add saved course layouts or roster space. Preserve learned behavior across purchases, refunds and long absences. See [mobile milestones and ownership](docs/mobile.md) before implementing paid content.

## Handoff

Use `scripts/test_fetch_emergence.ts` as a reference for trials and `src/engine/skillSkeleton.ts` for individual movement tendencies. Keep simulation state in the engine, drawing in `src/game/` and menus in React. Run `npm ci`, `npm run lint`, `npm run build` and `node --import tsx --test scripts/*.test.mjs` with Node 24. Record what the pet actually learned and the next unanswered question in each PR.
