# 06 · "The best AI model for every job" (EN)

Vertical 9:16, English (40 s). Template: [`every-job`](../../templates/every-job/README.md) (new, built for this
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

Every answer in the video is a row of that menu, and the chip under it is the row's own text. The questions are written
from those labels ("Daily tasks" → "Everyday tasks?"), so no pairing is an opinion of ours.

## Script

| # | Question (white) | Answer (yellow) | Chip (from the menu) |
| --- | --- | --- | --- |
| hook | The best AI model for every job. All inside YouMind. | | the YouMind window, then the cursor opens "Auto ▾" |
| 1 | One model for everything? | GPT-6.2 Astra | All-rounder · 30x credits |
| 2 | Complex, multi-step work? | GPT-6.2 Sol | Complex tasks · 8x credits |
| 3 | Fast and cheap? | GPT-6.1 Terra | Fast & capable · 4x credits |
| 4 | Your hardest problem? | Claude Fable 5.2 | Most advanced · 40x credits |
| 5 | Just want the best? | Claude Opus 5.5 | Best overall · 16x credits |
| 6 | Everyday tasks? | Claude Sonnet 5.5 | Daily tasks · 8x credits |
| 7 | Writing with personality? | Gemini 4 Carbon | Most expressive · 16x credits |
| 8 | Fast but powerful? | Gemini 4 Neon | Fast & powerful · 16x credits |
| 9 | Light and quick? | Gemini 4 Hydrogen | Light but solid · 6x credits |
| 10 | On a tight budget? | DeepSeek V4.1 Flash | Smart & affordable · 1x credits |
| 11 | Want an older favorite? | 11 more models | Claude Opus 4.6 · Claude Haiku 5.5 · GPT-6 Luna |
| 12 | Can't decide? | Auto mode | Matches your task with the right model |
| outro | One platform. Every model. Save this so you know which one to pick. | | back to the whole window; "Save this for later" |

Post caption: "The best AI model for every job, all in one place. Save this so you know which one to pick."

## Screens

The YouMind home page and model menu are rebuilt in HTML from the config (no screenshots). The sidebar's boards and
recents are neutral sample names, and the account and credit balance are masked; the menu text is the product's.

## Voice and music

`roles/en-us-female-energetic-host`: a bright, punchy young American host made for fast roundups and lists, which is
this format. Music: Mixkit "Pop Track 03" (Mixkit Stock Music Free License, no credit needed). Clicks are the shared
synthesised `click` sound.

## Phonk version (hype)

[config.en.hype.json](config.en.hype.json): the same script with `style: "hype"` (each answer punches the camera in,
flashes and shakes the frame, captions slam in), the voice at 1.15x, and `music.phonk`: an original drift-phonk bed
synthesised for this timeline by `scripts/phonk.mjs` (145 BPM, C# minor; no samples, nothing to license). Its drop is
the beat the menu opens on and its last hit is the beat the logo lands on; every answer is on the beat in between.

Royalty-free phonk was looked for first: Pixabay blocks scripted downloads, ccMixter's commercial-use (CC BY) phonk is
lo-fi/Memphis rather than hype, most "phonk" on the Internet Archive is non-commercial, no-derivatives or a mislabelled
commercial release, and YouMind's audio generation on preview had no music model (Seed Audio 1.5 returned 404).

## Before publishing

- Model names, labels and credit costs change; re-check them against the product before posting and edit
  `menu.models` in the config (the video follows).
