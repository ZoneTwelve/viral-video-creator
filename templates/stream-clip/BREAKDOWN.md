# Stream Clip — reference breakdown

Reference: a clip posted on X (a fan-cut "kirinuki"
of a live stream), 5:05, 1920×1080, 29.97 fps, Japanese. A costumed streamer talks to her webcam without a pause while
the editor illustrates every sentence in a panel beside her. 61 hard cuts in 291 s (one every 4.8 s) and a new caption
about every 1.5 s; no music, no transitions, no intro.

Only the format is taken. The streamer is a real person and the clip is political commentary about a real crime and
real ministers; the template uses a fictional character (`characters/`) and its own script.

## The frame (1920×1080)

| Zone | Box (x, y, w, h) | What it holds |
| --- | --- | --- |
| Visual panel | 0, 0, 1060, 860 | One still or clip per sentence; a small white chip top-left says what it is ("イメージ画像", "出典:…") |
| Camera | 1064, 0, 856, 860 | The streamer, chest-up, centred, blue backdrop and a gaming chair; never cut, only reframed |
| Date badge | 1540, 0, 380, 76 | Red block, white text "26.12.02配信"; on screen the whole time, over the camera |
| Caption band | 0, 860, 1920, 220 | Dark navy with a worn texture; one centred line, heavy rounded gothic, white with a black outline |
| Divider | 1060, 0, 4, 860 | Dark gap between panel and camera |

Three variants replace it for a few seconds at a time:

| Variant | Layout | Used for |
| --- | --- | --- |
| `clip` | Footage 0–1350 wide at full height, camera cropped to a 570-wide column, no band. The clip's own sound plays, the streamer listens. Subtitles of the clip sit on the footage in red with a white outline. | Playing the quote being criticised |
| `page` | A white document fills the frame above the band; a yellow marker sweeps across the line being read. The camera shrinks to a 300 px cut-out at the bottom right, over the band. | Reading a post or article aloud |
| `end` | Black; a neon pill "FOLLOW ME / channel name", blue and pink lights chasing round its edge, 14 s. | The only call to action |

## Captions

- One phrase per cue, 4–14 characters, cut at the breath, not the sentence.
- White by default. **Yellow** marks the word that carries the point (often the whole line on a punchline).
  **Red** marks an accusation or a quoted claim. Quotes read aloud are wrapped in 『』.
- A long quote takes two lines and stays for the whole sentence; everything else is one line.

## Panel content, by kind

| Kind | Looks like | Says |
| --- | --- | --- |
| `quote` | Navy card: chip with the speaker, a rounded headshot, the quote in two lines (white, then cream) | "Someone said this" |
| `image` | Flat-colour illustration, chip "イメージ画像" | Mood for a list ("this, this and this") |
| `slam` | The same illustration darkened; a small white line, then a huge cream line landing on the word | The punchline, repeated in type |
| `mascot` | A flat anime drawing of the streamer herself (shrugging, angry, hands on hips) on grey or cream, with a quoted phrase | Her own reaction, drawn |
| `person` | A photo with a lower-third: role chip + name | Introducing who is being discussed |
| `post` | A screenshot of a social post or news item, chip "出典:…" | The receipt |
| `stat` | Rows of icons or a table with a navy label counting up ("留学 約48万人") | A number |

## Scene by scene, 0:00–0:47 (the stretch the template rebuilds)

| # | Time | Layout | Panel | Caption cues | Job |
| --- | --- | --- | --- | --- | --- |
| 1 | 0.0–1.6 | split | `quote`: a TV commentator's headshot and his remark | 1 (white + yellow) | Cold open on the line she is about to attack |
| 2 | 1.6–6.1 | split | `image`: flames | 5, one verb each, ~0.9 s apart | A list escalating word by word |
| 3 | 6.1–7.7 | split | `slam`: flames darkened, big cream type | 1, all yellow | First punchline, 6 s in |
| 4 | 7.7–15.9 | split | `mascot` shrugging on grey, a quoted phrase | 4; a two-line 『quote』 with the key phrase in red | Borrowed agreement: a commenter says it too |
| 5 | 15.9–18.2 | split | `mascot` angry on cream | 2 | Her verdict on the quote |
| 6 | 18.2–23.6 | split | `mascot` on grey; small line first, the big line slams in at 20.8 s | 4; yellow → full red | Second punchline, the angriest |
| 7 | 23.6–26.1 | split | `person`: a minister, role chip + name | 2 | Turn: "and it's not only TV" |
| 8 | 26.1–33.3 | split | `post`: the news post about his statement | 4; name in yellow, verb in red | What he said, paraphrased |
| 9 | 33.3–39.4 | `clip` | His press-conference footage with red subtitles | none (clip audio) | The receipt, played raw; she stares |
| 10 | 39.4–41.6 | split | The same footage shrunk into the panel | 1; "この7秒" in yellow | Sizing the receipt: "seven seconds" |
| 11 | 41.6–47.6 | `page` | An SNS reply; marker sweeps the last line | 3; red 『quote』 | The crowd's answer, read aloud |

From 0:47 to 4:51 the same eleven moves repeat about five times with new people, posts and numbers, each round ending on
a `slam`. 4:51–5:05 is the `end` pill.

## What carries it

- **No gaps.** Breaths are cut out; a line starts on the frame the last one ends.
- **One sentence, one picture.** The panel changes when the subject changes, never on a timer.
- **The face never leaves.** Even over a full-screen page she stays in the corner, so it still reads as a live reaction.
- **Colour is the editor's voice.** Yellow and red tell a muted viewer where the stress falls.
- **Receipts.** Every claim gets a screenshot, a name plate or footage with a source chip.
- **A drawn double.** The mascot lets the editor show her mood without leaving the 2-D panel.

## How the template maps it

The remake is 9:16 (1080×1920), so the zones are stacked instead of side by side: panel 1080×860 on top, the caption
band (200 px) in the middle, the camera 1080×860 below, the date badge at the top right.

| Reference | Template |
| --- | --- |
| Webcam of the streamer | One Seedance clip per `take` of a fictional character from `characters/`, generated from her approved sheet and portrait; a take runs under several scenes without a cut |
| Costume marks (pink hair, horns, nose strip) | The character's own marks (teal bob with a white streak, star sticker, orange cat-ear headphones); none of this streamer's |
| Editor's panel images | `panel.kind`: `quote`, `art` (with an optional slam), `mascot`, `plate`, `menu`, `page`. The reference's social-post screenshots and number tables have no panel yet |
| The drawn double | A `mascot` item on the character sheet: three flat anime poses, cut into `assets/inputs/mascot/<pose>.png` |
| `clip` variant | `layout: "clip"`: the panel grows to 1080×1290, the camera is cropped to 1080×630, no band; the take is silent there |
| `page` variant | `layout: "page"`: the document fills 1080×1700, the band moves to the bottom, the camera is a 340×360 box over its right end (a box, not a cut-out) |
| Caption colours | `{yellow}` and `[red]` inside a caption string |
| Date badge | `badge` |
| FOLLOW ME pill | `end`, cut from 14 s to 2.8 s |
| 5:05 | About 32 s: scenes 1–11 at the reference pace (scene 5 dropped), then `end` |
