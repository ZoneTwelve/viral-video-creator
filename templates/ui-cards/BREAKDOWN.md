# UI Cards — reference breakdown

Reference: `Video by liamjohnston.ai [DgDRriVnFm8].mp4` (Instagram Reel), 65.88 s, 720×1280, 29.97 fps, English
voice-over with a quiet music bed and UI sound effects. A man talks to camera in the lower part of the frame. The
upper part carries dark, glassy product-UI cards that act out each sentence. A small uppercase pixel-mono caption
sits between the cards and the camera. The template keeps the cards, captions and terminal lines, and removes the person.

Work files (transcript JSON/SRT, stills, OCR, spectrograms) are in
`/private/tmp/claude-501/-Users-wilson-code-viral-video-creator/dabee2c7-e320-4a0a-85f6-4aca7c1ba0eb/scratchpad/ref/`
(`whisper.json`, `whisper.srt`, `k/t_<sec>.png` full-res stills, `f/ov_*.png` 1 fps sheets, `ocr_caps.txt`).
All positions below are converted to **1080×1920** (source px × 1.5).

## How it looks

| Element | Reference |
| --- | --- |
| Ground | Near-black `#121214` with a fine film grain all over it (about 3–4 % luma noise, static between frames). No vignette. The only colour comes from the cards. |
| Cards | Fill `#1F1F20` (empty card) and `#2D2C2F` (rows inside a card). The 1 px border is lighter (`rgba(255,255,255,0.08)`), the radius is 18–24 px (rows 14–16 px), and a soft dark drop shadow sits under each card. The surface looks frosted because the grain shows through. |
| Accent | Clay orange `#D2785A` (sampled `#C97659` with anti-aliasing; use the Anthropic clay `#D97757`). Used for the terminal highlight block, "N days later", the active step's ring and border, the timeline lines and the "34" block. |
| Success | Green `#32CC95`: "● Always on", "Free" chips, "✓ Connected", the "✓ Signed in" pill (green fill, white text), and the step ticks. |
| Other ink | White `#FFFFFF` titles. Sub-labels are grey `#8A8A8E`. "Needs you" is lilac `#A78BFA`. The Hacker News bar is orange `#FF6600`. The "Allow once" button is white with black text. |
| UI type | A geometric UI sans, semibold for titles. Closest free font: **Inter** (or Geist). In 1080 px: list-card title 33 px/600, sub-label 21 px/400, big card title ("Connect your AI") 48 px/700, row label 33 px/500. |
| Terminal type | A bold monospace. Closest free font: **JetBrains Mono** (or IBM Plex Mono). The small line is 39 px/500 in grey-white. The big line is 96 px/800 in white. A highlighted word sits on an orange block (radius 10, padding 6/12). The cursor is a solid white block 0.55 em wide, and it blinks while idle. The prompt is `> ` in grey `#9A9A9A`. |
| Caption type | An uppercase pixel/LCD mono with wide tracking (letter-spacing ≈0.18 em). Closest free font: **Departure Mono** (or VT323 at a larger size). Cap height ≈20 px, font-size ≈30 px, colour `#E8E8E8`, no box, no stroke, centred on x = 540. |
| Third type | The serif "Claude Duet" wordmark in the tweet card (≈Source Serif 4 / Tiempos). |

### Layout grid (1080×1920)

The upper frame is a stage about 960 px wide (x 60–1020), from y ≈ 150 to the caption. Its height depends on where the person sits. **Three person layouts** decide where the caption goes:

| Layout | Person video box | Caption top (y) | Stage for cards |
| --- | --- | --- | --- |
| `wide` | Full width x 0–1080, y ≈ 1020–1920, with a feathered top edge (about 80 px fade into the ground) | **946** | y 150–900 |
| `inset` | Rounded window (r ≈ 28) x 60–1020, y ≈ 1420–1920 (it runs off the bottom) | **1252** | y 150–1200 |
| `none` | no person | **1485** | y 150–1400 (cards can be larger, e.g. the 5-step checklist spans y 195–1010) |
| `full` | The person fills the frame (second camera angle), 51.99–54.09 | no caption, terminal top-left instead | — |

When the layout changes, the change is **animated, not cut**: the person box shrinks or grows and the caption glides between
its y positions over ≈0.8 s (ease in-out). Measured examples: 23.0→23.9, 29.2→30.2, 46.0→46.7, 58.0→58.9 and 62.2→63.1. A card
column is centred at x = 540, or left/right-aligned at x 90 / 990 for two-column states.

### Caption spec

- **Chunks of 1–3 words**, uppercase. Punctuation is kept (`ONES,`, `DUET.`, `TIME.`). A chunk always breaks after a comma
  or full stop, so a sentence end often leaves one word alone (`IN.`, `WAIT.`, `JOB.`).
- A chunk **replaces the previous one instantly** at the first word's start (±1 frame). There is no fade or pop, and no
  word-by-word highlight.
- From 0–7.44 there is no caption: the terminal hook takes its place. The full-frame shot (51.99–54.09) has no caption either.

### Motion vocabulary

| Move | Spec |
| --- | --- |
| Stack-in | A new list card slides down out from under the card above it (y −40 → 0, opacity 0→1, blur 6→0 px), 0.25 s, `power3.out`. Cards in a stack follow each other 0.2–0.3 s apart. |
| Type-on | The terminal types 1 character per ≈35–45 ms with the block cursor at the end, then holds. The highlighted part types *inside* a growing orange block. A new terminal sentence clears the old one in one frame. |
| Morph | A pill grows into a full card (the OpenBot pill → the "Connect your AI" card, 9.0–9.6 s), 0.5 s, `power2.inOut`. Its contents fade in after it. |
| Focus-blur | Rows that are not chosen blur (8 px) and fade to 0.25 while the chosen row slides into place and gets a green 2 px outline (11.7–12.0). The inbox sort works the same way: everything blurs, then the sorted cards sharpen in groups. |
| Swap | One icon or mascot replaces another: the old one goes up 40 px, blurs and fades, while the new one rises from 20 px below with a small overshoot (`back.out(1.6)`), 0.35 s. |
| Pop | Icons and chips go from scale 0.8 → 1 with opacity 0→1, 0.2 s `back.out(2)`, staggered 0.08–0.15 s. |
| Cursor | A macOS arrow cursor glides in (0.4 s `power2.inOut`) and clicks (scale 0.9 for 2 frames). Each click flips its target state: Copied, Signed in, Connected, Isolated, Allow once, Take control. |
| Count-up | Monospace digits tick from `05` to `34` (59.2–60.8). The last value then gets the orange block. |
| Line draw | Timeline bars draw from left to right (0.4 s `power2.out`) and end on the clone mascot plus "N days". |
| Exit | Most exits are a hard swap at the scene cut. Inside a scene, an element either pushes up and blurs out (the icon rows) or slides down and fades (the name grid, 8.6–9.0). |

## Scene by scene

Times are the measured cuts (`hyperframes measure cuts` and ffmpeg scene 0.08 agree on all 13). Inside a scene, the beats
come from `measure events` plus stills at 3 per second. P = person layout.

| # | In–out (s) | On-screen graphic (verbatim) and motion | Captions (in order) | Spoken | SFX | Person / frame split |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0.00–3.44 | **App list stack**, left-aligned at x 152–875, rows at y 186/284/381/479 (each row 840×84, r 16): `[icon] Grok Bot / xAI`, `Muse / Meta`, `dots / OpenAI`, `Claude Duet / Anthropic`. They stack in 0.0–0.9. At 2.2–2.6, `● Always on` (green) pops in at the right of each row, staggered. **Terminal** below the stack at y≈ 555: `> Every big` (small, typed 1.0–1.4), then on the next line the big `AI lab` typed inside an orange block (1.55–2.0) with a white cursor. | — | "What happens when every big AI lab launches an always-on agent?" | Key ticks while typing (strong onsets 2.24, 2.44, 2.54); soft pop as the pills appear | P `wide` (top ≈1020). The person gestures with both hands at chest height. |
| 2 | 3.44–7.44 | The terminal clears. `> Op█` → `Open source` (big, orange, 3.4–4.0), then the small line `rebuilds all` (4.0–4.7). At **4.3** the list rows shrink to half width (x 90–495). An arrow `→` draws and a clone card appears on the right (x 555–1035), staggered: `OpenBot / Open source`, `OpenMuse / Open source`, `OpenDots / Open source`, `OpenDuet / Open source`. At ≈5.0 the sub-labels flip to orange `8 days later`, `14 days later`, `2 days later`, `6 days later`, and the clone cards get a thin orange border. The terminal shows `> in 2 weeks█` (`2 weeks` on an orange block, 5.0–5.8), then `> hands you all of them` (small, 5.9–6.8), then `for FREE█` (big, white, no block, 6.8–7.3). At ≈7.0 green `Free` chips pop onto each clone card. | — | "Open source rebuilds all four in two weeks and hands you all of them for free." | Typing ticks (5.38, 5.48, 5.58, 5.68); pops | `wide`, **jump-cut punch-in** at 3.44 (on the sentence start) |
| 3 | 7.44–13.61 | **Name grid**: monospace pills, 2 columns (x 90–390 / 420–720, then centred). Left column: `Claude Duet`, `Grok Bot`, `Muse`, `dots`. Right column: `OpenDuet`, `OpenBot`, `OpenMuse`, `OpenDots`. They build 7.44–8.3. From 8.6–9.0 the grid slides down and fades. **9.0–9.6**: the `OpenBot` pill morphs into a big card (x 105–945, y 150–845): `[orb] OpenBot` / **`Connect your AI`**, with rows `OpenAI`, `Anthropic`, `Google Gemini`, `xAI`, `Unbiased AI`, `Any OpenAI-compatible endpoint` (each with a white icon tile). A hover highlight walks down the rows (Google Gemini ≈11.0, xAI ≈11.3). At **11.7–12.0** the others blur out and `Any OpenAI-compatible endpoint` is chosen (green outline). At **12.3** it expands to `Azure, Bedrock, Mistral, DeepSeek, Ollama, vLLM or your own.` (`Ollama` highlighted). A `Base URL` field types `http://localhost:11434/v1` (12.5–13.1), then a `Model name` field types `qwen3.6` (13.1–13.5) with a text caret. | THEY DO THE · SAME JOB AS · THE REAL ONES, · AND THEY'RE EVEN · BETTER · BECAUSE YOU CAN · PLUG IN ANY · MODEL YOU WANT, · EVEN FREE AND · OPEN SOURCE ONES. | "They do the same job as the real ones, and they're even better because you can plug in any model you want, even free and open source ones." | Clicks at the row hovers and the selection; typing 12.5–13.5 | `wide` → **`inset`** during 9.3–10.3 (the caption moves 946→1252) |
| 4 | 13.61–15.62 | **Two phone screenshots** with labels: `[icon] Claude Duet` (left, appears 13.6) and `[icon] OpenDuet` (right, slides in ≈14.3). Each is a phone UI (morning brief list; "Afternoon, Maya." inbox) at x 935–1170 / 1095–1530 (×1.5 from the stills), and fades out at the bottom. | HERE'S THE OPEN · VERSION OF CLAUDE · DUET. | "Here's the open version of Claude Duet." | whoosh on the cut | `wide` punch-in (larger). **The cut is timed to a gesture: he points up at the phones with his index finger, 13.8–15.3.** |
| 5 | 15.62–20.82 | **Five-step checklist** (x 90–840 ×1.5 → full card stack x 90–1000, rows 150 px tall, y 195–1010). Steps 2–5 start as faint numbered ghosts. `① Copy` + GitHub chip `OpenDuet  Public` with a green `<> Code ▾` button; the cursor clicks and it shows `✓ Copied` (15.8–16.2), and the step turns into a green ✓. `② Install` + an app icon in a green ring (16.6–17.0). `③ Sign in` + a `✓ Signed in` green pill clicked by the cursor (17.6–18.1). `④ Any model` + 4 provider icons (OpenAI, Anthropic picked with an orange ✓ badge, Google, generic), 18.5–19.4. `⑤ Start` + an app screenshot `Monday, October 26 / Afternoon, Maya. / Needs you` (20.0–20.5). The active step has an orange number ring and an orange border. | JUST COPY THE · REPO AND INSTALL · IT, · THEN JUST SIGN · IN. · POINT IT AT (inferred) · ANY MODEL YOU · ALREADY USE, · AND START IT. | "Just copy the repo and install it, then just sign in, point it at any model you already use, and start it." | Click 15.9 ("Copied"), click 17.9 ("Signed in"), click 18.9 (model); typing/click cluster (strongest "click" tag 18–21 s) | **`none`**: no person at all. Caption at 1485. |
| 6 | 20.82–29.16 | OpenDuet mascot (blue blob robot) top-centre (y≈ 230), then **`Connect your apps`** (48 px, centred) and the pill `[Gmail][Calendar] Gmail and Google Calendar  +`. The cursor clicks + → `Connecting…` (spinner, 21.3) → `✓ Connected` (green, 21.9). At **22.7** an inbox list of 7 rows: `Newsletter / This week in design`, `Priya / Can we move Thursday's call to 10?`, `Bank / Your statement is ready`, `Dentist / Checkup reminder for next month`, `Landlord / Lease renewal: sign by Friday`, `Gym`, `Delivery`. **24.0–25.3** everything blur-sorts into `Needs you` (lilac): `Priya · Move Thursday's call to 10? / Wants an answer today / Start →`, `Landlord · Lease renewal by Friday / Needs your signature this week / Start →`; then `Can wait`: `5 emails can wait / Newsletter, Bank, Dentist, Gym, Delivery`. At **25.5** an approval card: `[✉] Send email / Gmail · Priya`, `To  Priya`, `Subject  Re: Thursday's call`, body typed `Hi Priya, / Thursday at 10 works. / See you then.` (25.6–26.6). Buttons `Refuse` (dark) and `Allow once` (white), with `Always allow` under them (≈26.8). The cursor clicks Allow once at 28.5. | THEN I CONNECTED · IT TO MY · INBOX. · AND IT SORTED · EVERYTHING INTO · WHAT NEEDS ME · AND WHAT CAN · WAIT. · THEN IT WROTE · THE REPLIES. · BUT IT WON'T · SEND A SINGLE · ONE UNTIL I · HIT YES. | "Then I connected it to my inbox, and it sorted everything into what needs me and what can wait. Then it wrote the replies, but it won't send a single one until I hit yes." | Strong typing/typewriter tag 21–24 s; click 21.2, ding/confirm ≈21.9; typing 25.6–26.6; click 28.5 | `wide` → **`inset`** 23.0–23.9 (the caption moves 946→1252) |
| 7 | 29.16–34.00 | **App icon row**: 4 large squircles (≈115 px) `Claude Duet`, `Grok Bot`, `Muse`, `dots` pop in 29.2–29.9 (x 105–705). At 30.5–31.8 they shrink away and a row of 4 empty tiles fills one by one with `OpenDuet`, `OpenBot`, `OpenMuse`, `OpenDots` (each labelled in small bold mono). At **32.3–33.0** the clone icons shrink to a mini row at the top (y≈ 215) and a sign-in card appears: `CopilotKit 🪁` / **`Continue to CopilotKit`** / `[GitHub] GitHub` `[G] Google`. The cursor rests on GitHub (33.3). | AND IF YOU'RE · ALREADY USING ONE · OF THE BIG · ONES, · JUST CONNECT IT · TO ITS OPEN · SOURCE TWIN AND · SIGN INTO YOUR · ACCOUNT. | "And if you're already using one of the big ones, just connect it to its open source twin and sign into your account." | Typing/pop cluster 30–33 s; click 33.4 (onsets 33.42, 33.64) | `inset` → **`wide`** 29.2–30.2. He raises a hand to his temple 30.8 and points up 31.6–32.5. |
| 8 | 34.00–39.67 | **Monitor illustration**: `[icon] Grok Bot` label over a dark monitor (x 90–720 in source ×1.5 → about 100–950), with one teal 3D blob dropping in (34.3). At 35.0–35.5 seven 3D blob characters (red/orange triangles, teal/grey spheres, blue/teal hexagons, an orange ball) pile into the one screen. At 35.6 the monitor slides up and `[orb] OpenBot` appears, then a checkbox row `☑ Isolated ⓘ / A computer of its own, instead of sharing yours.`, which the cursor ticks at 35.8. At 36.9–37.3 a row of 4 mini monitors pops in, each holding one gradient orb (blue, orange-violet, teal, coral). | IF YOU'RE ALREADY · USING GROK BOT, · OPENBOT GIVES · EVERY BOT ITS · OWN COMPUTER. · WHERE GROK BOT · MAKES ALL OF · THEM SHARE ONE. | "If you're already using GrokBot, OpenBot gives every bot its own computer, where GrokBot makes all of them share one." | Soft drops/pops 35.0–35.5; click 35.8; pops 36.9–37.3 | **`none`**: caption at 1485 |
| 9 | 39.67–45.81 | `Muse` app icon (≈160 px, centred, y≈ 280) + label. At 40.8 it **swaps** (flies up, blurs) for a 3D capybara mascot + `OpenMuse`. At **43.0** a card under the `OpenMuse` header: `[globe] Browser / Reading the page…` with a spinner, `news.ycombinator.com` and grey skeleton lines. At 44.0 it shows `✓` and an orange `Hacker News` bar with list skeletons, and a `✋ Take control` button that the cursor clicks at 44.6. At **45.0** it zooms to a page card: `news.ycombinator.com`, orange bar `[Y] Hacker News`, rows numbered 1–7 (skeleton lines), and the cursor hovers row 4. | IF YOU'RE ALREADY · USING META'S · MUSE, · OPENMUSE IS YOUR · PERSONAL ONE. · WITH ITS OWN · BROWSER, · YOU CAN TAKE · OVER AT ANY · TIME. | "If you're already using Meta's Muse, OpenMuse is your personal one. With its own browser, you can take over at any time." | whoosh on the swap 40.8; click 44.6 | `wide` |
| 10 | 45.81–51.99 | **`dots` wordmark** (≈150 px, white with a rainbow chromatic-aberration glow) centred at y≈ 545, rising 45.8–47.6. At 47.9 the logo `⁘ OpenDots•` appears top-centre (y≈ 185). At 48.4–49.0 a 2×2 grid of character tiles (each ≈300×300, r 20) pops in: a purple star with a scarf, a blue blob with headphones, a green sprout, an orange blob with a pocket. At 50.0–51.3 status lines appear (spinner → ✓): `Opening website`, `Reading page`, `Saving file`, `Running terminal command`. Each tile's border tints its character's colour. | AND IF YOU'RE · ALREADY ON OPENAI · DOTS, · OPENDOTS GIVES · YOU A WHOLE · TEAM OF · SPECIALIST BOTS. · WITH EACH ONE · DOING ITS OWN · JOB. | "And if you're already on OpenAI Dots, OpenDots gives you a whole team of specialist bots, with each one doing its own job." | shimmer on the logo; pops 48.4–49.0; ticks 50–51.3 | `wide` → **`inset`** 46.0–46.7. He touches his forehead at 46.4 and points up at 47.0. |
| 11 | 51.99–54.09 | **Full-frame person** (second camera: wider, red-lit ceiling, laptop edge at the bottom). The terminal sits top-left at x≈ 105, y≈ 170: `> what's happening in` (small, typed 52.0–52.9), `open source` (big, orange block, 52.9–53.4), `right now█` (small, 53.4–54.0). There is a red-to-dark gradient behind the terminal (the room's own light). | — | "And this is what's happening in open source right now." | Typing ticks 52.0–54.0 | **`full`** |
| 12 | 54.09–57.92 | **Timeline**, left column at x≈ 110–260 (dates in small mono + app icon): `11 Aug [Grok]`, `8 Sep [Muse]`, `29 Sep [dots]`, `21 Oct [Claude Duet]`. These appear one every ≈0.3 s, 54.1–55.2. At 55.6–56.6 bars draw right from x≈ 290, each ending on its clone mascot + `8 days`, `14 days`, `2 days`, `6 days`. A `2 weeks` bracket (orange line with end ticks) sits above at ≈56.0. At ≈57.0 every row but the last (`21 Oct` → `6 days`, orange) dims. | A BIG LAB · WILL LAUNCH · SOMETHING, · AND WITHIN TWO · WEEKS IT'S · ALREADY OPEN · SOURCED. | "A big lab will launch something, and within two weeks, it's already open sourced." | ticks per row; whoosh on the bars | `wide`. He points up at 57.0 ("sourced"). |
| 13 | 57.92–62.16 | **Tweet card** (x 135–945, y 150–445): `[✳ orange] Claude @claudeai`, an image panel (lavender-grey `#D9D7E3`) with `[icon] Claude Duet` in serif, and `19:09 UTC · Oct 21, 2026`. At 59.2 an orange vertical line drops down from the card with dot ends, and a counter next to it counts `05 min` → `34 min` (59.2–60.8, big mono digits, small `min`). Then `34` gets the orange block. At ≈60.4 a GitHub card appears under it: `[GitHub] [kite] CopilotKit / OpenDuet` / `Created 19:43 UTC · Oct 21, 2026`. | WITH CLAUDE DUET, · THEY OPEN SOURCED · THE REPO WITHIN · 34 MINUTES OF · IT GOING LIVE. | "With Claude Duet, they open sourced the repo within 34 minutes of it going live." | Fast ticks during the count 59.2–60.8; pop for the GitHub card | `wide` → **`inset`** 58.0–58.9 |
| 14 | 62.16–65.88 | **CTA terminal** (big): `>` then `comm█` typed, `comment "OPEN"` with `"OPEN"` as **black text on a white block** (62.2–63.1, centred at y≈ 365). It moves up to y≈ 220. At 63.8–64.4 four repo chips pop in a 2×2 grid (x 105–1035): `CopilotKit/ OpenDuet`, `CopilotKit/ OpenBot`, `CopilotKit/ openmuse`, `CopilotKit/ OpenDots`, each with its mascot icon. At 64.4 a full-width button `[doc, orange] Setup guide` appears. | JUST COMMENT OPEN · AND I'LL SEND · YOU ALL FOUR · LINKS WITH MY · EXACT SETUP. | "Just comment Open, and I'll send you all four links with my exact setup." | Typing 62.2–63.1; pops 63.9–64.4 | `inset` → **`wide`** 62.2–63.1. He points up at the chips 63.8–64.4. |

## Audio

- **Voice**: continuous, ≈3.0 words/s, with almost no pauses (the longest gaps are ≈0.15 s). Every scene cut lands 0.1–0.2 s
  after the first word of a new sentence: 3.44 (Open 3.32), 7.44 (They 7.28), 13.61 (Here's 13.44), 15.62 (Just 15.48), 20.82
  (Then 20.76), 29.16 (And 28.94), 34.00 (If 33.86), 39.67 (If 39.50), 45.81 (And 45.66), 51.99 (And 51.80), 54.09 (A 53.96),
  57.92 (With 57.80), 62.16 (Just 62.04).
- **Music bed**: there is one, low under the voice. The Apple sound classifier tags "music" 0.4–0.7 in every 3 s window,
  as keys/synth/piano with some orchestral pad (`keyboard_musical`, `synthesizer`, `piano`, `bowed_string`). The strongest
  window is 63–66 s (music 0.73, piano 0.35), so the bed swells at the end. No steady beat was detected (`beats: no steady
  beat`), so cuts follow the speech, not a grid. The local tools could not separate stems (`--quality best` would upload,
  so it was not used). The template should use its own soft ambient keys bed at about −24 dB under the voice.
- **SFX**: UI ticks, clicks and typing. Typing/typewriter tags peak at 15–18 s (0.32), 21–24 s (0.62/0.56) and 30–33 s (0.43).
  "Click" peaks at 18–21 s (0.53). Strong onsets that line up with graphics: 2.24 / 2.44 / 2.54 (AI lab typing), 5.38–5.68
  (2 weeks typing), 7.59 (name grid), 15.22, 19.55, 20.88–21.67 (Connect your apps click + Connected), 23.92, 25.18, 26.18,
  33.42 / 33.64 (CopilotKit), 36.24, 41.51 (OpenMuse swap), 42.40, 43.76, 44.48 (Take control), 47.00, 56.16–56.39 (timeline
  bars), 58.51, 59.34 (counter start). Rule of thumb: every type-on gets soft key ticks (one every 2–3 characters), every
  cursor click gets a click, and every state flip to green gets a short soft "confirm" tick.

## Word-timed transcript (whisper large-v3-turbo, s)

0.00 What · 0.27 happens · 0.74 when · 1.01 every · 1.35 big · 1.55 AI · 1.68 lab · 1.93 launches · 2.33 an · 2.43 always-on · 2.89 agent? ·
3.32 Open · 3.59 source · 4.00 rebuilds · 4.54 all · 4.74 four · 5.01 in · 5.14 two · 5.34 weeks · 5.76 and · 5.91 hands · 6.16 you · 6.31 all · 6.46 of · 6.56 them · 6.76 for · 6.91 free. ·
7.28 They · 7.49 do · 7.59 the · 7.75 same · 7.96 job · 8.12 as · 8.26 the · 8.41 real · 8.59 ones, · 8.98 and · 9.12 they're · 9.44 even · 9.62 better · 9.92 because · 10.30 you · 10.46 can · 10.62 plug · 10.89 in · 10.95 any · 11.11 model · 11.38 you · 11.54 want, · 11.86 even · 12.08 free · 12.30 and · 12.46 open · 12.68 source · 13.00 ones. ·
13.44 Here's · 13.78 the · 13.95 open · 14.18 version · 14.58 of · 14.69 Claude · 15.02 Duet. ·
15.48 Just · 15.73 copy · 15.98 the · 16.16 repo · 16.46 and · 16.61 install · 17.02 it, · 17.26 then · 17.51 just · 17.76 sign · 18.01 in, · 18.30 point · 18.57 it · 18.67 at · 18.77 any · 18.93 model · 19.28 you · 19.36 already · 19.74 use, · 20.00 and · 20.16 start · 20.43 it. ·
20.76 Then · 21.01 I · 21.07 connected · 21.64 it · 21.76 to · 21.89 my · 22.00 inbox, · 22.48 and · 22.69 it · 22.78 sorted · 23.14 everything · 23.76 into · 24.00 what · 24.22 needs · 24.50 me · 24.62 and · 24.77 what · 24.98 can · 25.13 wait. ·
25.52 Then · 25.74 it · 25.85 wrote · 26.12 the · 26.28 replies, · 26.77 but · 26.93 it · 27.04 won't · 27.31 send · 27.53 a · 27.58 single · 27.91 one · 28.07 until · 28.34 I · 28.39 hit · 28.55 yes. ·
28.94 And · 29.07 if · 29.16 you're · 29.42 already · 29.73 using · 29.95 one · 30.08 of · 30.17 the · 30.29 big · 30.43 ones, · 30.76 just · 30.97 connect · 31.35 it · 31.44 to · 31.55 its · 31.74 open · 31.92 source · 32.24 twin · 32.45 and · 32.61 sign · 32.82 into · 33.03 your · 33.26 account. ·
33.86 If · 33.95 you're · 34.21 already · 34.53 using · 34.76 GrokBot, · 35.20 OpenBot · 35.65 gives · 35.98 every · 36.31 bot · 36.51 its · 36.71 own · 36.91 computer, · 37.48 where · 37.75 GrokBot · 38.11 makes · 38.46 all · 38.54 of · 38.64 them · 38.85 share · 39.12 one. ·
39.50 If · 39.62 you're · 39.98 already · 40.48 using · 40.70 Meta's · 41.05 Muse, · 41.43 OpenMuse · 41.90 is · 42.02 your · 42.26 personal · 42.74 one. · 42.96 With · 43.20 its · 43.38 own · 43.56 browser, · 44.09 you · 44.26 can · 44.44 take · 44.68 over · 44.92 at · 45.04 any · 45.22 time. ·
45.66 And · 45.81 if · 45.91 you're · 46.21 already · 46.57 on · 46.67 OpenAI · 46.98 Dots, · 47.34 OpenDots · 47.84 gives · 48.17 you · 48.35 a · 48.41 whole · 48.73 team · 48.98 of · 49.14 specialist · 49.63 bots, · 49.84 with · 50.12 each · 50.40 one · 50.61 doing · 50.97 its · 51.16 own · 51.37 job. ·
51.80 And · 51.93 this · 52.11 is · 52.20 what's · 52.47 happening · 52.88 in · 52.97 open · 53.15 source · 53.42 right · 53.64 now. ·
53.96 A · 54.01 big · 54.17 lab · 54.33 will · 54.54 launch · 54.94 something, · 55.42 and · 55.58 within · 55.89 two · 56.05 weeks, · 56.41 it's · 56.61 already · 56.98 open · 57.19 sourced. ·
57.80 With · 58.05 Claude · 58.41 Duet, · 58.80 they · 59.04 open · 59.28 source · 59.65 the · 59.83 repo · 60.10 within · 60.43 34 · 60.76 minutes · 61.14 of · 61.25 it · 61.36 going · 61.63 live. ·
62.04 Just · 62.25 comment · 62.62 Open, · 63.02 and · 63.17 I'll · 63.35 send · 63.58 you · 63.75 all · 63.97 four · 64.15 links · 64.44 with · 64.67 my · 64.78 exact · 65.07 setup. (ends 65.58)

Note: on screen the clones are written `OpenBot`/`OpenMuse`/`OpenDots`/`OpenDuet`, and Grok Bot is written as two words.
The terminal in scene 11 starts at "what's" and skips "And this is".

## What removing the person changes

| Scene | Person area freed (1080×1920) | What fills it |
| --- | --- | --- |
| 1–2, 7, 9, 12 (`wide`) | y 1020–1920 (47 % of the frame) | Move the caption down to the `none` position (1485) and let the stage grow: list rows can get taller (84 → 110 px) or the terminal can move below the cards at y≈ 1100. Leave y > 1650 empty for the platform UI. |
| 3, 6, 10, 13, 14 (`inset` parts) | y 1420–1920 | Same rule: the caption goes to 1485 and the card can grow downwards. |
| 5, 8 (`none`) | nothing | Rebuild as is. These two scenes show exactly how the faceless version looks. |
| 11 (`full`, 51.99–54.09) | the whole frame | Replace it with a **full-frame terminal card**: the grain ground plus a soft red radial glow from the top (`#7A1E1E` → transparent, like the room light), and the same three-line type-on (`> what's happening in` / `open source` / `right now█`) scaled up and centred at y≈ 760. It is the one "chapter break" beat, so give it the full frame. |

- **The layout glides lose their reason.** The caption moves between 946/1252/1485 only because the person box resizes. A
  faceless build should pin the caption at 1485 (or ≈1480, inside the safe area) and drop those moves.
- **Gesture-timed moments**: scene 4 (13.61) cuts to a punch-in where he points up at the phones. Pointing-up gestures also
  land with graphics at 31.6–32.5 (clone icons fill), 47.0 (dots), 57.0 ("sourced", the timeline highlight) and 63.8–64.4 (repo chips).
  The punch-ins at 3.44 and 13.61 are camera jump-cuts, which become plain scene changes. Without the hand, a pointer is
  needed: a brief scale pulse (1.0→1.04→1.0, 0.25 s) or a glow on the element he points at. Every other change is
  timed to words.
- Scene 1 opens on the cards *and* the speaker. Without a face, the first frame needs the terminal hook already started
  (show `> Every big` at 0.0 instead of 1.0), so frame 0 is not empty.

## Assets that can't be rebuilt in CSS

Crop these from the source as placeholders (times are where they are largest and cleanest):

| Asset | Best frame(s) | Note |
| --- | --- | --- |
| App icons: Grok Bot (white blob), Muse (blue "m"), dots (black tile, rainbow text), Claude Duet (orange "ee" squiggle) | 29.9–30.3 (large squircles, x 70–470 source px at y 115–195 in 0.75-scale stills) | Logo-like; the template should take icons from config |
| Clone marks: OpenBot (pink-violet gradient orb, CSS-able), OpenMuse (3D capybara), OpenDots (blue blob with headphones), OpenDuet (blue robot blob) | 32.0–32.5 (labelled row), 40.9–42.5 (capybara large), 21.0–22.5 (OpenDuet mascot large) | The orb can be drawn in CSS; the others are 3D renders |
| 3D blob characters in the monitor (7) and the 4 gradient orbs | 35.6–39.6 | Orbs CSS-able (radial gradients); blobs not |
| OpenDots 2×2 characters (purple star, blue headphones, green sprout, orange pocket) | 49.0–51.9 | 3D renders |
| `dots` chromatic wordmark | 46.0–47.6 | Partly CSS-able (text + rainbow text-shadow + blur) |
| Phone screenshots (Claude Duet / OpenDuet apps) | 14.6–15.5 | Real app UI |
| Provider icons (OpenAI, Anthropic, Google, xAI, Unbiased AI, cloud), Gmail + Google Calendar, GitHub, CopilotKit kite, Claude ✳ | 10.0–11.5, 21.9–22.6, 33.3–33.9, 59.0–62.0 | Brand logos: use placeholders or the user's own |
| Hacker News page, "Afternoon, Maya." app screenshot | 45.1–45.8, 20.2–20.8 | Can be rebuilt as skeleton cards |
| Film grain | throughout | Rebuild with an SVG `feTurbulence` overlay at 4–6 % opacity, not a crop |
