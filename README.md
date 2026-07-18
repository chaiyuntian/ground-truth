# Ground Truth

A walking game about verbal abuse. **The tactics are the terrain.**

```bash
npm install
npm run dev
```

`W` walk · `A`/`D` turn

---

## The idea

Most games about emotional harm *narrate* it — you read what happened to someone else.
This one doesn't narrate. It makes the ground do it.

You walk a valley. A conversation plays out as you go. Each thing that gets said to you is
a named tactic from the clinical literature, and each tactic is a **verb the terrain
performs on you**:

| Tactic | What the ground does |
|---|---|
| **Belittling** | The ground sinks a notch. The world didn't change — you got smaller. |
| **Global negation** | The ground you were about to step on is deleted. Hard edges, no transition. |
| **Gaslighting** | The terrain **behind you** is rewritten, once it's out of sight. |
| **Stonewalling** | The path ahead collapses. No explanation. You just stop. |
| **DARVO** | The ground tilts until you slide — and the slide is scored as your mistake. |
| **Guilt-tripping** | You get heavier. Same path, more effort. |
| **Isolation / control** | The corridor quietly narrows. |

You also carry something: the thing you wanted to say, as a cloud of letters orbiting you.
Every tactic knocks some loose. They fall, land, and stay there — **face-down, overlapping,
unreadable.** What you didn't get to say, you don't get to re-read either. The count in the
corner is the only honest scoreboard in the game.

## Gaslighting is a deliberate engine bug

The terrain is deterministic — fixed-seed hash noise, no `Math.random`, so the same
transcript grows the same world on every machine. Determinism is the floor everything else
stands on.

Gaslighting **violates it on purpose**. When that tactic fires, the game re-seeds the
chunks behind you that you can no longer see. Turn around and the hill you remember is
flat, and the world insists it was always flat. In any other game this is a bug you'd file.
Here it's the thesis.

## There is an exit

The valley walls are steep, but they are never walls. You can climb out at any moment, from
the very first step. Nothing marks it, nothing suggests it, and the game never mentions it —
which is the point, and is also how it works outside the game.

Walking off the path is one of the two endings. It's the better one.

## The debrief

While you're walking, the game never comments — no labels, no lessons, no score. Only when
you stop does it name what happened: each line replayed with the tactic it is, and why that
tactic works. Recognition is the whole payload, and it lands harder after you've felt it in
your legs than it would as a tooltip.

## Where the content comes from

The taxonomy is real; the dialogue is not sourced from anyone. The rule is
**corpora provide grammar, never dialogue** — the tactic set is grounded in the CDC's
NISVS instrument, UK Home Office statutory guidance on coercive control, Duluth, Freyd's
DARVO, Gottman, and the MentalManip technique taxonomy, while every spoken line is written
for this game.

Full attribution, licence status of every source consulted, and the coverage gaps we know
about: [`docs/sources.md`](docs/sources.md).

## Architecture

Each subsystem is a small class with `update()` / `dispose()`; tunables live in
[`src/config.ts`](src/config.ts) so behaviour can be reshaped without touching systems.

```
src/
  core/noise.ts      deterministic hash noise + fBm, seeded from the transcript id
  core/glyphs.ts     runtime canvas glyph atlas (no text library)
  world/height.ts    heightAt(x,z) — the single source of truth. Also the gaslight epoch table.
  world/terrain.ts   chunk streaming, incremental build, per-face normals, frustum culling
  world/sky.ts       light + fog (fog far == terrain view radius, by construction)
  game/transcript.ts the corpus-as-grammar layer: a transcript is a level
  game/tactics.ts    tactic → terrain verb. The argument of the whole piece.
  game/cargo.ts      what you're carrying, and what falls
  game/player.ts     walking, grounded analytically — never a mesh raycast
  ui/hud.ts          subtitles and the debrief
```

`heightAt(x, z)` is a pure function of position and the current deformation field. Terrain
meshing, player grounding, and where fallen letters land all read that one function, so the
visible world and the logical world can never disagree — except when a tactic makes them.

**Adding a transcript** = adding a level. Seed is `hash(transcript.id)`, so a conversation
deterministically grows its own valley. The shape of the difficulty curve isn't authored;
it's the shape of that conversation.

## Adding a tactic

1. Add it to the `Tactic` union in `src/game/transcript.ts` with a label and a note.
2. Add its terrain verb in `src/game/tactics.ts`.

The bar for a new tactic: **it must change how walking feels.** If it only changes what the
subtitle says, it's not a tactic, it's a line.

## Status

Playable end to end, one transcript, both endings. Verified: tactics fire and deform, the
gaslight rewrite genuinely changes terrain behind the player, cargo depletes, and the
debrief names all ten turns.

Known rough edges: no audio, no mobile controls, one level, and the fallen letters could
carry a lot more weight than they currently do.

## Licence

MIT — see [LICENSE](LICENSE).

---

If you are experiencing this: US National Domestic Violence Hotline **1-800-799-7233** ·
UK National Domestic Abuse Helpline **0808 2000 247**.
