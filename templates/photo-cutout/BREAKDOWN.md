# Photo Cutout — style breakdown

There is no single reference video. The format is the internet "紙片人" (paper-person) collage animation: photographs
cut along their outline and moved like paper puppets over a flat ground. This template applies it to a product rant
with a generated presenter; the worked example is `idea/15-claude-cutout` (47 s, 22 scenes).

## What makes it read as paper

| Element | How it is done here |
| --- | --- |
| A photograph, not a drawing | The puppet is cut from real frames of the presenter's takes, so face, outfit and light are the same in every pose |
| Cut along the outline | macOS Vision subject lifting, frame by frame (`scripts/lift.swift`) |
| A white paper edge | The matte grown by 9 px, rounded, filled off-white and put under the person, inside each cut-out |
| A hard shadow plus a soft one | CSS `drop-shadow` on the puppet: 14 px straight down at 13 %, then a blurred one |
| Choppy motion | The puppet clip holds each cut-out for 1/8 s; every move of puppet, card and prop uses `steps()` easing at the same rate |
| Smooth product footage | The screen recording plays at the full 30 fps inside a white paper card with its own shadow |
| A desk, not a set | One flat paper colour with a dot grid; nothing else in the background |

## The frame (1080×1920)

| Zone | Box (x, y, w, h) | What it holds |
| --- | --- | --- |
| Screen card | 60, 120, 988, 881, tilted −1.5° | The product recording (1.125:1), 14 px white border |
| Puppet, with a screen | −30, 800, 664, 1180 | Bust at the bottom left, head just under the card, bottom edge off-frame |
| Puppet, alone | −22, 600, 788, 1400 | Larger, for beats without product footage; name cards sit above her |
| Puppet, ending | −26, 210, 1058, 1880 | Fills the frame for the last look |
| Captions | 40, 1650, 1000 wide | One strip of white paper, black type, a yellow marker stroke under the key word |
| Label | top right | Optional (`label`); off in the worked example at the owner's request, so use the platform's AI-content setting when posting |

The cut-outs keep the straight left and bottom edges of the source frame, so the puppet is always placed with those
two edges off-frame.

## Moves

| Move | Used for |
| --- | --- |
| `pop` / `left` / `right` / `drop` | Puppet or card entering from an edge in three steps |
| `hop` | The default accent at the start of a scene: a jump cut inside one take reads as a pose flip |
| `lean` | Tilting toward the screen card while a red mark is drawn on it |
| `shake` | The petty outrage beats ("my screen flashed", "who wants eleven") |
| `lunge` + `shove` | She hits the screen card and it flies off: "fine, I'm switching" |
| `mark` | A red ellipse drawn on the footage around the thing she is complaining about |
| `flash` | The footage blinks white twice |
| `pile` | Eleven small paper chips ("旁白 01–11") drop onto her one by one |
| `card` | Plain text name cards for other products: dropped in, then flicked or dropped out. No logos |
| pose flip | The ending: the moving cut-out is replaced by one still of the same frame with one eyebrow raised |

## Scene by scene (the worked example)

| Scenes | Time | Picture | Line |
| --- | --- | --- | --- |
| s01–s05 | 0.0–8.3 | Card drops in, puppet pops up; link pasted → article → the frame taken from the video circled in red → the warning line circled, footage flashes twice | Complaint A |
| s06–s09 | 8.3–15.0 | New card from the right; the outline question circled; style picker; the style wall | Complaint B |
| s10–s12 | 15.0–20.4 | New card from the left; eleven chips bury her | Complaint C |
| s13 | 20.4–21.5 | She lunges, the card is shoved off-frame | "I'm switching" |
| s14–s17 | 21.5–32.2 | Puppet alone, larger; name cards ChatGPT, Claude (flicked out), Higgsfield (flicked), Manus with two yellow notes (dropped) | The other tools |
| s18–s19 | 32.2–37.4 | Shake; the YouMind card slides back in with the finished narrated video | The turn |
| s20–s22 | 37.4–44.4 | Puppet fills the frame: mutters, reads, turns to the lens; pose flip to the raised eyebrow, held 2 s | The look |
| end | 44.4–46.8 | Paper card with the YouMind mark and URL drops in | — |

## Timing

Scenes are cut at phrase boundaries measured on the takes (`silencedetect`), with the pauses between them dropped.
`scripts/timing.mjs` then joins the scenes' voice into one track and runs the forced aligner with one transcript line
per caption; a caption comes up on its first spoken character. For a still pose with a mouth-open twin
(`pose` + `poseOpen`), the same per-character times flip the mouth. A moving cut-out needs no flap: it is the
presenter's real mouth, sampled eight times a second.

## What the format cannot do

- The matte is only as good as subject lifting: thin hair strands and the gap between an arm and the body can drop
  out or leave a hole. Check stills.
- At 8 fps a fast hand gesture skips; that is the look, but lip sync is correspondingly coarse.
- Dubbing another language onto the same picture leaves the mouth and the captions in the original language.
