# Breakdown: "Here's the structure behind every great launch video"

Reference: a post on X (2026-07-12), 32.0 s, 2766×2160 (about 5:4), 30 fps,
music only. When checked on 2026-12-02: 348k views, 4.1k likes, 160 reposts, 74 replies.

The same author's follow-up, "The anatomy of a viral launch video. Save this for your next launch."
(28.6 s, 104k views, 1.9k likes), uses the identical layout on a different launch
video, so the layout is the format and the launch video inside it is interchangeable.

**What it is:** an annotated playback. A finished launch video (for a made-up product, "Alpaca") plays in a
rounded window. Under it sits an editor-style timeline whose blocks name the part of the structure that is on
screen. The title is only in the post text; nothing in the frame says "structure".

**Look:** light grey paper (`#E8E8E8`), a slightly lighter rounded window, mid-grey blocks, black type in one
grotesque. No brand colour in the first post; the follow-up lights the active block in a pale peach.

**Sound:** music only in the first post. The follow-up keeps the launch video's own voice-over; nobody narrates
the structure in either.

## Scene by scene (source)

| Time (≈) | Block | In the window | In the timeline |
| --- | --- | --- | --- |
| 0.0–4.3 | Hook | Logo mark alone, then mark + name; cut to the product's empty prompt box. | All seven blocks are there from frame 1, labelled. The first is dark grey. A playhead (dot, hairline, black `0:01` pill to its right) moves at constant speed. |
| 4.3–10.5 | Just ask | A prompt is typed; zoom on the send button; the cursor clicks it. | The Hook block returns to light grey as the playhead leaves it; this one darkens. |
| 10.5–13.5 | Agent at work | A list of tool calls scrolls; a JSON result is copied. Ends on a dark title card. | Narrower block: the label wraps to two lines. |
| 13.5–16.0 | Result | A monitor showing the finished artifacts. | The narrowest block (≈ 2.5 s). |
| 16.0–21.0 | Integrations | Dark card with a pill growing rings ("your team uses"), then the integrations page. | |
| 21.0–26.3 | Plug it in | Cursor ticks three integrations; a pairing dialog over the blurred page. | |
| 26.3–32.0 | Anywhere | A phone turns in space, then a monitor with the logo. Holds on the logo. | The playhead reaches the right edge on the last frame. No end card beyond the launch video's own logo. |

**Constant across scenes:**
- The window takes the top 60 % of the frame; the timeline the next 20 %; a ruler of evenly spaced ticks runs under the blocks.
- Block width is the stage's share of the running time, so the strip is a true timeline: 7 blocks from 2.5 s to 6 s.
- Exactly one block is highlighted at a time, and only while the playhead is over it.
- Labels are one or two words ("Hook", "Just ask", "Plug it in"): a name for the job that part does, not a description.
- The follow-up starts with the blocks blank and writes each label as the playhead arrives.

## What carries it

- **Two things to watch at once.** The window entertains; the strip explains. You can follow either and the other still makes sense.
- **The strip is the takeaway.** Pause on any frame and the whole structure is readable, which is why people save it.
- **Proportions teach.** A short "Result" block next to a long "Just ask" block says where the time goes without a word.

## The remake

The subject changes from "launch video" to anything with stages (`subject`: a product, an open-source repo, a
start-up, a company), and the frame changes from 5:4 to 9:16.

| Source element | Template |
| --- | --- |
| Post text "the structure behind every great launch video" | `hook` scene: the title is in the frame, because a vertical short has no post text beside it. The subject sits on an accent highlighter. Afterwards the title stays as a small header. |
| The launch video playing in the window | One card per stage in the same window: stage number, optional `when` chip, icon tile, the name in heavy type, one line, and an optional `example` strip. Graphics only; no footage and no people. |
| Labelled blocks, width = share of time | `stages[].label` (defaults to `name`); width = the stage's `seconds` share. |
| Active block darkens, then reverts | Active block takes `colors.accent` (the follow-up's peach), then reverts. |
| Playhead with a `0:12` pill | Playhead with an `03 / 06` pill. A repo or a company has no timecode, so the pill counts stages. |
| Ruler ticks | Same. |
| Dark title cards inside the launch video | `stages[].tone: "dark"` flips one card to black. |
| Ends on the product logo | `end` scene: brand name, optional logo, one line and contact pills, and every block lights up left to right. |
| Music | `music.file` is optional. A soft tick on each stage change and a low hit on the end card are synthesised (`sfx: false` to mute). |

**Rules the template keeps:**
- One window, one strip, one playhead; nothing else moves on the page.
- The strip is complete and labelled from the hook on, so any paused frame shows the whole structure.
- One block lit at a time until the end card.
- Stage names are one or two words. The explanation goes in `line`, never in the block.
- Something changes inside the window every second or so (words land one at a time, the line rises, the example wipes in, the card drifts in slowly), since there is no footage to hold the eye.

**Differences from the source:**
- 9:16, so six or more blocks are too narrow for upright labels at a legible size. The build then turns every label on its side; with wide blocks (three or four stages, or short labels) they stay upright as in the source.
- No launch video plays in the window; the stages are explained with type and icons.
- The source's product, artwork and text are not reused.
