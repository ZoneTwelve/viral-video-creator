# UI Cards v3 · Clay toy design

The cards, captions, timing, terminal and person slot are the same as v2. This file covers only the look: a warm, matte clay-toy world (黏土玩具). Every picture is a clay object made with Codex ImageGen (`scripts/clay.py`), and everything else is CSS in `scripts/ui-cards.html`.

## Palette

| Token | Hex | Used for |
| --- | --- | --- |
| `--ground` | `#F3EADD` | warm cream ground, with a faint matte grain |
| `--ink` | `#3B2F29` | all text, the terminal, captions, the cursor block |
| `--sub` | `#8A7B70` | sub-labels, field labels, dates |
| `--card` | `#FFF8EF` | big cards (Connect your AI, Send email, browser, post) |
| `--row` | `#F8E9D8` | rows and pills inside cards, list cards |
| `--tile` | `#FCEFE3` | the clay tile behind every icon |
| `--accent` | `#EF7B63` (coral) | terminal highlight block, active step, timeline focus, the "34" block, the PERSON tag and the hint tags |
| `--ok` | `#8FD3A8` (pastel green) fill, `#2E7A4F` text | Connected, Signed in, Free, step ticks |
| `--lilac` | `#8E72D6` | "Needs you", the OpenDots mark |
| pastel fills | `#DCEBFA` sky, `#E8E0FA` lilac, `#DDF3E4` mint, `#FFF1C9` butter, `#FFE2D6` peach | screens, tiles and bot cards |

Contrast on the light ground: ink on cream is 11.9:1, and `--sub` on cream is 3.6:1 (used only for secondary labels of 26 px and up). Ink on coral is 4.7:1, so highlighted terminal words are ink, not white. The green text `#2E7A4F` on `#DDF3E4` is 4.9:1. Captions are ink on cream.

## Fonts (all SIL OFL, files and licences in `assets/fonts/`)

- **Nunito** (variable, 200–1000): all UI text. Rounded terminals that match the clay.
- **Recursive** (variable): terminal lines and captions, set to `"MONO" 1, "CASL" 1` (Recursive Mono Casual): a soft, hand-made monospace.
- **Instrument Serif**: kept only for the product wordmark in the post card.

## Card recipe

```css
background: var(--card);                       /* or a pastel fill */
border-radius: 36px;                            /* rows 26px, tiles 28% */
box-shadow:
  inset 0 3px 0 rgba(255, 255, 255, .85),       /* top highlight: the pressed clay edge */
  inset 0 -5px 10px rgba(120, 72, 40, .07),     /* soft underside */
  0 2px 0 rgba(120, 72, 40, .08),               /* contact line */
  0 18px 28px -10px rgba(120, 72, 40, .28);     /* soft contact shadow */
```

Icons are transparent clay objects. CSS puts each one on a pastel clay tile (`.ico`), so swapped-in user icons sit on the same tile. The person placeholder is a clay silhouette (a peach head and shoulders with an inner highlight and a soft shadow) inside a rounded dashed frame.

## Image generation

All generated images live in `assets/generated/` and are logged in `assets/generated/GENERATION-LOG.md`.
- **Style lock:** `assets/generated/raw/lock-1.png`, the four clone characters. It is attached as a reference (`-i`) to every later job.
- **Prompt:** each prompt is the item list plus the fixed framing, followed by the STYLE BLOCK below, pasted verbatim.
- **Background:** Codex paints a flat magenta `#E60297`. `scripts/clay.py cut` keys it to transparency, unmixes the fringe, slices the grid and trims each item.
- **No real brand logos.** Provider, GitHub, Google, Gmail and Claude marks are original clay objects that hint at the brand by colour and shape. Real logos are the user's swap.

<!-- style-block:start -->
Matte handmade clay toy style, like plasticine figures from a stop-motion short: chunky soft rounded forms, slightly uneven hand-pressed surfaces with very faint fingerprint dents, completely matte with no gloss and no specular highlights, soft diffuse light from the upper left with gentle ambient occlusion in the creases, a soft pastel palette (coral, butter yellow, mint green, sky blue, lilac, peach, cream, warm grey) with a few deeper accents from the same families, characters have tiny black bead eyes and small simple mouths, no outlines, no text, no letters, no numbers, no logos. Every object stands alone in front view, fully inside its own area with a generous empty margin, on a perfectly flat solid magenta #E60297 background that reaches all four edges: no floor, no cast shadow, no gradient and no texture on the background, and no pink or magenta anywhere on the objects.
<!-- style-block:end -->
