# Totem Save — reference breakdown and scene design

Reference: `Video by xelvymoto [DgdGAr4oLmx].mp4` (an Instagram Reel), 1276×718, 30 fps, 12.1 s of picture (363
frames) and 12.145 s of HE-AAC audio (44.1 kHz stereo; the first 5,058 samples are encoder priming, trimmed by the
file's own edit list). No voice: whisper hears only noise. The template keeps the reference's sound and its structure
and throws away the footage. Its picture is a CSS-3D draft scene drawn by the build.

## What the reference does

A "Totem of Undying" meme on a motorbike helmet-cam clip.

| Frames | Seconds | Picture |
| --- | --- | --- |
| 0–67 | 0–2.25 | Riding up a mountain road toward a tunnel mouth that grows in the frame |
| 68–75 | 2.25–2.5 | Into the tunnel: the frame goes dark |
| 76–135 | 2.5–4.5 | Riding through the lit tunnel, the walls streaming past |
| 136–143 | 4.53–4.77 | The near-crash: the camera whips and shakes violently (a tank-slapper) |
| 144–153 | 4.80–5.10 | The totem item appears, small, left of centre, and spins in (edge-on on 147 and 151–153) to full size |
| 154–194 | 5.13–6.47 | It hangs there with a small bob while the rider recovers |
| 195–203 | 6.50–6.77 | It spins away and shrinks; gone from 204 (6.80) |
| 204–289 | 6.80–9.63 | He rides on, calm |
| 290 | 9.667 | Hard cut to daylight on another road; it rides out to 12.1 s |

## How the audio was measured

- **Envelope**: RMS in 10 ms windows every 1 ms (and every 5 ms for the overview); a 1 ms peak envelope for attacks;
  band envelopes under 200 Hz, 150–2000 Hz and over 3 kHz.
- **Onsets**: spectral flux on a 2048-point STFT every 5 ms (full band, under 150 Hz, over 4 kHz).
- **Silences**: below −27 dB for 50 ms or more. `from` is the first window below the threshold, `until` the attack
  after it.
- **Beat**: none. A grid search over every period from 0.25 to 1 s and every phase finds a best grid that catches no
  more onset strength than the same onsets shuffled: 0.178 against 0.164 ± 0.018 (0.85–4.4 s) and 0.189 against
  0.186 ± 0.014 (6.5–12.1 s). The track is engine and wind with one sound effect on top, so the timing map is the
  measured events, not a grid.
- **Copies**: the first two engine bursts correlate at 0.93: the editor pasted the same 0.16 s twice (a stutter
  intro). The third burst is the real audio playing on (0.23).

## The timing map

| Event | Seconds | Audio | Reference picture | Template |
| --- | --- | --- | --- | --- |
| Lead-in | 0–0.228 | Digital silence (−93 to −60 dB) | Road | Frame 0 is the thumbnail; frames 0–7 still |
| Burst 1 | 0.228 (stops 0.390) | Engine rev, attack 0.225–0.231 | — | "Ready" crouch and a camera push-in, from frame 8 |
| Silence | 0.390–0.531 | −60 to −72 dB | — | Frames 12–16 still |
| Burst 2 | 0.531 (stops 0.693) | The same rev, pasted | — | "Set" and a second push-in, from frame 17 |
| Silence | 0.693–0.803 | −55 to −70 dB | — | Frames 22–24 still |
| Burst 3 | 0.803 | The engine plays on, pulling | Approaching the tunnel | Go: the launch on frame 25, the run, the dive |
| Throttle off | 2.598–2.875 | Falls through −27 dB, down to −49 dB, back with an attack at 2.875 | Entering the tunnel | Frames 79–86: a freeze mid-dive, hands an inch from the slide |
| Engine | 2.875–4.40 | Steady (−15 to −17 dB) | Riding in the tunnel | The smash on frame 87: through the face of the slide, falling through its inside |
| Fade | 4.40–4.562 | −19 to −27 dB | The camera starts to whip | He reaches the far wall |
| Impact | 4.562–4.722 | Under −27 dB, down to −40 dB | The crash shake | He hits the wall flat on frame 138; frames 138–141 still |
| Totem | 4.722 | A hard attack (peak 1.39 at 4.724), loud and decaying to about 6.45 | The totem appears 78 ms later (frame 144) | Frame 142: flash, the mark bursts up, particles, a shock ring |
| Thumps | 5.813, 5.967, 6.038 | Low thumps inside the whoosh (+8 to +10 dB under 200 Hz, half-rise times) | The totem bobs | Frames 175, 180, 182: the totem kicks; chart, tag, points turn new; the man turns and comes alive |
| Last thump | 6.404 | The whoosh ends; steady engine (−16 dB) from here | The totem spins away (frame 195) | Frame 193: the totem falls away, cut back to the studio, the new slide flies together, he is thrown out |
| Landing | 7.129 | A small thump (half-rise under 200 Hz) | Riding on | Frame 215: the superhero landing, a dust ring |
| Line | 8.313 | A small thump | Riding on | Frame 250: the end line; he raises a hand to the slide |
| Brand | 9.423 | A small thump (and a click at 9.49) | Riding on | Frame 283: wordmark and address, held to 12.1 s |

What the template does not copy: the reference's own picture timing. Its totem appears 78 ms after the sound (2 frames
late) and its cut to daylight at 9.667 sits on no sound event (the level only drifts there). The template lands
everything on the first frame at least 10 ms after its sound (11–39 ms after) and cuts only on attacks.

## Which verb: 砸, 摔 or 走

The idea's typo is read as **he crashes into the slide and falls through it (砸進去, then 摔)**. The reference's
lead-up is a fast approach to a tunnel mouth, a plunge into it, a ride inside and a crash whose sound is silence. So
the slide plays the tunnel: he sprints at it, dives (the throttle cut is the freeze before impact), smashes through
its face on the engine's return, and falls through its inside to splat on its back wall as the sound dies. Walking in
(走) would waste the sprint and the freeze; a plain fall (摔) without the run would waste the approach.

## The scene

**The look: a 3D blockout ("draft").** Everything is CSS 3D: a perspective of 1800 px (a 56° vertical field), a camera
rig of nested turns (roll, pitch, yaw, position) driven by the GSAP timeline, and the world as rotated planes. The
studio is a pale grey void with a viewport's grid floor, the red and blue axis lines and a few grey primitive blocks
with soft contact shadows, the look of a scene still being blocked out in a 3D program. WebGL was tested and works in
the snapshot path, but the render captures with a software GPU; CSS 3D renders the 12.1 s film in about 40 s and
keeps every frame a pure function of the timeline.

**The man** is a faceless mannequin of 16 shaded boxes (pelvis, chest, neck, head, upper and lower arms, hands, thighs,
shins, feet) on 14 joints, with one mark: a red tie, so he reads as a man giving a talk. He is drawn, not generated,
and resembles no one, so the character gate in `characters/AGENT.md` does not apply. Poses are joint angles
(`POSES`): stand, ready, set, two run phases, dive, two flail phases, splat, limp, alive, proud, tuck, landing,
present. Light is baked per face (top lightest, underside darkest).

**The old slide** is the template's own drawing of a 2003 deck: a navy-to-blue gradient with a pale swoosh, a yellow
rule over a red one, a footer band with a page number, the title in yellow Noto Serif (明體) with a stepped hard
shadow, the subtitle as rainbow WordArt on an arch (each character a hue, black outline, drop shadow), arrow bullets
in four colours, a clip-art 3D bar chart with bevelled caps and a red zigzag arrow, a red and yellow starburst
sticker, and a bevelled "next" action button. Every word comes from the config.

**The new slide** is the same slide restyled: warm white, the title in black Noto Sans, the subtitle in grey, the
points as numbered cards (2×2, or a column of three), the chart as a clean card with rounded bars in tints of one
accent, the sticker as an accent pill, a round arrow button, a soft accent glow in a corner. Same pieces, same words.

**Pieces.** Each slide is six pieces (title, subtitle, points, chart, tag, button) with a fixed place on the 1280×720
face; same-named pieces have the same size, so inside the slide each hangs as a two-sided card (old on the front, new
on the back) that turns over. With a picture instead of a drawing, the pieces are a 3×2 grid of it, each cell showing
exactly what that cell of the face shows.

### Beats and camera

1. **Thumbnail and revs (0–0.803).** The camera stands behind and left of the man, framing the whole old slide on its
   board in the lower middle under the hook. On each pasted burst the man sinks a stage ("ready", "set") and the
   camera punches in a notch, both easing out into the silence and holding dead still in it. The copy-paste of the
   sound is echoed by two equal moves, not one long one.
2. **Run (0.803–2.633).** On the third burst he launches and sprints at the board; the camera chases behind and to
   his left, the slide growing like the tunnel mouth. He takes off and dives (Superman: arms ahead, legs trailing);
   the motion runs at full speed into the freeze, so the frame before the freeze still moves.
3. **Freeze (frames 79–86).** The throttle cut is a freeze frame: him mid-air from three-quarters behind, hands an
   inch from the old slide, the slide filling the frame. The hook is still up.
4. **Smash and fall (2.875–4.6).** On the engine's return: one white frame, the studio is gone and the camera is
   inside the slide. The old pieces hang in its blue at different depths; the title and the WordArt pass over and
   under the camera like the tunnel's lamps (and are put away once they have left the frame), shards of the bezel fly
   out, and he tumbles away from the camera toward the back wall, the camera following straight on. Both move at a
   constant speed, so the man stays ahead of the camera all the way.
5. **Impact (frames 138–141).** As the sound dies he arrives flat on the back wall, a starfish, with impact lines
   round him and the old chart, bullets and starburst framing him. Nothing moves until the totem.
6. **Totem (4.722–6.404).** The reference's totem is evoked, not copied: the YouMind mark (the brand mark, undistorted,
   extruded into 14 gold layers so it has a side when it spins) bursts up from below centre-screen, spinning, and
   settles large above the man; a flash, a burst of green and gold square particles from a fixed seed, a halo and a
   shock ring. Where the ring passes, the back wall turns into the new slide's white. On the three thumps the totem
   kicks, a smaller puff of particles flies, and the pieces round the man turn over one by one: the chart, then the
   tag, then the points. The man is lifted off the wall limp, turns to face us on the first thump and stands hands on
   hips by the second.
7. **Rebirth (6.404–7.167).** On the last thump the totem pops and falls away, spinning, and we are back in the
   studio. The new slide's pieces fly onto the board from in front of it and settle exactly on the landing frame,
   while the man is thrown out of the slide in a backflip and lands superhero-style on the next thump, with a dust
   ring.
8. **End (7.167–12.1).** He rises, hands on hips; on the line thump he raises a hand to his new slide; on the brand
   thump the wordmark and the address come in. The camera drifts slowly round the board so the depth stays visible.
   The reference rides on calmly for the same five seconds, so the end holds rather than adding a brand card after the
   picture: the film is exactly the reference's 12.1 s.

## Choices where the brief was open

- **Scene**: the slide as a portal with an inside (rather than the man getting stuck on its face) so the reference's
  tunnel ride has a picture: the inside of the deck is the tunnel.
- **Where the transformation happens**: inside the slide, during the totem, in view, piece by piece on the totem's
  own thumps; then confirmed whole on the board when we come back out.
- **Totem colour**: gold, because a totem is a gold idol; the shape is the brand mark untouched. The end lockup uses
  the real wordmark in ink.
- **Accent**: a fresh green (`#0F9F78`), next to the totem's green and gold particles: the save restyles the slide in
  the colours of the rescue. Captions set accent words a shade darker for 3:1 contrast on the grey.
- **Serif face**: the brief asks for a yellow serif title; Noto Serif TC (and SC) was added as a dependency for the
  old slide only.
