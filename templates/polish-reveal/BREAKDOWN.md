# Polish Reveal — reference breakdown

Reference: `Video by polishmasterco [DgX6EweRjGs].mp4` (a 3D-print polishing Reel), 720×1280, 28.98 fps (1449/50;
every sixth frame a duplicate), 493 frames = 17.012 s of picture, and 16.975 s of AAC audio (44.1 kHz stereo; the
first 5,058 samples are encoder priming, trimmed by the file's own edit list). Music only: whisper hears "Dramatic
Music". The film is a before/after: "Painting won't save you", "Try this", the sanding and polishing, a long still
"Before", then the glossy result on the drop. The template keeps the track and its shape and throws away the footage:
its picture is flat slides, timed by the audio.

## How the audio was measured

- **Onsets**: spectral flux on a 2048-point STFT every 5 ms (full band, under 150 Hz, over 4 kHz), then a 1024-point
  STFT every 1 ms with a 10 ms lag for the drop's hits (onset = the half-rise point).
- **Band energies** every 1–5 ms (20–150, 150–300, 300–900, 900–4000 Hz and over 4 kHz) for the drone's section
  changes, and an RMS envelope in 10 ms windows for the break, the silence and the stop.
- **Grid**: a search over period and phase (0.28–0.33 and 0.58–0.64 s) puts the most onset strength on the drop's ticks,
  but the ridge is flat, so the grid is the least-squares line through the 13 hits it carries (ticks 39–53 with the
  half tick 52.5). Residuals: +7, 0, −2, −7, +1, −2, +1, +1, −1, 0, +4, +1, −3 ms.
- **The drone has no pulse**: its high band's envelope autocorrelates at 0.18 at most, and the drop's grid carried back
  over it finds nothing (mean flux on its ticks 108.6 against a mean of 100 and a 75th percentile of 111.3).

**Result: one tick every 0.30465 s from 0.227 s** (196.95 a minute: eighth notes at 98.5 BPM). The drop lands on
tick 39; the swell before it starts on 38 (1 ms after); the tone breaks off 4 ms after tick 31. The low note's entry
(tick 14.6) and exit (21.2) are off the grid. Tick 55 (16.983 s) falls after the track is cut.

## The timing map

| Event | Tick | Seconds | Audio | What the reference does there |
| --- | --- | --- | --- | --- |
| Lead-in | — | 0–0.026 | Digital silence | The hook shot is already on |
| Tone | — | 0.026–4.684 | A sustained tone (603 → 754 Hz in the first second, then level), tremolo, no pulse | `Painting won't save you` over the part being painted, then cuts at **0.690** (`Try this` over the sanding) and **2.692** (an extreme close-up), a flicker at 1.346–1.449: none of them on anything in the audio |
| Low note in | — | 4.684 | A note at 150–300 Hz enters under the tone | Cut to the polishing tool at **4.693**, the first frame after it |
| Low note out | — | 6.690 | The low note stops; the tone starts to sink (754 → 560 Hz by 9.5 s) | A dip to black: fade out from 6.453 (240 ms early), black at 6.660–6.694, fade up on `Before` 6.729–6.936 |
| Sinking tone | — | 6.690–9.675 | The tone alone | `Before`: the dull part held, a slow handheld push; a quick reframe at 9.282–9.420 (on nothing) |
| Break | 31 (+4 ms) | 9.675 | The tone breaks off: its upper partials stop, 5 dB down in 20 ms, then a tail dying to −55 dB by 11.5 s | Almost dead still from 9.455 to 11.974 (frame difference ≤ 2.7, ≤ 1.5 after 10.42) |
| Swell | 38 | 11.804 | The sound comes back out of silence, +40 dB in 0.3 s | Still until 12.008, then darkening over three frames (12.008–12.077) |
| Drop | 39 | 12.108 | Full bass and a lead note (900–4000 Hz +6 dB at 12.115) | **White flash frame at 12.112**, the glossy part from 12.146 |
| Claps | 40, 41, 42, 43 | 12.413–13.327 | Four claps in a row | Whip 12.629–12.802 into shot 2 (lands 118 ms after 41); whip 13.389–13.561 into shot 3 (lands 269 ms after 43) |
| | 44 | 13.632 | A softer hit, 23 ms late | — |
| | 45 | 13.936 | Clap | **Zoom blur from 13.941** into an extreme close-up (on the clap) |
| | 46.5, 47 | 14.393, 14.546 | Soft, clap | Hard cut to a wide shot at 14.665–14.700 (119 ms late) |
| | 48, 49 | 14.850, 15.155 | Soft, clap | Whip 15.252–15.424 (97 ms late) |
| | 50, 51 | 15.460, 15.764 | Soft, clap | **White flash cut at 15.804** (40 ms after the clap) into an extreme close-up |
| | 52.5, 53 | 16.221, 16.373 | Soft, clap | Whip 16.287–16.460 into the last wide shot |
| Stop | — | 16.954 | The track is cut dead (−11 to −41 dB in 4 ms) | The wide shot runs to the last frame (16.977) |

What the reference gets wrong, and the template does not copy:

- **Cuts on nothing.** 0.690, 2.692, the flicker at 1.346 and the reframe at 9.282 sit on no change in the audio.
- **The dip starts early**: the fade to black begins 240 ms before the low note leaves.
- **Loose drop cuts**: only the landing (12.112), the zoom on 45 and the flash cut on 51 sit on their hits; the whips
  land 100–270 ms after their claps, and the cut for 47 is four frames late.

## How the template maps it

| Reference | Template |
| --- | --- |
| `Painting won't save you` over the painting | `hook`: 1–2 lines at the top of the band from frame 0 (the thumbnail). The sample says 「換個配色／救不了你的簡報」 (a new colour scheme won't save your deck) |
| `Try this` and the process shots on the tone | `deck` (optional): 2–4 dated slides one under the other in a window under the hook, scrolling up at an even speed from the tone's first frame (frame 2) to the low note: the first centred on frame 0, the last at the cut. No cut where the audio has no change. Without a deck the hook pushes in slowly |
| Cut to the polishing tool on the low note | `close`: a cut on frame 141 to a full-frame crop of a slide at `focus`, pushing in 8 % at an even speed; or a word set large |
| Dip to black around the low note's exit | On frame 201 (10 ms after the note stops) the frame is dark, and the tag and the before slide rise out of it (opacity 0 → 1 in 0.3 s, ease-out: 7 % on the first frame). Never ahead of the sound |
| `Before`, slow push | `before`: the tag (default `Before`) a quarter of the way down, where `Try this` will be, and one slide shown whole under it, creeping 0.96 → 1.06 at an even speed |
| Still through the break and the silence | From frame 291 the slide is frozen and drained of colour (grayscale, 82 % brightness): no step at all until tick 38. Frames 291–354 are pixel-identical |
| Darkening before the flash | On the swell (tick 38, frame 355) the frozen slide is drawn back (scale 1 → 0.84) and into the dark (a ground-coloured shade 0 → 0.9) at an even speed, so the change shows on its first frame, until tick 39 |
| White flash on the drop, the glossy part | Tick 39 (frame 364): a one-frame white flash; the lockup — `drop.lines` (default `Try this`) over the wordmark (`drop.logo`, default 96 px), from 360 px down to 612 px — scales in (1.08 → 1) and stays to the end; the first slide slams in (1.16 → 1) under it, 1040 px wide |
| Shot changes on the claps | Seven slides on 39, 41, 43, 45, 47, 49, 51: slam, whip from the right, whip from the left, zoom blur with a white burst, hard cut, whip, white-flash cut. The claps 40 and 42 punch in 6 %. The softer hits (44, 46.5, 48, 50, 52.5) change nothing, as the reference holds between its changes. With six slides 47 punches in, with five 43 too |
| Last whip, wide shot to the end | Tick 53 (frame 492): a two-frame accent burst takes the last slide away and the lockup is left alone — the end card — still from 16.502 s, through the stop (frame 509, the last) |
| Text over footage | Text is centred in the band every platform leaves clear (288–840 px down, ≤ 660 px wide); slides may run outside it, down to 1300 px; the close-up is full frame |
| Red part, white ground, black gloves | `colors`: YouMind's `#141414` ground, `#F7F7F7` ink and `#EC0004` red |
| Music | `music.file`: the reference's own track, stream-copied (decodes sample-identical to the source), for internal preview |
| Cut timing | Every change shows on the first 30 fps frame that starts at least 10 ms after its moment (10–43 ms after it): a tick of the grid, or in the drone, which has no grid, one of its measured changes. Never on raw onsets or the reference's cut times. The step starts on the moment, or 2 ms after the frame before when the moment comes earlier. Hits are sets or ease-out moves; the even-speed moves are the drifts over the drone and the swell |
