# 06 · "Which AI model for which task" (EN)

Vertical 9:16, English (45 s), zh-TW (43 s) and three phonk editions. Template: [`every-job`](../../templates/every-job/README.md) (new, built for this
idea). Config: [config.en.json](config.en.json).

## Benchmark

A short talking-head video, "The best AI tool for every job" (25.8 s; 1.21M plays, 66.6k likes, 67.4k saves), found by a
search for "all AI models in one place" videos (US, last 6 months, by likes). A talking head answers 17 "which
tool for this job?" questions in a row: the task in white, the tool in yellow with its app icon. Breakdown:
[templates/every-job/BREAKDOWN.md](../../templates/every-job/BREAKDOWN.md).

Other candidates looked at: video A (5.8M plays; a film-clip meme with ChatGPT/Gemini/Claude icons, built on movie
footage), video B (2.6M; talking head, one opinion), video C (1.7M; skit), video D (770k; an ad,
1.5k likes). The benchmark list is the one whose shape fits a product with a model menu.

## YouMind feature

One platform, many models: the model menu in the composer (product screenshots, 2026-12-02). Ten recommended models,
each with YouMind's own label and credit cost; "More models" with eleven more; "Auto mode", which "matches your task with
the right model, balancing quality, speed, and credit usage."

Every answer in the video is a row of that menu, and the chip under it is the row's own text. The tasks in each
question come from YouMind's own model pages (youmind.com/models/<slug>, "What … does best" and the FAQ, 2026-12-02), so
no pairing is an opinion of ours. Research notes: `intermediate/research/06-model-scenarios.md`.

## Hook

The first cut opened on "The best AI model for every job. All inside YouMind.": a claim that names nothing, with the
brand in the second line. The model-choice videos that travel name something concrete in the first second (sample:
TikTok US, last 6 months; first 3 s transcribed):

- Video 1 (13M plays): the model picker on screen, "Fable, Opus, Sonnet, and Haiku. What the hell is the difference?"
- Video 2 (28M): "Here's how to pick the right model… Sonnet is the everyday default… for jobs like checking chunks of code"
- The benchmark (1.2M, 67k saves): no intro; "Writing emails. ChatGPT."

So the video opens on the open menu (`hook.open`), and the hook reads out the menu's own confusing names while the list
rolls past them. Every question after that is a task, not an adjective.

## Script

Each task beat has a scene (`beats[].scene`): a card pops up with the question showing the task as it is now
("Before"), drops away while the cursor clicks the model in the menu, then comes back as "After · <model>" with the
result appearing line by line. The scene is the reason the model fits; it mirrors the example on that model's own page.

| # | Question (white) | Spoken answer | Before → After | Where the task comes from |
| --- | --- | --- | --- | --- |
| hook | Astra, Sol, Fable, Opus, Carbon… Okay, which one do I pick? | | the model menu, open from the first frame | |
| 1 | Replying to an upset client? | Go with GPT 6.2 Sol. | Gmail: a client asks where the report is; a "sorry!! data broke" draft → a calm three-line reply | Sol FAQ: everyday professional writing |
| 2 | Making a deck for a big meeting? | That's GPT 6.2 Astra. | notes ("q3 revenue up 18%") → a slide with the stat, a bar chart and thumbnails | compare table: "highest quality in slides" |
| 3 | Proposal due tomorrow? | Claude Sonnet 5.5. | sticky notes ("budget??") → a proposal: Problem, Plan, Budget, Timeline | Sonnet page: "a product brief or proposal" from notes |
| 4 | Ten interviews, one article? | Claude Opus 5.5. | three interview quotes → headline, body and a pull quote | Opus page: long-form writing from interview notes |
| 5 | Motion graphics? A little game? | Claude Fable 5.2. The big one. | a launch-animation brief → an animated frame (sun rising, shapes flying in, playhead) | Fable page: motion graphics code from a product brief |
| 6 | A bug you just can't find? | Gemini 4 Carbon. | a TypeError stack trace and failing tests → a two-line fix and "24 tests passed" | Carbon page: trace bugs, patch, regression tests |
| 7 | Screenshot to a real webpage? | Gemini 4 Hydrogen. | a dashed wireframe ("screenshot.png") → a finished landing page | Hydrogen page: design reference into a responsive webpage |
| 8 | Five articles, one summary? | DeepSeek V 4.1 Flash. The cheapest. | five article titles → three takeaways | DeepSeek page: "turn several sources into a clear brief"; 1x credits, the lowest on the menu |
| 9 | Still can't decide? | Just turn on Auto. | (the menu's Auto toggle) | the menu's Auto note |
| outro | Every model, one menu. Save this for later. | | back to the whole window, then the YouMind logo | |

Kept under 45 s: GPT-6.1 Terra (no model page to take tasks from), Gemini 4 Neon (its script scene looked like the other document scenes) and "More models" are left out. Credits are taken
off the screen (`menu.models[].credits` left out): viewers don't know what "16x credits" means, and the scenes carry
the point. The sample data in the scenes (Dana at Northwind, Q3 +18%, Lumen) is invented and reads as a demo.

Post caption: "Astra, Sol, Fable, Opus, Carbon, Neon: which one for what? Save this for your next task."

## Screens

The YouMind home page and model menu are rebuilt in HTML from the config (no screenshots). The sidebar's boards and
recents are neutral sample names, and the account and credit balance are masked; the menu text is the product's.

## Voice and music

Only the model names are spoken (`speakAsks: false`): each question is text with a whoosh as its scene lands, and a
low, grave female voice says the answer like a verdict, with a breath before it. The hook says the names ("Astra. Sol.
Fable. Opus. Carbon."); the outro is silent text, then the logo. Earlier versions read every question aloud in an
energetic host's voice; it was too much talking.

The voice is `roles/en-us-female-grave-warning` (designed for this: low, husky, slow, like the warning in a dark
trailer; median pitch 152 Hz) at 1.1x. Music: Mixkit "Pop Track 03" (Mixkit Stock Music Free License, no credit
needed). Clicks, whooshes and breaths are the shared synthesised sounds.

## zh-TW version

[config.zh-TW.json](config.zh-TW.json): the v3 format in Chinese: the questions and the models are both spoken, read
by `roles/zh-cn-female-explainer` (standard Mandarin) at 1.15x, 38 s. The spoken lines are shorter than the captions
(the hook says three names; "GPT 六點二 Sol。"; the outro says only "所有模型，一個選單。", the yellow tag carries
"先存起來，下次用得到"). Version numbers are written as Chinese numerals (六點二) so they are read in Mandarin.

Why not a Taiwanese voice: every Taiwanese-accent voice tried (`zh-tw-male-narrator`, `zh-tw-female-narrator`, and
eight new designs) slurred the same words once cloned (網頁, 客戶信, 截圖; a Whisper error rate of 26–42 % on test
lines, against near zero for the Mandarin role on the same lines), and one design leaked its reference sentence into
the lines ("所有模型，一個選單" came out as 15 s of "最後、最後…"). Taiwanese viewers are used to standard Mandarin
(news, tutorials); for a Taiwanese accent, record the lines and give them as `audio`.

Every interface string is YouMind's own zh-TW text: the home screen and sidebar from youweb's `zh-TW.json`, the menu
("自動模式", "推薦模型", "更多模型", the Auto note) from `packages/ui`, and each model's label from the public
`listModels` endpoint with `locale: zh-TW` ("複雜任務", "綜合最優", …). Model names stay in English, as in the product.

## Phonk editions (hype)

All use `style: "hype"` (each answer punches the camera in, flashes and shakes the frame, captions slam in), with
`music.bpm`/`offset` so every answer lands on a beat. Each track is cut by a script that times the video on the
full track's beat grid, starts the track so its drop lands on the first hit after the hook, and splices out whole
bars (so the grid never slips).

- [config.en.phonk-pixabay.json](config.en.phonk-pixabay.json) (44 s, voice 1.18x): "Run Phonk Energy" by
  mickeyscat on Pixabay (https://pixabay.com/music/phonk-run-phonk-energy-no-copyright-637997/; Pixabay Content
  License, no attribution required). 133 BPM; drops on beats 33, 69, 129 and 165 (each a bar's first beat). The cut
  plays the intro under the hook, drop 1 at the first answer, skips the one-bar break (beats 65–69) and the quiet
  middle (97–129).
- [config.en.phonk-sunrise.json](config.en.phonk-sunrise.json) (45 s, voice 1.14x): "sunrise", a track from a sped-up phonk mix
  (4:17–5:50 of the mix), the user's pick. 178 BPM;
  the 5-second break is spliced out. **Not cleared for publishing:** a copyrighted release; internal review only.

The music files are local (`templates/every-job/assets/inputs/music/`, gitignored): download each track and cut it
as above before building these configs.

- [config.en.phonk-generated.json](config.en.phonk-generated.json) (44 s, voice 1.18x): `music.phonk`, an original
  track synthesised for this timeline by `scripts/phonk.mjs` (145 BPM, C# minor; nothing to license). Its muffled
  intro and riser lead into the drop on the first answer; after that it changes every 4 bars (riff, answer riff with
  double-time snares and a gliding 808, a breakdown and second drop, a counter-melody) and puts a light crash on every
  answer. The first generated cut looped one 2-bar riff after the drop and was boring from 0:05. Royalty-free phonk was looked for first: Pixabay blocks scripted downloads (the user downloaded the track),
ccMixter's commercial-use phonk is lo-fi, most "phonk" on the Internet Archive is non-commercial or mislabelled, Mixkit
has trap but no phonk, and YouMind's audio generation on preview had no music model.

## Sunrise variants: say the scenario, or say the model

The user's favourite cut is the v3 sunrise phonk edition (the energetic host reads every question and answer). Two
variants of it, same voice and track, say only half:

- [config.en.phonk-sunrise.speak-scene.json](config.en.phonk-sunrise.speak-scene.json) (`speakAnswers: false`): the
  host reads each question ("Replying to an upset client?"); the model is only shown, landing with its click, flash
  and punch-in on the beat. About 35 s.
- [config.en.phonk-sunrise.speak-model.json](config.en.phonk-sunrise.speak-model.json) (`speakAsks: false`): each
  question is text with its scene and a whoosh; the host says the model ("Go with GPT 6.2 Sol."). About 44 s.

The template can also darken the model-name lines (`sinister`: three semitones down with the speaker's timbre kept,
a little low end and a short echo); it was built for a "low, sinister" read of the names and is not used in these cuts.

## Versions

Every cut is kept for a "draft → great → pro" evolution video: `renders/versions/` (gitignored) and the delivery
folder's `版本演進/VERSIONS.md`, which logs the feedback behind each version.

## Before publishing

- Model names, labels and credit costs change; re-check them against the product before posting and edit
  `menu.models` in the config (the video follows).
