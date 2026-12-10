# Beat Drop — reference breakdown

Reference: `Video by bboysunnii [Df6K7xRObwP].mp4` (Instagram Reel), 9.4 s (video stream 9.3 s), 720×1280, 30 fps. A
"fail → drop → glow-up" meme: one handheld take of a snowboarder in pink falling and getting back up, laid under a rap
line that runs into a beat drop. There is no text and no edit inside the take; the music does the cutting.

## The audio, measured

- **0–3.44 s:** a voice ("Like money, fancy shit, find me stuff, I know you rich") over a thin bed. The sound stops at
  about 3.85 s.
- **4.086 s:** the drop. After it, a kick on every second tick (4.086, 4.551, 5.016 … 9.201: twelve kicks) with hats on
  the ticks between.
- **The grid:** period 0.2325 s (258 ticks a minute, 129 BPM in eighth notes), phase 4.086 s. The voice sits on the same
  grid, counted back from the drop: three slow words on ticks −17, −15, −13, six quick syllables on −10 … −5, the last
  two words on −3 and −2, silence from −1.

## Timing

| Tick | Time (s) | Audio | Reference picture | Template |
| --- | --- | --- | --- | --- |
| −17, −15, −13 | 0.134, 0.599, 1.064 | Three slow words | Far down the slope the rider wobbles along, crouched low, nearly putting a hand down; the camera follows | Dark ground. A hook line per word, out of a blur; with fewer than three lines the next word gets the accent square |
| −10 … −5 | 1.761 … 2.924 | Six quick syllables | The fall: she goes over backwards (from 1.3 s), the board flips up over her (1.5–2.1 s), and the camera closes in on her lying on her back, legs and board in the air, then rolling over (2.1–3.0 s) | A grey "pain" tag lands per syllable, at small angles, piling up under the hook |
| −3, −2 | 3.389, 3.621 | The last two words | Back on the board, she rides off; the camera swings up to a lift tower and the town below | The pile lurches one way, then the other |
| −1 | 3.854 | Silence | A second rider in pink comes in from the left and both ride; the take keeps moving (one frame pops brighter at 4.03 s) | Everything collapses to one accent square, then nothing moves: a still frame until the cut |
| 0 | 4.086 | The drop, first kick | No cut: the take runs straight through it | Hard cut to the accent ground under a white flash; the wordmark settles out of a blur |
| +1 | 4.319 | Hat | A zoom blur into white, building from 4.20 s, whitest at 4.33–4.40 s, clear by 4.60 s | The drop line rises in |
| +2 … +16 | 4.551 … 7.806 | Kicks 1–8 | The two riders carving side by side, slowed down and steady; no further cuts | Product shots share the eight kicks (earlier ones hold longer), each taking the frame with a flat transition; its caption lands on the hat after its kick; a shot holding more kicks punches its card on each |
| +18, +20, +22 | 8.271, 8.736, 9.201 | The last three kicks | The same shot to the end | Sign-off: wordmark (iris), tagline and URL, the accent square |

## What carries it

- **Contrast is the joke.** Four seconds of mess, then calm. The beat is the hinge, and everything before it is cut to
  the voice: the words speed up as the fall gets worse.
- **The pause sells the drop.** One tick of silence where nothing new happens, so the hit lands on a held breath.
- **One effect.** A single blur into white marks the change. Nothing else is decorated.
- **The flash comes a hat late in the reference.** The take runs through the drop and the white peaks on the next hat.
  Live footage has momentum to carry that; flat graphics do not, so the template puts the cut and the flash on the drop
  itself and gives the following hat to the drop line.

## How the template maps it

| Reference | Template |
| --- | --- |
| The fall | `before.hook` (1–3 lines on the slow words) and `before.pains` (3–6 grey tags on the quick syllables) on the dark ground |
| The words stopping | The pile collapses to one accent square; the frames stay identical until the cut |
| Blur into white | Hard cut to `colors.accent` under a white flash that fades in 0.22 s; the wordmark (`logo.wordmark`, or `brand` set in type) settles from 2.6× and 30 px of blur; `drop.line` on the next hat |
| Two riders carving | `shots`: 3–8 product shots on alternating light and dark grounds, entering on the kicks with `push`, `iris`, `rise`, `split`, `punch`, `wipe` or `drop` |
| The reel just ends | The last three kicks sign off: wordmark, `sign.tagline` and `sign.url`, the accent square from the pause |
| Music | `music.file`. The sample plays the reference's own audio from `assets/sample/`, stream-copied so its timing is unchanged, for internal preview only |
| Cut timing | The measured grid is written into `scripts/build.mjs` (`track`); `music.drop` and `music.period` move it for another track of the same shape. Every change shows on the first 30 fps frame at least 10 ms after its tick (10–43 ms), its move starting on the tick itself, so the frame already shows it and nothing comes before the sound |
