# Glow Up — reference breakdown

Reference: `Video by _trng.boo [Dev9nXTzFSr].mp4` (an Instagram Reel from a barbershop), 17.83 s, 720×1280, 30 fps.
Music only: whisper hears no voice. A schoolboy before his haircut, then, on the drop, the finished cut. Every
transition is a hard cut; the drop half is cut as stop-motion, moving for two beats and frozen for two.

The template keeps the **timing** (where the picture changes, holds and freezes against the sound) and the
**kind of transition** (hard cut, hold, freeze, empty frame). Its pictures are flat: type, drawn tiles and
windows, product screens. No footage of the reference is used; its audio is the sample music.

## Method

- Audio: the track extracted with `-c:a copy` (HE-AAC, 17.855 s), decoded to 44.1 kHz mono.
  - Onsets: spectral flux on a short window (512 samples, 1.5 ms hop), full band, under 200 Hz and over 4 kHz.
  - The grid: the period and phase that put the most onset strength on the ticks (searched 0.332–0.335 s and
    0.06–0.13 s).
  - Pauses: a 1 ms RMS envelope. Silence is under -45 dBFS for at least 40 ms. Dips are 20 ms RMS falling about
    10 dB below its surroundings.
  - Cross-check: attack starts of the eight riff notes, from the envelope, sit 2–5 ms before their ticks.
- Video: frame differences find every cut and every frozen run (difference under 0.5 grey levels). Contact
  sheets were made at 4 fps for the whole clip and at 30 fps around each cut, freeze and pause.

## The grid

**One beat is 0.3337 s (179.8 BPM), and tick 0 is at 0.100 s. There are four beats to a bar.**

Tick *k* sounds at `0.1 + 0.3337·k`. Fitted separately, the first half gives 0.3331 s and the drop half 0.3337 s.
One grid stays within 8 ms of both, a quarter of a frame.

**Where a change lands.** A change on a tick shows on the first 30 fps frame that starts at least 10 ms after the
tick, so 10–43 ms after it: with the hit, never ahead of it.
- Its step starts on the tick, or 2 ms after the frame before if the tick comes earlier than that.
- The renderer draws frame *n* at exactly *n*/30, so the frame before shows none of the change, and a move is already
  11–31 ms under way on its own frame. A move started a hair before its frame barely shows there and reads a frame late.
- Hits are sets or ease-out moves; an ease-in would hide a hit for frames.
- The half-beat changes in the stop-start bars follow the same rule from the half tick.

In the rendered sample, every change shows 15–33 ms after its tick (`cue()` and `frameOf()` in `scripts/build.mjs`).

## What the track does, and what the reference does there

| Ticks | Time (s) | Sound | Reference picture |
| --- | --- | --- | --- |
| — | 0–0.10 | Silence | Shot 1 (the boy, before) |
| 0 | 0.10 | One soft low pickup note, then silence 0.27–0.43 | Same shot |
| 1–7 | 0.43–2.77 | **Stop-start riff.** Seven notes, each cut dead about 0.19 s in. Every beat is half sound, half digital silence: 0.62–0.76, 0.95–1.10, 1.30–1.43, 1.62–1.76, 1.97–2.10, 2.30–2.43, 2.62–2.76 | Cut on tick 4 (1.467). Continuous footage: the picture does not react to the gaps |
| 8–15 | 2.77–5.44 | The riff doubles with bass, 6–8 dB louder, and the gaps close. It rings out over ticks 14–15 | Cuts on ticks 8 (2.800) and 12 (4.133) |
| 16–21 | 5.44–7.44 | Quieter, with one tick on every beat | Cuts on ticks 16 (5.467) and 20 (6.800) |
| 22–27 | 7.44–9.44 | **The beat stops.** Onset strength falls to the noise floor and only a held pad sounds (-22 dB). Six beats, 2.0 s | The shot from tick 20 slows to near-still (the boy sits motionless); cut on tick 24 (8.167) |
| 28–31 | 9.44–10.78 | **The rise.** Hits come back on 28, 29 and 30, with 30 the loudest before the drop. There are breaths at 9.60–9.72 and 9.98–10.06, and after 31 the sound sinks 10.54–10.75 | Cut on tick 28 (9.467) to the comb-through |
| 32 | 10.78 | **The drop.** Heavy bass enters (about +30 dB under 150 Hz), with claps on every even tick | **Hard cut to the reveal** (10.833) |
| 32–51 | 10.78–17.45 | Drop, five bars | Each bar is a hard cut on its first tick, two beats of movement, then a **freeze from the clap on its third tick** to the next cut. Freezes at 11.500, 12.833, 14.200, 15.500, 16.867; cuts at 12.167, 13.500, 14.833, 16.200 |
| 52 | 17.45 | Last full hit | Still frozen |
| 53 | 17.79–17.80 | A hit that is cut off at once: **hard stop** at 17.801, silent to the end | Frozen to the last frame (17.833) |

The reference cuts once a bar, 1–3 frames after the tick: 1.467, 2.800, 4.133, 5.467, 6.800, 8.167, 9.467,
10.833, 12.167, 13.500, 14.833 and 16.200. It never uses a flash, zoom-blur or push: every change is a hard cut.
Its only effect is the freeze, entered with a one-frame jump to the frozen image.

## How the template maps it

The **pauses are visible**: wherever the track goes silent or loses its beat, nothing on screen moves.

| Ticks | Scene | On screen | Pause / transition |
| --- | --- | --- | --- |
| 0–3 | `hook` | Empty light ground, then the `labels.before` tag on the pickup. Three lines land one per note | Each line is lit in the accent while its note sounds and turns to ink on the frame after the half tick, as the note stops. The silence is a still frame |
| 4–7 | `mess` | Four tiles fall into a loose pile, one per note | An accent ring on each tile while its note sounds; it goes off with the note |
| 8–11 | `pile` | Four windows land in a cascade, one per hit | No gaps in the sound, so none in the picture: each window lands on its hit |
| 12–15 | `say` | Two lines, on ticks 12 and 13 | Hold while the riff rings out |
| 16–23 | `search` | A search field with one result per beat, ticks 16–21 | **Freeze on tick 22**, when the beat stops: the frame dims and holds |
| 24–27 | `pause` | Empty ground and one static line | The rest of the stopped beat. Nothing moves |
| 28–31 | `rise` | Three words, one per hit (28, 29, 30) | **Tick 31 empties the frame**: the breath before the drop is a blank ground |
| 32–35 | `reveal` | Hard cut to the dark ground: the wordmark, the product picture pulling back from 108 %, and one line | Moves for two beats, then **freezes on the clap** (tick 34): an accent keyline round the picture, and the line's full stop (the accent square) |
| 36–47 | `feature` ×3 | The title (from the cut) over a product picture moving (push-in, pan, rise); the title scrolls behind as outlined ghost type | Freezes on ticks 38, 42 and 46: the motion stops dead and the keyline and the title's full stop land |
| 48–end | `sign` | The accent ground; the wordmark and tagline push in | Freezes on tick 50, where the address lands, and holds through tick 52 and the dead stop, as the reference holds its last freeze |

Captions after the drop are on screen from the cut, so each is readable for a whole bar; the freeze adds only the keyline and the full stop. All text sits inside the TikTok, Reels and Shorts safe areas. Movement after the drop is linear (`ease: none`) and ends at the picture's resting place. The freeze is the
frame where the movement stops, so it reads as a stopped frame, not a slow ease-out.

## Differences from the reference

- **Before vs after.** The reference contrasts two looks of one person. The template contrasts two grounds (light,
  then dark at the drop) and two states of the product story (scattered material, then the product).
- **Visible pauses.** The reference's picture runs straight through the riff's gaps and the stopped beat. The
  template holds, freezes or empties the frame there, as asked.
- **Half-tick changes.** These are only in the stop-start bars, where each note goes silent near the half beat.
  Everywhere else a change sits on a tick.
- **Cut timing.** The reference's own cuts lag the ticks by one to three frames, unevenly (the drop shows 55 ms
  after its tick, on frame 325). The template does not copy them. Every change shows on the first frame at least
  10 ms after its tick: the drop on frame 324 (10.800 s, +22 ms), the freezes on frames 344, 384, 424, 464 and 504,
  and the bar cuts on frames 364, 404, 444 and 484. That is one frame earlier than the reference throughout the drop.
