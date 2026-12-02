# Characters

A character is one on-camera person you can regenerate: the same face, outfit, place and voice in every clip of every
video. A [voice role](../roles/README.md) is only a narrator; a character adds everything the camera sees, and carries
its own voice.

| Character | Who |
| --- | --- |
| [ja-tech-streamer-luka](ja-tech-streamer-luka/character.json) | 星野 ルカ, 24, a costumed tech streamer in Tokyo who rants at her webcam about AI tools. Japanese. Used by `templates/stream-clip`. Her sheet adds a flat anime `mascot` in three poses. |

Every character is fictional. Never prompt with a real person's name or photo.

## What a character folder holds

| File | What it is |
| --- | --- |
| `character.json` | The spec below. The only place her description is written. |
| `sheet/turnaround.png` | Five views on grey: front, ¾ left, profile, ¾ right, back. Made first, from text alone. |
| `sheet/expressions.png` | Six expressions, made with the turnaround attached. |
| `sheet/portrait.png` | Selfie in her location: the key image, and the first frame of every video clip. |
| `voice/reference.wav` | The 5–15 s clip every spoken line clones. The saved file is the source of truth. |

## The rules that keep her the same person

1. **One description, pasted whole.** `identity`, the chosen `look` and `never` are assembled into a "character lock"
   by `scripts/character.mjs` and pasted unchanged into every image and video prompt. Don't paraphrase it by hand.
2. **Sheet before video.** Approve `turnaround`, then `expressions`, then `portrait`. Every later prompt attaches the
   approved images; nothing is generated from text alone after the turnaround.
3. **Identity never changes.** Face, hair, the mole, build. A new outfit or place is a new entry in `looks`, not an
   edit to `identity`.
4. **One look per video.** All shots of a video use the same `look`.
5. **One voice.** Every line clones `voice/reference.wav`. Write `voice.persona` first, then `voice.instruct`, then
   make the reference clip.
6. **One take per shot.** Each person clip is a single continuous take with one line, no text on screen and no music.
7. **Reject, don't fix.** If a result breaks the lock (hair length, missing mole, different jacket), regenerate it.

## Commands

```sh
N=ja-insurance-adviser-misaki C=templates/switch-ad/examples/ja-insurance-adviser.json

pnpm character sheet $N                                  # print the sheet prompts in order
pnpm character sheet $N --only turnaround --call         # send one through the YouMind CLI
pnpm character lines $N --template switch-ad --config $C --write   # TTS jobs for every shot, in her voice
pnpm character shots $N --template switch-ad --config $C           # one Seedance prompt per empty person slot
pnpm character shots $N --template switch-ad --config $C --only 01-hook --call
```

`--call` needs a valid `YOUMIND_API_KEY`. Replies are saved under `intermediate/characters/<name>/` (gitignored).
Once an image is approved, save it under `sheet/`, and record its YouMind file ID in
`intermediate/characters/<name>/youmind.json` so later prompts can attach it:

```json
{ "boardId": "<board id>", "files": { "turnaround": "<file id>", "expressions": "<file id>", "portrait": "<file id>" } }
```

## Make a new character

1. Copy a `character.json` and rewrite `persona` first, then `identity`, one `look`, `camera`, `performance`, `never`.
   Give her one or two marks a model can hold on to (a mole, a parting, a specific earring).
2. Voice: write `voice.persona` and `voice.instruct`, design three candidates from one instruction, keep the one
   Whisper reads back word for word and whose pace fits, and save it as `voice/reference.wav`
   (see [roles](../roles/README.md#make-a-new-role)).
3. Generate the sheet in order with `pnpm character sheet <name> --call`, approving each image before the next.
4. Localise, don't translate: a character for another market gets that market's job, place and numbers.
