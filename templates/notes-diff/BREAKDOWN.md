# Notes Diff — reference breakdown

Reference: a Mandarin screen-recording explainer about Granola, 3:12, 720×968,
30 fps, Mandarin voice-over with burned-in captions. The whole video is a screen recording with the host in a small
round picture-in-picture at the bottom right.

## Scene by scene

| # | Time | What is on screen | What it does |
| --- | --- | --- | --- |
| 1 | 0:00–0:06 | Excalidraw canvas: handwritten title "把人跟AI的交互想的最明白的产品：Granola.ai" over a small product screenshot | States the claim before any proof |
| 2 | 0:06–1:06 | Granola's site: "Your notes + transcript" on the left (sparse, typo'd: "100, growingg") beside "AI enhanced" on the right (company overview, current provider, requirements, next steps); the cursor points at matching lines | The hook: the same meeting, before and after. "100 growing" became "100 employees, adding 20 more next quarter" |
| 3 | 1:06–2:30 | Founder interview clips (YouTube) cut against an Excalidraw list of four lessons | Explains why the split works, one numbered point at a time |
| 4 | 2:30–3:00 | Back to the side-by-side notes | Repeats the proof |
| 5 | 3:00–3:12 | TechCrunch funding article | Social proof, then the closing line |

The idea the host keeps returning to: **you write what you are thinking; the AI writes what was said; after the call the
two are merged.** The visual that carries it is the side-by-side diff.

## How the template maps it

| Reference | Template |
| --- | --- |
| Browser screen recording, always on | Every scene is drawn inside one browser window with its own URL |
| Host picture-in-picture | `#host`: a round bubble whose bars move only while a line is spoken |
| Burned-in white captions with a dark outline | `.cap`, revealed word by word (character by character in Japanese) |
| Excalidraw title and lesson list | `board` (dotted canvas, Virgil hand, items written as each line starts) |
| "Your notes" vs. "AI enhanced" | `split`, with `pairs` marking which rough note became which line |
| Pointing at a line and reading it out | `quote`: one requirement with the speaker's exact words and timestamp |
| — (the reference never checks the guesses) | `verdict`: each pre-call guess stamped confirmed, wrong or not discussed |
| Funding article | dropped; `steps` and `cta` close instead |

What we kept from the pacing: a claim in the first five seconds, the side-by-side proof by second ten, and one idea per
caption. The reference runs 3:12; the template is built for 45–70 s.
