# Animation Handoff — Neo-8-Bit Additive Clips for the Playpen

Adapted from the generic R3F spec to this codebase: Canvas 2D, procedural
pixel sprites, 384×240 virtual resolution, fixed 60 Hz world tick, pooled
particles. **Every clip here is additive** — layered on top of the sim —
never a replacement for `animState` or world physics.

---

## 1. Non-negotiable color rule: every creature is an individual

`CREATURE_PALETTES` in `src/game/palette.ts` is currently **per species**
(bug / fairy / squid). The handoff contract requires **per individual**:

```ts
// Extends the species ramp; stored per creature, never regenerated.
type Appearance = {
  palette: CreaturePalette;   // full 11-role ramp (outline→wingGlint)
  particleSeed: number;       // layout variation only — never a color source
};
```

- Derive an individual ramp at spawn/breeding by hue-jittering the species
  `CreaturePalette` (±8° hue, ±6% lightness per role is plenty), then **save the
  resolved hex values on the creature's serialized state**. Do not regenerate
  per render or per reload — palette is identity.
- Role mapping (already close): `outline`→ink, `dark`→shadow band,
  `mid`/`light`/`belly`→body ramp, `accent`/`wingOrFin`→accentA/B,
  `spot`/`wingGlint`→highlight, `cheek`/`eyeWhite`→fixed features.
- VFX reads the **acting** creature's palette. No element/species lookups
  anywhere; a breeding pair's shared species must not force shared colors.

## 2. Presentation — already native, keep it honest

This engine is *already* neo-8-bit: a 384×240 virtual canvas with
integer-rounded `fillRect` pixels and hue-shifted shade ramps (`SNES_PALETTE`,
warm-indigo ink instead of black). The spec's requests map to what exists:

- **Virtual resolution:** `PEN_WIDTH × PEN_HEIGHT` (384×240). No upscaler needed
  — the canvas is nearest-neighbor by construction; keep `Math.round` on every
  draw coordinate (current convention, don't break it).
- **Shade bands:** the `dark → mid → light` ramp per creature is the band
  quantize. Don't add gradients.
- **Design grid:** the spec's 30 fps timing grid = **every other world tick**
  at 60 Hz. Express clip durations in 30 fps frames, implement as tick counts.
- **Dither:** skip the shader — emulate ordered dither with 1px checkerboard
  gaps when fading particles (skip every other pixel on alternate frames).
- **Bloom/CRT:** out of scope for canvas; sell impact with crisp silhouettes,
  not glow.

## 3. Scene & playback contract (translated)

| Spec concept | This codebase |
|---|---|
| `gameRoot` | `world.creature.x / y / z / heading` — sim-owned. **Clips never write it.** |
| `visualRoot` | new `CreatureVisual` additive offsets consumed by `drawCreature` |
| `fxRoot` | `world.particles` pool (**hard cap `MAX_PARTICLES = 32`** — budget every clip) + `PixelEffects` |
| anchors | derive from sprite bounds: `nose` ≈ heading×11px, `center` ≈ (x, y−z−6), `hit` = contact px |
| `onEvent` | `world.emitAudio(...)` + `animState`/`animTimer` transitions |
| `onMotion` | not needed — locomotion stays in `OrganoidBrain` motor pools |

```ts
type CreatureVisual = {
  dx: number; dy: number;      // pixel offsets (shake, recoil)
  squashX: number; squashY: number; // 1.0 = neutral; crouch = ~0.8/1.15
  lean: number;                // px of heading-axis lean
  flashUntil: number;          // tick until which body draws palette.highlight
};

type CreatureClipName = 'breath' | 'quickstep' | 'coil' | 'stagger' | 'flourish';

playCreatureClip(name, {
  visual,              // CreatureVisual applied in drawCreature — additive
  heightPx: H,         // creature sprite height (~18px), NOT world units
  palette,             // the individual's Appearance.palette
  direction,           // radians, for directional clips
  onEvent,             // (name) => e.g. 'land' | 'charged' | 'release' | 'impact'
});
```

Clips own **only** `CreatureVisual` and their own timer. They restore neutral
exactly on completion — `animState` remains the behavioral truth underneath.

## 4. Five additive creature clips

All frame counts are 30 fps design frames (= every other 60 Hz tick).
`H` = creature sprite height in pixels (~18).

### 4.1 Meadow-Breath Idle — loop 48f / 1.6s
Extends the existing `walkStep`/`antBob` bob; keep it quieter than gameplay.

| Frames | visualRoot | fx |
|---|---|---|
| 0–12 | rise +0.015H, squashY→1.02 | foot-glyph: 6–8 broken `palette.accent` px ring, radius ~0.28H, brightens in |
| 12–20 | hold, upright | 3 diamond motes drift up behind shoulders (particles, ≤3 pool slots) |
| 20–36 | sink to −0.008H | motes fade by dithered coverage |
| 36–48 | exact return | glyph dims; one `spot` px flickers |

Map onto existing states: runs under `idle`/`bask`, suppressed under
`carried`/`sleep`. Frame 48 must equal frame 0.

### 4.2 Pixel-Snap Quickstep — one-shot 15f / 0.5s
The dodge/approach burst — pairs with the `burstSprint` skeleton trait.

| Frames | visualRoot | fx |
|---|---|---|
| 0–2 | crouch −0.025H, pull back | 2 square dust px backward |
| 2–6 | lean +stretch along move axis | 2–3 afterimage blits (cached sprite frame, `accent`/`wingOrFin`, dither-fade) |
| 6–7 | arrive; 1f overshoot | 3 angular speed bars behind |
| 7–10 | squashY 0.92 → rebound 1.03 | broken ground ring expands; dust tiles hop |
| 10–15 | ease to neutral | clear afterimages |

The brain still owns the actual translation — clip supplies **lean/squash/
dust only**. If a normalized movement alpha is ever needed, expose it via
`onEvent('motion', α)`; never touch `creature.x` from the clip.

### 4.3 Glyph Coil Charge — build 24f / 0.8s, hold loop, release 5f
**This is literally the existing `crouch → stallLunge → 'lunge'` release** —
the clip formalizes its visual treatment and the hold state.

| Frames | visualRoot | fx |
|---|---|---|
| 0–4 | compact crouch (existing `crouch` squash) | 4 square sparks at feet |
| 4–9 | rise into brace | segmented glyph blocks form broken torso ring |
| 9–15 | +0.015H, braced | 2 angular rings, opposite rotation, different heights |
| 15–20 | tighten | 6 motes spiral inward, 1–2f trails |
| 20–24 | held peak | converge to `spot`-colored core; emit `charged` |
| hold | subtle pulse | rings keep slow orbit — **no more rising** |
| release 0–2 | snap | rings collapse; 1f core flash; emit `release` + `lunge` audio (already wired) |
| release 2–5 | → neutral | starburst + square chips pop |

Same geometry for every creature — only its saved RGB changes.

### 4.4 Hitstop Stagger — one-shot 10f / 0.33s
Maps to `startle` (briar poke, discourage) — currently an emote only; this gives it a body.

| Frames | visualRoot | fx |
|---|---|---|
| 0–1 | local freeze | 1f flash toward `palette.spot`/highlight |
| 1–3 | snap 0.04H away from hit dir, squash away | 4 square sparks at contact px |
| 3–5 | overshoot, tip back | 4-point star on confirmed contact |
| 5–8 | diminishing 2-step wobble | outline returns to `ink` |
| 8–10 | restore pose | clear sparks |

### 4.5 Starburst Victory Flourish — one-shot 30f / 1s
Lands on `fetch_complete` + `victorySpinTimer` (already a spin; add the body).

| Frames | visualRoot | fx |
|---|---|---|
| 0–4 | crouch, draw in | faint broken diamond ring at feet |
| 4–10 | hop ~0.22H (creature.z exists — use it), stretch near peak | 2 diamonds rise beside |
| 10–15 | clean peak pose | 8-diamond radial fan, individual palette |
| 15–20 | descend, proud | broken ring opens, diamonds drift in stepped px |
| 20–23 | land, squash, 1f settle | ground ring + dust tiles |
| 23–30 | hold → ease to idle | one warm `spot` sparkle crosses silhouette |

## 5. Five reusable overlays (pet-scale reinterpretations)

Attack overlays here serve **pet-scale physical play**, not combat — same
geometry discipline though: camera-facing pixel ribbons/polygons, ink backing +
accent fill + highlight stripe, scaled from `H` and target radius `R`
(ball ≈ 5px, treat ≈ 4px, creature ≈ 9px half-height).

`hit: false` still plays the motion — no flash, no recoil, no burst. `onImpact`
fires at the actual contact frame.

| # | Spec overlay | Playpen mapping | Impact frame |
|---|---|---|---|
| 1 | Sun-Crescent Slash | **Paw swat** at orb/overhand swipe — 100–120° ribbon across the ball | 5/9f |
| 2 | Three-Mark Claw Rake | **Scrabble/dig** at grass or briar edge — 3 staggered tapered cuts @ 4,6,8f | 8/12f (one recoil, last cut) |
| 3 | Chomp Snap | **Treat chomp** — jaws form around treat along creature→target line, clamp 5f | 5/12f |
| 4 | Tailbreaker Sweep | **Body bash / sweepSteer** — thick 150° ribbon + 8-sided ground ring, weighty | 8/15f |
| 5 | Glyph Bolt / Spit | **Orb return spit / treat arc** — chunky diamond on shallow arc, afterimages | arrival |

## 6. Vintage shake (direct port — already pixel units)

Canvas is already in virtual pixels, so the spec's pixel shake applies verbatim
to `CreatureVisual.dx/dy`, never to world coordinates:

- Light jolt: `[0, −1, +1, 0]` px over 4f — briar graze, ball bump.
- Heavy jolt: `[0, −2, +1, −1, 0]` px over 5f — fence slam, full briar poke.
- Canvas-level shake: reserve for `fetch_complete` landing only; everywhere
  else shake the creature, not the yard.
- Never stack a full stagger with a second full-strength jolt.

## 7. Definition of done

- All 5 clips drive only `CreatureVisual` + `animState` — zero writes to
  `creature.x/y/heading` (additive, not steering — same boundary as the brain).
- All 5 overlays work anchor-free (bounds + direction fallback).
- One creature's saved `Appearance.palette` fully colors its body **and** its
  VFX; two same-species creatures can differ in every role.
- No species/element/attack-name color lookups anywhere.
- Particles respect `MAX_PARTICLES = 32` — clips budget ≤10 slots each.
- One-shots restore the exact saved pose and emit their named events
  (`land`, `charged`, `release`, `impact`) — `lunge`, `wiggle`, `bounce` audio
  already wired through `WorldAudioEvent`.
- Reads at 384×240 with outlines off: silhouette first, sparkle second.
