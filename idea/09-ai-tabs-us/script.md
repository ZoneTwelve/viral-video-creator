# 09 · "How many AI tabs do you have open?" (EN, US)

Vertical 9:16, American English, about 30 s. Template: [`stream-clip`](../../templates/stream-clip/README.md) with
`style: "clean"`. Config: [config.en.json](config.en.json). Character:
[`en-us-tech-creator-tessa`](../../characters/en-us-tech-creator-tessa/character.json), fictional.

The US version of [idea 08](../08-ai-tabs-rant/script.md): the same YouMind feature, with a presenter, a look and a
script written for the US market, not translated from the Japanese one.

## Research: how a US "woman in tech" creator is built

Research, 2026-12-02: nine TikTok video searches (region US, last 6 months, sorted by likes): "women in tech", "tech
girl", "girl in tech day in my life", "software engineer girl", "tech girlie AI tools", "women in AI", "female tech
creator", "AI tools you need girl", "coding girl". 155 videos came back; 84 were from US accounts; 33 of those were by
tech creators (the rest were nail techs, gamers, AI-character clips and the like). Their cover images were read one by
one. Raw data and covers: `intermediate/research/us-tech-women/` (gitignored).

**Two kinds of video, two different results**

| Kind | Videos | Plays | Likes | Saves | Saves per like |
| --- | --- | --- | --- | --- | --- |
| AI how-to ("my favorite way to use AI", "this AI tool…") | 13 | 5.63 M | 386 k | 306 k | 0.79 |
| Life in tech (day in my life, first day, paycheck, quitting) | 20 | 5.69 M | 919 k | 108 k | 0.12 |

Life-in-tech videos get liked; AI how-to videos get saved, almost one save per like. A product video wants the save,
so the character is built for the first row.

**What the 33 covers have in common**

| | Seen | Used for Tessa |
| --- | --- | --- |
| Camera | A phone, hand-held or propped, at home, at a desk, in a car or an office; face close | Phone propped against her monitor, chest-up |
| Light | Window daylight or office light; no ring light, no backdrop | Overcast daylight from a window |
| Clothes | Crewnecks, hoodies, cardigans, button-ups, a tee; a thin chain, small hoops; glasses now and then | Sage crewneck, thin gold chain, small hoops, clear round glasses |
| Hair, makeup | Hair down or clipped up; little or no makeup | Half-up in a claw clip; tinted balm only |
| Text | One or two lines of small text, often a hook in the first person | Short dark captions, a marker under the point |
| Voice (from captions) | First person, plain, often self-deprecating | Dry voice memo to a friend |
| Not seen | Costumes, studio sets, mascots, date badges | None of them; the mascot panels of idea 08 are dropped |

What was left out on purpose, though it is common in the set: income claims ("an AI that can make you 10k in a
weekend", "$20K monthly gig"). Tessa makes no money claims.

No creator's face, name, handle or room is used, and none of the covers is attached to a prompt.

## YouMind feature

The model menu (product screenshots, 2026-12-02; the same data as idea 08): ten recommended models, eleven more under
"More models", and Auto mode, which "matches your task with the right model". Model names only: no labels, no credit
costs, nothing about pricing. The one number is the menu's own count, 21 = 10 + 11. The friend's message in scene 3 is
labelled as an illustration.

## Script

| # | Take | Layout · panel | She says | Caption mark |
| --- | --- | --- | --- | --- |
| 1 | a | split · tab pile, "how many AI tabs?" | Okay, be honest. How many AI tabs do you have open right now? | AI tabs |
| 2 | a | split · tabs popping in | One for writing, one for code, one for research. Same. | Same. |
| 3 | b | split · a friend's message (illustration) | And everyone asks me the same thing: which one do I actually use? | actually use (red) |
| 4 | b | split · 21 model names, "21 models" | YouMind has twenty-one models. | twenty-one models (red) |
| 5 | c | split · YouMind name plate | And they're not in twenty-one tabs. | 21 tabs |
| 6 | c | split · the menu scrolling, names only | They're in one menu. | one menu |
| 7 | c | clip · cursor down the menu, each name on a yellow tag | (silent, looking at her monitor) | |
| 8 | d | split · Auto mode switched on | Can't decide? Turn on Auto mode. | Auto mode |
| 9 | d | page · the Auto mode line, marker | It matches your task with the right model. So, close the tabs. | quote red, last line marked |
| end | | pill: FOLLOW + YouMind logo | | |

## Voice

Seedance's own lip-synced speech in every take, directed by her `voice.instruct`. No music.

## Before publishing

- Confirm the menu still shows these ten models and eleven under "More models".
- Label the post as AI-generated where the platform asks for it: the presenter is synthetic.
