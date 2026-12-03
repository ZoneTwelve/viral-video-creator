# Characters — hard rules for making and using an on-camera person

These rules are not defaults. Every video with a generated person follows them, in this order. They were fixed from
idea 08 (`stream-clip`, cut v5) and what was rejected on the way to it.

**The one rule above the others: lock the character first, create second.** No script is timed, no panel is built and
no camera take is generated until the character passes `pnpm character check <name>`. `pnpm character shots --call`
refuses a character that does not.

## Who does what

| The user | You |
| --- | --- |
| Gives the character one of three ways (below) | Everything in gates 1–6, without asking between them |
| Gives the script (or the topic) and any pictures or screens to show | Design, sheet, voice, test take, takes, timing, render, versions |
| Signs the character off once (gate 6) | Check every result yourself before the user sees it |
| Looks at the finished video, or at single takes | Report what was made, what deviates, what it cost |

Between the first message and the sign-off the user only waits. Ask a question only when an answer is missing that you
cannot choose for them: consent for a portrait (mode 3), or which of two people in a picture is meant.

## Three ways to give a character

Record the way in `character.json` as `source.mode`.

| Mode | The user gives | You do | `source` must hold |
| --- | --- | --- | --- |
| `description` | A role in words: who she is, what she does, how she talks | Write `persona` from it, then design everything else | `note`: the user's words |
| `reference` | A picture or video of a style they like | Read it, then name what you take: genre, setting, framing, energy, colour. Design a **new** person in that genre. Take no face, no hairstyle-and-colour pair, no signature costume piece, no name | `note`: what was taken. `differs`: what makes her a different person. List the reference's marks in `never` |
| `portrait` | A portrait to use as the person | Use that face. Upload it with `pnpm character attach <name> source <image>` and make every sheet item list `"source"` in `uses` | `consent`: who is in the picture and how they agreed |

**Mode `portrait` has a gate of its own.** Use a portrait only when it shows:
- the user themself, or
- someone the user says has agreed to be generated in video, or
- a person who does not exist (an earlier generated character).

Ask once who it is and write the answer into `source.consent`. Refuse, and offer mode `reference` instead, when it is:
- a public figure, a creator or anyone recognisable who has not agreed;
- a minor;
- a picture whose subject the user cannot name.

A real person's portrait stays out of git: keep it under `intermediate/characters/<name>/`. Never clone a real person's
voice from a recording unless that same person agreed to that too; design the voice from text instead.

In modes `description` and `reference` the character is fictional: never prompt with a real person's name or photo.

## The six gates

Finish each gate before the next. Each has a check you run yourself; fail means regenerate, not repair.

### 1. Role
Write `persona` in the character's own language: age, place, what she does, who she talks to, how she talks, and what
she never talks about. Everything after this is derived from it.

- One market, one language (`market`, `language`). A character for another market is a new character with that market's
  job, place and numbers, not a translation.

### 2. Style design
Fill `identity`, one `look`, `camera`, `performance` and `never`.

- **Identity** is the face and body: age, face, eyes, brows, nose, lips, skin, hair, build. It never changes.
- **Marks:** one to three things a model can hold on to (a streak, a sticker, a mole, one accessory). Luka has three:
  the white streak, the star sticker, the cat-ear headphones.
- **Look:** wardrobe, accessories, makeup, location, light. One look per video.
- **Camera:** the device, where it sits, the aspect and the framing. For `stream-clip`: 4:3 landscape, head and
  shoulders (see "Low-key is not the same as still" in gate 3 for where the device goes).
- **Never:** no on-screen text, no change to the marks, no second person, no cuts inside a clip, no beauty filter, no
  presenter stillness. In mode `reference`, also the reference's own marks.
- Skin is real: pores, a little shine, no retouching.

### 3. Tone
Tone is written twice and the two must agree: `performance` (what the face and body do) and `voice.instruct` (what the
voice does). If one says calm and the other says shouting, the face follows the voice.

**Default tone: low-key.** A relaxed face, small natural mouth movements, a slight deadpan, the occasional half-smile
or one raised eyebrow. Never shouting, never a wide-open mouth, no theatrical expressions, no mugging for
the camera. The first Luka takes were directed as an indignant rant and were rejected as 「太用力的人臉」; that is why
this is the default.

**Low-key is not the same as still.** A generated person who sits centred, looks into the lens the whole time and keeps
her hands out of frame reads as AI at once; Tessa's first test take did exactly that and was rejected (「動作還是太 AI」).
Six real US creator videos from the research were measured against it. Every one that talks to the camera has hands in
frame within the first seconds, eyes that leave the lens, a body that leans in and out, an off-centre close framing
from a phone below eye level, a room that was not arranged, and a cut every one to four seconds. So:

- **Hands** come into frame on their own: counting on fingers, pushing glasses up, tucking hair, a loose point. Never
  write "hands stay below the frame".
- **Eyes** leave the lens often: down to think, to the side at a screen, then back.
- **Body** shifts: leans in on a question, sits back on an aside. Her size in the frame changes.
- **Camera** is her own device where she would really put it: slightly below eye level, close, off-centre. It may be
  steady, but write the person as moving inside it. Never "centred" and "locked off" together.
- **Room and light** as they come: mixed light, a door frame, a cluttered shelf edge. No styled set.
- **Rhythm** is uneven: a breath, one small hesitation. No nodding on every phrase.
- **First frame:** the portrait is caught just before she speaks, off the lens, one hand already in frame. A posed,
  centred portrait produces a posed, centred take.
- **Edit:** cut the pauses (`scene.cut`) and let the template punch in on alternate scenes (`punch`).

- A take's `direction` may colour a line ("a dry aside with a faint smirk"). It may not raise the energy above
  `performance`.
- Words that push a model to overact are banned as instructions in `performance`, `voice.instruct` and `direction`:
  rant, shout, indignant, furious, eyes wide, snaps, sharp nod, exaggerated, energetic, hyped. Saying what she never
  does ("never shouting") is fine.
- The user can ask for another tone. Write it into both fields, then redo gate 5.

### 4. Character sheet
Generate in this order with `pnpm character sheet <name> --only <id> --call`. Each item attaches the ones before it;
nothing after the turnaround is made from text alone.

| # | Item | Aspect | Made from | Must show |
| --- | --- | --- | --- | --- |
| 1 | `turnaround` | 16:9 | text (or `source` in mode `portrait`) | Five views at one scale on plain light grey: front, ¾, profile, ¾, back. Same person, hair and outfit in all |
| 2 | `expressions` | 16:9 | turnaround | Six head-and-shoulders close-ups: the expressions her scripts need, including neutral and mid-sentence |
| 3 | `portrait` | the camera's aspect | turnaround + expressions | Her in her location, framed and lit exactly as `camera` says, mouth closed. It is the first frame of every take |
| 4 | `mascot` (when a template draws her) | 16:9 | turnaround | Flat anime, three poses, each centred in its own third, plain light grey, no shadows |

Check each image against `identity`, the marks and `never` before going on:
- every mark present and on the correct side;
- hair colour and length as written;
- outfit complete; no text, no logo, no extra person.

Report deviations you accept (Luka's turnaround has no right-facing view; her camera is frontal, so it stands). Save
approved images under `characters/<name>/sheet/`; their YouMind file IDs are kept in
`intermediate/characters/<name>/youmind.json`.

For a mascot, cut the poses out with `colorkey` on the measured background colour and save them as transparent PNGs in
the template's `assets/inputs/[<inputs>/]mascot/<pose>.png`.

### 5. Voice and the test take
**Role before sound.** Write `voice.persona`, then `voice.instruct`, before anything is synthesised.

1. **Reference clip.** Design three candidates from `voice.instruct` in one batch (`pnpm tts --jobs … --instruct …
   --seed N`), each speaking the same 8–12 s sentence in her manner. Keep the one Whisper reads back word for word
   whose pace fits; save it as `voice/reference.wav` and record text, seconds and pace. It is the record of how she
   sounds and the fallback voice for templates without a talking clip.
2. **Test take.** Generate one take with `pnpm character shots <name> --template <T> --only <take> --model "<model>"
   --test --call`: the take with the hardest line. Check:
   - the face is hers in every second (pull one frame per second);
   - every mark stays; nothing that is not hers enters the frame (paper, microphone, a second person);
   - Whisper reads the line back as written;
   - the acting matches gate 3: low-key, and moving like a person (hands seen, eyes off the lens at least twice,
     a lean in or back). Pull frames at 2 per second and look.
   If the acting is too strong, rewrite `performance` and `voice.instruct`, not just the take's direction.

### 6. Sign-off
Show the user, in one message: the sheet images, the reference clip, the test take, each deviation you accepted, and
the estimated credits for the whole video. When they agree, write `approved: { "date", "by", "note" }` into
`character.json` and run `pnpm character check <name>`. It must print `locked`.

After sign-off, `identity`, the marks, `performance` and `voice.instruct` change only when the user asks, and a change
reopens gates 5 and 6.

## Creation, after the lock

### Voice lines
- One `say` per take, written as it is spoken: numbers as words (二十一個), product names the way she would say them,
  contractions and sentence-final particles in.
- 4–15 s per take (Seedance 2.0). Budget Japanese at about 5.5 characters per second in the low-key tone, plus 0.5 s.
- One continuous take per run of scenes. A take that ends on a scene where she only listens gets a silent tail in its
  direction ("stops talking and watches a second monitor").
- Captions carry the same words in written form; the script file lists both.

### Takes
- **Model:** `Seedance 2.0, medium quality` unless the user picks another (about 300 credits per second on 2026-12-02;
  2.0 high is twice that, 2.5 high at 1080p three times).
- **Through the YouMind CLI only**, with `pnpm character shots … --model … --call`. The prompt it builds contains the
  character lock, `camera`, `performance`, `voice.instruct`, the line and the take's direction, and attaches the whole
  sheet. Do not hand-write a take prompt.
- YouMind will not spend credits without a confirmation. The prompt carries it only because the user agreed to the
  estimate at sign-off; a new or larger spend is a new question.
- Keep every original download under `intermediate/characters/<name>/takes/`.
- **Reject, don't fix:** a take with a wrong face, a missing mark, a changed outfit, an object in frame or a wrong
  word is generated again.

### Audio
- **The sound of a talking take is its own speech.** Seedance generates voice and lips together; never lay a TTS line
  over a talking face.
- Level every take to −16 LUFS, true peak −1.5 dB, with a 90 Hz high-pass (`highpass=f=90,loudnorm=I=-16:TP=-1.5:LRA=11`),
  video stream copied.
- No music and no sound effects under a talking head unless the template's reference had them (`stream-clip` has none).
- After the render, transcribe the whole mix with Whisper: every line present, in order. Measure loudness (v5: −15.7 LUFS).

### Timing
- Get phrase boundaries from the take itself: ffmpeg `silencedetect` (−38 dB, 0.25 s) for where phrases start and end,
  Whisper for which words they are.
- Set each scene's `seconds` and every caption's `at` from those times. Estimated timings are for drafts only.
- Cut the pauses between sentences with `scene.cut`, as the reference does. Never speed a talking take up.

### Content
- Only what the product shows or the research holds; never an invented number, quote or comment. Anything illustrative
  is labelled （イメージ） on screen.
- For YouMind's model menu: model names only. No labels, no credit costs, nothing about pricing.
- The presenter is synthetic: say so wherever the platform asks for an AI label.

### Versions
Every render is kept: `idea/<idea>/版本演進/vN-<stage>-<what changed>.mp4` with a row in `VERSIONS.md` giving the
feedback that caused it, what changed and the date. Look at stills of every scene before showing a cut.

## What the user is shown at the end
- The final cut, or single takes if they ask for those first.
- What deviates from the script or the sheet, with the reason.
- The credits spent as estimated; the balance is theirs to read in YouMind.
