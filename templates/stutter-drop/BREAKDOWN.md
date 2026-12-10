# Stutter Drop — reference breakdown

Reference: `Video by fit_sora_ [Dgeuia7zGiS].mp4` (a gym-motivation Reel), 720×720, 30 fps, 9.8 s of picture and
9.916 s of AAC audio (44.1 kHz; the first 5,058 samples are encoder priming, trimmed by the file's own edit list).
Music only: whisper hears no words. A phonk-style track: cowbell riff and 808, a drumless breakdown, a stuttered build,
a drop. The template keeps the track and its structure and throws away the footage: its picture is flat product
transitions, timed by the audio.

## How the audio was measured

- **Onsets**: spectral flux on a 2048-point STFT every 5 ms (full band, under 150 Hz for the 808, over 4 kHz for the
  transients).
- **Silences**: RMS in 10 ms windows every 5 ms; a pause is below −27 dB for 50 ms or more.
- **Grid**: the period and phase that put the most onset strength on the ticks, searched over the whole track (period
  0.2800–0.3150 s in 0.05 ms steps, phase in 1 ms steps, then refined). Fitting the intro, build and drop on their own
  gives 0.2944 / 0.2948 / 0.2923 s; the whole-track fit holds everywhere: all 22 ticks that carry a hit, and the
  half-tick hits 6.5 and 22.5, are within ±5 ms of their onset peak, except tick 0 (it rises from silence, so its peak
  lands 10 ms early). The other ticks carry no hit: 10–16 have no drums, 18 and 20 are soft 808 notes.

**Result: one tick every 0.2955 s from 0.0855 s** (203.05 a minute: eighth notes at 101.5 BPM). Bars of eight ticks
start on 1, 9, 17 and 25; tick 0 is a pickup. Tick 33 (9.837 s) falls after the picture ends.

## The timing map

| Event | Tick | Seconds | Audio | What the reference does there |
| --- | --- | --- | --- | --- |
| Lead-in | — | 0–0.087 | Digital silence | Two grey frames, two black |
| Riff | 0–9 and 6.5 | 0.086–2.94 | A hit on every tick; strongest 0, 3, 5, 6, 9 | `2027 IS COMING...` (white, red), centred, pushing in from tiny to about half the width. A stock glitch overlay flickers over it: grey bands and whole grey frames |
| Breath | 7.83–8.00 | 2.397–2.452 | 55 ms silence (−30.5 dB) | Nothing; the overlay carries on |
| Breakdown | 10–16 | 2.94–5.11 | Drums out, only the bell melody (−15 to −28 dB) | Same text, same overlay: it does not mark the break |
| Stab | 17 | 5.109 | Stab, 0.25 s | Overlay flash |
| Silence | 17.84–18.03 | 5.355–5.415 | 60 ms, −33.6 dB | A faint overlay flicker (5.367) |
| Soft note | 18 | 5.405 | 808 note, no transient | — |
| Silence | 18.53–19.01 | 5.560–5.705 | 145 ms, −34.7 dB | Overlay flashes white (frames 168–170) |
| Stab | 19 | 5.700 | Stab | — |
| Silence | 19.83–20.02 | 5.944–6.004 | 60 ms, −36.8 dB | — |
| Soft note | 20 | 5.996 | 808 note | — |
| Silence | 20.43–21.00 | 6.119–6.293 | 175 ms, −38.8 dB | Overlay flash just before it (6.100), a faint band inside (6.200) |
| Stab | 21 | 6.291 | Stab | — |
| Silence | 21.83–22.50 | 6.533–6.737 | 205 ms, −38.4 dB, the longest | Overlay bands keep moving |
| Stab | 22.5 | 6.734 | Off-beat stab, runs into 24 | — |
| Stab | 24 | 7.178 | Stab | **The big transition**, one frame early (frames 214–219, 7.13–7.30): a one-frame crossfade, then a zoom-blur with a blue light streak into the gym footage and a four-line text block |
| Pre-drop | 24.83–25.00 | 7.421–7.476 | 55 ms, −33.7 dB | The footage simply runs on |
| Drop | 25 | 7.473 | Full beat, 808 | A soft cut three frames late (7.567) |
| | 26 | 7.769 | Soft | — |
| | 27 | 8.064 | Hit | Hard cut, one frame early (8.033) |
| | 28 | 8.360 | Hit | Hard cut, one frame early (8.333) |
| | 29 | 8.655 | Hit | Push-in on the same shot (8.667) |
| | 30 | 8.950 | Hit | White radial zoom-blur, three frames, new shot (8.933–9.033) |
| | 31 | 9.246 | Hit | Whip blur into a new shot (9.267–9.300); a glitch frame at 9.433, off the grid |
| | 32 | 9.542 | Hit | Blue radial flash, two frames, then the text alone on black (9.633–9.8) |

What the reference gets wrong, and the template does not copy:

- **The overlay ignores the music.** Its flashes repeat every 89–90 frames (2.967 s: frames 32/121/211 and 79/168 are
  the same flash), so they run straight through the breakdown and the stutter's silences.
- **Its own cuts are uneven**: from a frame early (27, 28) to three frames late (25), and the big transition sits on
  tick 24 instead of the drop.

## How the template maps it

| Reference | Template |
| --- | --- |
| `2027 IS COMING...` growing | `hook`: 1–2 lines, `*accent*` words in the accent colour, on screen from frame 0 at 72 % and pushing in (`power2.out`): to full size by tick 10, or with riff pictures by tick 3 (the first second). The sample asks 「你的簡報／還長這樣嗎？」 |
| The footage behind the type | `riff` (optional): five pictures under the hook, which cuts to a compact block at the top of the clear band on tick 3. They change on the strong riff hits after the first second and on the pickup: ticks 3, 5, 6, 6.5, 9. The sample shows dated classroom slides there (2004 clip art, rainbow WordArt) |
| Glitch overlay | Flat: the ground flashes grey for one frame on the five strong hits; one to three grey bands cross the frame for two frames on the other hits (fixed seed per tick) |
| Breath (55 ms) | Everything in the riff (hook and picture) disappears for one frame |
| Breakdown, overlay running | A **hold**: one still frame and no step at all between ticks 10 and 17. With riff pictures it is the hook over the picture from tick 9; otherwise `hold`, or the hook where it stopped |
| Stabs and silences | One picture per stab, slammed in (1.12 → 1 in 0.12 s): with `fit: whole` the whole slide up to 960 × 720 (the sample: five more dated slides), or a word over a 720 px square crop at `focus`, or a word alone. The soft notes on 18 and 20 show the stab before at 30 %. Every silence is the empty ground, from the first frame at least 10 ms after the sound stops to the next tick's own frame |
| Zoom-blur into the footage (tick 24) | The last stab zooms to 1.5× and blurs to 18 px until the pre-drop silence, which is blank. The sample puts its most cluttered slide there |
| Drop and the cuts after it | The lines and the brand (with `url`) above a picture on each hit. Tick 25: a white frame and the picture slams in; 30: a white radial burst and a zoom-blur entrance; 31: a whip in from the right; the other ticks cut, or punch in to `focus` when there are fewer than seven pictures. With every picture `whole` (slides) the lines sit compact at the top and the slides fill the frame under them, 1040 px wide; the sample is "With" over a 96 px wordmark and seven modern slides, one a tick |
| Blue radial flash, text alone | Tick 32: an accent radial burst for two frames takes the picture away; the lines and the brand stay to 9.8 s |
| Text over footage, centred | Text is centred in the band every platform leaves clear (288–840 px down, ≤ 660 px wide); product pictures may run outside it |
| Red, white, black | `colors`: YouMind's `#141414` ground, the reference's `#F7F7F7` white and `#EC0004` red |
| Music | `music.file`: the reference's own track, stream-copied (decodes sample-identical to the source), for internal preview |
| Cut timing | Every change shows on the first 30 fps frame that starts at least 10 ms after its tick (10–43 ms after it); never on raw onsets or the reference's cut times. The step starts on the tick, or 2 ms after the frame before when the tick comes earlier: never ahead of the hit, the frame before shows nothing, and a move is 10–31 ms under way on its frame. Hits are sets or ease-out moves. Blanks keep the same rule against the instant the sound stops |
