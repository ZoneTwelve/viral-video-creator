# 05 · "You write the questions. AI keeps what they said." (EN / JA / 简体中文)

Vertical 9:16, English (79 s), Japanese (114 s) and Simplified Chinese (82 s). Template:
[`notes-diff`](../../templates/notes-diff/README.md) (new, built for this idea). Configs: [config.en.json](config.en.json),
[config.ja.json](config.ja.json), [config.zh.json](config.zh.json).

## Benchmark

A Mandarin screen-recording explainer, "这才是AI应用层创新该有的样子：Granola" (3:12; plan sheet: 6517 / 6223). A screen recording with
the host in a round picture-in-picture. Its hook is Granola's side-by-side page: the user's sparse notes ("100,
growingg") next to the AI-enhanced notes ("100 employees, adding 20 more next quarter"). The point the host makes:
**you write what you are thinking, the AI writes what was said, and the two are merged after the call.** Full
breakdown: [templates/notes-diff/BREAKDOWN.md](../../templates/notes-diff/BREAKDOWN.md).

The remake keeps the screen-recording look (browser window, round host bubble, burned-in captions, Excalidraw-style
whiteboard) and moves the demo to YouMind with a real user interview.

## YouMind features

| In the video | Feature | Basis |
| --- | --- | --- |
| Interview notes and the team's questions in one Board | Board materials | youweb Board; files of any type |
| Findings that quote the user, translated from Chinese | Chat over Board material, grounded in its files | "Sprite searches your Boards before it answers"; the run below |
| Each question checked as Confirmed / Wrong / Mixed | Same chat | the run below |
| Result saved as a document in the Board | Craft Document | Task output → File → Board |

Not used, but related: Sprite meeting recording → minutes (iOS only, no Web entry), Transcript tool for audio and
video materials, Slides export of the summary.

## The case: a real interview, anonymized

YouMind's March 2026 interview with one of its heaviest users, an AIGC creator (the team's interview
notes). Removed before anything went to YouMind: her name, the interviewer's name, her title, school, course, the
name of her own system and her usage numbers. Inputs (gitignored, `intermediate/real-case/power-user/`):

- `source.zh.md`: the anonymized notes in Chinese, her quotes verbatim;
- `questions.<en|ja|zh>.md`: "Our questions going in", five questions **reconstructed from the team's
  interview thread** (there were no written pre-interview notes; the document says so on screen).

## The real runs (YouMind preview, 2026-12-01 and 12-02)

Through the YouMind CLI on preview.youmind.com (the production key returned 401; the preview key worked), one run per
language: `createBoard` → `createDocument` (notes) → `createDocument` (questions) → `createChat` with both files
referenced, asking for findings with her words translated faithfully, a verdict on each question, and next steps.
YouMind wrote "What one power user taught us" / 「あるヘビーユーザーから学んだこと」 into the Board (EN in 74 s, JA in 83 s).
The Chinese run asks for her original words instead of a translation, "not one character changed", and wrote
《一位重度用户教会我们的事》 in 59 s.

Saved output: `<en|ja|zh>/prompt.txt` (the prompt as YouMind received it), `reply.md` (its chat reply), `summary.md` (the
document). The configs are generated from these files by a script that fails if any line shown as YouMind output isn't
in them; trims are whole sentences only. The EN and JA runs gave the same verdicts: Mixed, Wrong, Wrong, Mixed, Mixed.
The Chinese run judged "our edge is the whole workflow" Mixed instead of Wrong (final output is in YouMind, drafts and
video are not), so the Chinese cut says 1 wrong, 4 mixed: each cut shows its own run. Every quote of hers in the Chinese
document (the 14 quote blocks) was checked against the notes and matches character for character; YouMind also puts a
few of its own phrases in quotation marks in the next-steps section, and those aren't hers.

## Script (English, 79 s)

The YouMind scenes are the `app` scene: the workspace rebuilt in HTML from config, so changing a line of text needs a
config edit, not a new screenshot. The camera, outlines and cursor point at named elements and follow edited text.

| # | Scene | Voice-over | Picture |
| --- | --- | --- | --- |
| 1 | board | Ever wished a tool could sort out your customer interviews for you? Your notes say what you were thinking. What the customer actually said is gone. | the problem, written on the whiteboard |
| 2 | steps | Here's how I do it in YouMind. Interview the customer, drop the notes into a Board, and get back what they actually said, checked against every question you had. | interview → notes → their words |
| 3 | split | On the left, the questions my team brought into a real user interview. On the right, what YouMind wrote from the interview notes. "Our edge is the whole workflow?" became everything she ships is finished here. "Price a blocker?" became she pays, but drafts somewhere cheaper. | side-by-side diff (the hook) |
| 4 | app · split | Here's the real thing in YouMind: our questions, and the anonymized interview notes, in one Board. | the questions doc, then the two files on the chat |
| 5 | app · split | The notes are in Chinese, with her own words kept as she said them. | her quote about garbled text in other tools, outlined |
| 6 | app · chat | Then one prompt: translate her words faithfully, and check every question we had. Seventy-four seconds later, two of our five assumptions were flat wrong. | prompt typed and sent → the prompt bubble → "Done in 74s" → the two "Wrong" lines outlined |
| 7 | app · doc | It wrote the findings into the Board, each with her translated words, and the Chinese original right under it. | the finding, the translation and 原文 outlined |
| 8 | verdict | Here's how our questions held up. Not one was simply confirmed. | 2 wrong, 3 mixed, 0 confirmed |
| 9 | board | Why this works: you write the questions, the AI keeps her exact words, and wrong assumptions show up before you build anything. | three points |
| 10 | cta | Comment NOTES and I'll send you the exact prompt. And save this for your next user interview. | comment box |

The Japanese cut follows the same ten scenes with the Japanese run. Its notes scene shows the notes in Japanese,
says on screen that the original is Chinese, and uses YouMind's own Japanese translation for her quotes. Its document
scene outlines the translation and YouMind's own translator's note (訳注) where the Chinese was ambiguous.

The Simplified Chinese cut follows the same ten scenes with the Chinese run. Nothing is translated: the notes scene
shows the notes as they are, the prompt asks for her original words, and the document scene says the quotes match the
notes character for character (checked, see above). Its chat scene outlines the reply's "8 findings, each with her own
words" line; its verdicts are that run's 1 wrong, 4 mixed.

The prompt to send people who comment is `prompt.txt` from the run above.

## Voices

`roles/en-us-female-explainer`, `roles/ja-female-explainer` and `roles/zh-cn-female-explainer`: the same persona (a calm product-minded explainer,
like the benchmark's host), designed for this idea; every line clones the role's reference clip.

## Before publishing

- The interviewee agreed to this video on 2026-12-02. Keep it anonymized anyway: her quotes are recognisable to people
  who know her, and she agreed to this version.
- Board names and times on screen are from the preview run; re-run on production if you want production URLs.
- Music credit: Mixkit "Curiosity" needs none (Mixkit Stock Music Free License).
