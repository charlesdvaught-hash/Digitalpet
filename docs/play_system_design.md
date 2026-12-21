# Play System Design — One Embodied Learner, Many Situations

> **Central promise:** *You don't operate a pet. You make a life with one.*  
> You learn how to play with this animal. It learns how to play with you and the world.  
> The distinctive twist isn't "there's a neural network under the hood" — it's that the **same persistent brain** carries its history across every activity through a **common sensorimotor interface**.

*(Note: Draft references both "Organoid Playpen" / Digitalpet and "Little Wilds" concepts.)*

---

## 1. Architectural Boundary (Non-Negotiable)

```text
Activity (world protocol) sets up the situation
        ↓
Physics creates sensory and body feedback
        ↓
Persistent recurrent brain produces low-level actions
        ↓
Physics resolves what happens next

Natural consequences & deliberate rewards modify the brain.
Scoring and telemetry observe the loop — they NEVER steer it.
```

In practice:
1. **Activities are world protocols, not controllers.** A protocol configures layout, objects, timing, consequences, reward opportunities, and evaluation metrics. It never prescribes the pet's route, dodge direction, or throw.
2. **One common sensorimotor contract.** Give the brain **physical evidence** — relative object position/motion, contact, sound, scent, internal body state (fatigue, hunger, startle, pain, temperature) — **not** semantic inputs like `dodge_now`, `ball_incoming`, `fetch_input`, or `briar_input`. Only expose motor outputs the body can actually perform.
3. **Separate consequences, reinforcement, and scores.**
   - A snowball gives a brief harmless startle/splat sensation.
   - A briar causes contact pain.
   - A target rings/flashes.
   - A score like "successful dodge" is **telemetry**, not a hidden reward signal (unless explicitly declared and tested as an intentional teaching channel).
4. **One persistent brain across activities.** If skills interfere, inspect shared sensory channels and credit assignment before ever considering separate per-game controllers. Transfer learning is the goal.
5. **Separate state categories for honest saving, cloning, branching, and inheritance:**
   - Initial / inherited brain properties (genome, structure, priors)
   - Learned state (plastic synapses, eligibility/plasticity traces, baselines)
   - Momentary physiology (membrane potentials, fatigue, energy, hunger, startle, temp)
   - World state (positions, velocities, objects, layout)
   - History / journal (events, runs, readable behavioral observations)
   - PRNG state (for deterministic, bit-reproducible replays and branching experiments)
6. **Replays & headless trials run the exact same fixed-tick simulation** as live play — never an approximate UI reconstruction.

---

## 2. Shared Play Ingredients

- **Things to notice:** object positions & relative velocities, sounds/ripples, contact/bumps, startle/pain, thermal/scent gradients, internal bodily state (fatigue, energy, holding state).
- **Things to do:** turn, move, orient, approach, avoid; and when supported by the body: carry, release, aim/throw.
- **Things that happen:** collisions, food found, play continues, target rings, creature gets startled, opportunity disappears.
- **Things that persist:** learned associations, movement habits, preferences, fatigue, individual history.

### Activity Matrix (Arrangements of the Same Ingredients)

| Play activity | What it invites the pet to learn |
|---|---|
| **Toss and retrieve** | Track a moving object, intercept, carry back, release |
| **Snowball play / dodgeball** | Track trajectories, anticipate arrival, evade/catch, and later aim back |
| **Hide and seek** | Search, use landmarks/scent, remember where something disappeared, maybe hide |
| **Agility course** | Choose a route, time a crossing, adapt when a gate/obstacle moves |
| **Toy sorting / put-away** | Distinguish objects, carry to distinct places, learn a short sequence |
| **Social games** | Notice invitations, take turns, repeat spontaneous gestures, choose whether to join |

*Transfer principle:* Better tracking of moving objects in snowball play should help in toss-and-retrieve — not because the game grants a `"projectile skill"` flag, but because both games exercise the same brain through the same senses and body.

---

## 3. First Showcase: Soft Snowball Volley

Uses the temporal nature of a recurrent spiking brain (responding to *motion*, not just static coordinates):

- **v1 (Locomotion only — matches current body):**
  - Player starts the throw; pet chooses to dodge, chase, catch, inspect, or disengage.
  - Ball motion is visible before arrival so anticipation can emerge.
  - Hit = brief harmless splat/startle sensation. Miss = ball remains in the yard to chase or return. Play continues when the creature stays engaged.
  - Vary **speed, angle, distance, and target position** so the pet can't memorize a single timing/route.
- **v2 (Requires real aim-and-release motor outputs):**
  - Add aim-and-release actions **only** when the body and brain can genuinely manipulate and release/throw toward a large target with clear physical feedback (sound, splash, reward opportunity).

---

## 4. Five-Pillar Player Fantasy & Readable Outcomes

| Player fantasy | Possible play |
|---|---|
| "We have our own routines." | Pet chooses a toy; player responds; spontaneous gestures become rituals. |
| "I made a world for it." | Arrange habitat, routes, hiding spots, food, visitors, changing rules. |
| "We're playing together." | Fetch, hide-and-seek, agility, snowball play, friendly sparring. |
| "I want to know what it learned." | Revisit a changed setup, compare runs/branches, test a hypothesis from the journal. |
| "This pet is one of a kind." | Save favorites, raise siblings differently, preserve lineage. |

- **No manual-praise treadmill & no guilt timers:** Natural outcomes teach automatically; care matters because it changes the animal's experience, not to force daily logins.
- **Readable field journal first, lab view optional:** Plain-language behavioral observations (e.g., *"Pip took the long route in 4 of 6 visits"*, *"After the gate moved, Pip kept trying the old opening"*). Keep raw neural visualizations in an optional lab view.

---

## 5. Current Capability Audit (Against `src/engine/reservoirBrain.ts` v5)

| Capability | Current Status in Repo | Gap to Close |
|---|---|---|
| **Tracking static object (L/R/near)** | ✅ Present (currently semantic: `sBall*`, `sFeet*`, `sTreat*`) | Refactor to **object-agnostic visual/motion channels** (angle bins / relative L/R + distance + approach speed) so skills transfer across objects & games. |
| **Anticipating moving objects** | ❌ Missing | Add **relative velocity / optical flow** inputs (e.g., closing speed, lateral angular velocity) — no `"ball_incoming"` semantic flag! |
| **Steering & speed control** | ✅ Present (`mTurnLeft`, `mTurnRight`, `mForward`) | Verified learning on randomized Rule-Flip (`0.848 → 0.824`) and DishBrain Volley (`0.344 → 0.436`). |
| **Choosing / disengaging** | ⚠️ Partial | Add continuous energy/fatigue/startle body signals into the reservoir so disengaging/resting emerges naturally rather than from JS flags. |
| **Short-term memory (recurrence)** | ⚠️ Unproven on delayed tasks | Current `ReservoirBrain` has recurrent liquid dynamics, but needs an explicit **delayed-cue / occlusion test** (object vanishes behind obstacle) to verify fading memory actually carries information. |
| **Contact, startle, pain, sound** | ⚠️ Minimal (`sWall` only) | Add generic physical channels: `contact/bump`, `startle`, `sound/chime`, `scent` — decoupled from score/reward. |
| **Carrying & releasing** | ✅ Present (`mGrab`, `mDrop`, `sHolding`) | Needs object-agnostic grasp physics + honest drop consequences. |
| **Aiming & throwing** | ❌ Missing | Do **not** fake throwing. Only build v2 Snowball aim-back once body & brain have real charge/release or directional throw actuators. |
| **Deterministic replay & state separation** | ❌ Missing in v5 | `ReservoirBrain` needs clean `serialize()` separating **genome**, **learned weights/traces**, **physiology**, **PRNG state**, and **world/history**. |

---

## 6. Verification Checklist (Every Activity / Brain Change)
- Compare plastic brain vs. **frozen-weight control**, **early/mis-timed reward**, and **no reward** on matching seeds.
- Keep **controlled left/right `benchDiode()` probes** (confirm slope flips sign on reversal).
- Test with **varied speed, angle, distance, and layout** (verify behavior survives a changed setup).
- Confirm **telemetry/score never leaks** into reward signals silently.
- Verify **cross-activity transfer** empirically (e.g., pre-train tracking in Snowball Volley → test in Toss & Retrieve vs. naive control).
