# Voice roles

A role is one narrator you can reuse across videos: the voice-design instruction that created it, and the reference
clip that every line clones. Cloning one clip keeps the same speaker in every line and every video; describing the
voice with `instruct` alone lets it drift from line to line.

| Role | Voice |
| --- | --- |
| [en-us-male-narrator](en-us-male-narrator/role.json) | Clear, friendly young American male; about 207 words/min. Used by `idea/01`–`03`. |
| [en-us-female-explainer](en-us-female-explainer/role.json) | Calm, thoughtful American woman sharing a product insight; about 184 words/min. Used by `idea/05` (EN). |
| [en-us-female-energetic-host](en-us-female-energetic-host/role.json) | Bright, punchy young American woman for fast roundups and lists. |
| [en-us-female-grave-warning](en-us-female-grave-warning/role.json) | Low, slow, grave woman, like the warning in a dark trailer; says a model's name like a verdict (median pitch 152 Hz, about 2 words/s). Used by `idea/06` v4. |
| [en-us-male-founder](en-us-male-founder/role.json) | Casual founder talking straight to camera; honest, a little self-deprecating. |
| [en-gb-male-documentary](en-gb-male-documentary/role.json) | Unhurried British documentary narrator in his fifties; warm, with gravity. |
| [ja-female-explainer](ja-female-explainer/role.json) | The calm explainer persona in standard Tokyo Japanese; about 5.3 characters/s. Used by `idea/05` (JA). |
| [ja-female-energetic-host](ja-female-energetic-host/role.json) | 明るくテンポのいい20代の女性、SNSのツール紹介向け。 |
| [ja-male-calm-narrator](ja-male-calm-narrator/role.json) | 落ち着いた30代後半の男性、ドキュメンタリー／解説向け。 |
| [zh-tw-female-narrator](zh-tw-female-narrator/role.json) | 台灣口音的年輕女生，像跟朋友分享產品觀察。 |
| [zh-tw-male-narrator](zh-tw-male-narrator/role.json) | 台灣口音的年輕男生，節奏快的教學短影音。 |
| [zh-cn-female-explainer](zh-cn-female-explainer/role.json) | 标准普通话的女性，小红书式的冷静 AI 产品讲解。Used by `idea/05` (简体中文). |

How the batch was picked: three candidates per role from one voice prompt, Whisper read each back (all chosen clips
match their text apart from homophones and number formatting), then the one whose pace fit the persona. Scores are
in `intermediate/voice-ref/roles-batch.eval.json` (gitignored).

Each `role.json` also records the persona the voice was designed for: write that first, then the voice prompt.

Each role folder holds `role.json` (the instruction, seed, reference transcript, and a ready `voice` block) and
`reference.wav` (the clip to clone).

## Use a role in a template (swap-list, feature-drop, prompt-anthem)

```sh
R=en-us-male-narrator T=feature-drop
mkdir -p templates/$T/assets/inputs/voice
cp roles/$R/reference.wav templates/$T/assets/inputs/voice/$R.wav
```

Then paste the role's `voice` block into the config. `voice.refAudio` must sit inside the template folder, which is
why the clip is copied there (`assets/inputs/` is gitignored).

For a single line (prompt-recipe), clone it directly:

```sh
pnpm tts --text "Your line." --ref-audio roles/$R/reference.wav --ref-text "$(jq -r .reference.text roles/$R/role.json)" \
  --language english --output templates/prompt-recipe/assets/inputs/voice.wav
```

## Make a new role

1. Design a few candidates from one instruction (one model load; job *n* uses seed + *n*):
   ```sh
   pnpm tts --jobs jobs.json --instruct "<one sentence describing the voice>" --language english --seed 21
   ```
   with `jobs.json` holding the same 5–15 s sentence three times, each with its own `output`.
2. Keep the one Whisper reads back word for word and whose pace suits the format
   (`whisper-cli -m ~/.cache/whisper-cpp-models/ggml-large-v3-turbo.bin -l en -f <clip resampled to 16 kHz>`).
3. Save it as `roles/<name>/reference.wav` with a `role.json` like the one above. The seed is recorded so the
   clip can be regenerated, but the saved `.wav` is the source of truth.

After a build, `node idea/tools/check-voice.mjs --template <T> --config <config>` checks every cloned line.
