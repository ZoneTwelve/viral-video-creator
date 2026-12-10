// Optional paper-puppet presenter layer (config `puppet`): flat cut-out poses stand in a corner or peek in from an
// edge of the frame, swap on a schedule, hop a little on each swap and flap their mouth while a line is spoken.
// Pure functions only: build.mjs prepares the images and passes their paths and sizes in.

// The characters whose mouth closes to a round shape (same list as templates/paper-stage).
const roundMouth = /^[我有後不過做說著出幕目故戶助足路圖途度住獨書輸服幅個喔哦]$|[ou][^a-z]*$/iu;
const r1 = n => Math.round(n * 10) / 10;
const r3 = n => Math.round(n * 1000) / 1000;

// Mouth level per puppet frame: 0 closed, 1 small, 2 open, 3 round.
// tokens: [{ text, t0, t1 }] in film seconds (the aligned words); voiced(t): is the narration audible at t.
export function mouthTrack({ tokens, voiced = () => true, fps = 12, duration }) {
  const frames = Math.ceil(duration * fps);
  const sorted = [...tokens].sort((a, b) => a.t0 - b.t0);
  let k = 0;
  return Array.from({ length: frames }, (_, i) => {
    const t = i / fps + 0.5 / fps;   // judge each held frame by its middle
    while (k < sorted.length && sorted[k].t1 <= t) k++;
    const w = sorted[k];
    if (!w || t < w.t0 || !voiced(t)) return 0;
    const span = w.t1 - w.t0, phase = (t - w.t0) / span;
    if (span >= 0.12 && (phase < 0.19 || phase > 0.87)) return 1;
    return roundMouth.test(w.text) ? 3 : 2;
  });
}

// Where a segment's picture sits: x is the anchor's horizontal position, y the anchor's vertical one (default anchor:
// bottom centre, so y is where the feet are; y beyond the frame height sinks the figure behind the bottom edge).
export function place(seg, pose, size) {
  const h = seg.h ?? (pose?.headFraction ? seg.headH / pose.headFraction : null);
  if (!h) throw new Error('puppet pose ' + seg.pose + ' needs headFraction in the pose data, or give the segment "h".');
  const w = h * size.w / size.h, [ax, ay] = seg.anchor ?? [0.5, 1];
  return { w: r1(w), h: r1(h), left: r1(seg.x - w * ax), top: r1(seg.y - h * ay), ax, ay };
}

// How far a box has to travel to be fully outside the frame on one side (plus the shadow).
export function offstage(side, box, W, H) {
  const pad = 40;
  if (side === 'rise' || side === 'sink' || side === 'bottom') return { y: r1(H - box.top + pad) };
  if (side === 'top') return { y: r1(-(box.top + box.h + pad)) };
  if (side === 'left') return { x: r1(-(box.left + box.w + pad)) };
  if (side === 'right') return { x: r1(W - box.left + pad) };
  throw new Error('Unknown puppet enter/exit "' + side + '" (hop, cut, rise, sink, top, left, right).');
}

// One schedule entry with the defaults and its named spot filled in.
export function resolveSeg(puppet, raw) {
  return { headH: puppet.headH ?? 150, ...(puppet.spots?.[raw.spot] ?? {}), ...raw };
}

// puppet: the config block with times already resolved ({ t0, t1 } on every schedule entry).
// poses: name -> { mouth: [u, v, w, h, angle], headFraction }; art(name) -> { src, w, h } or null when the file is missing.
export function puppetLayer(puppet, { poses, art, tokens, voiced, W = 1920, H = 1080, duration }) {
  const fps = puppet.fps ?? 12;
  const track = mouthTrack({ tokens, voiced, fps, duration });
  const mouths = (puppet.mouths ?? []).map(name => { const a = art(name); if (!a) throw new Error('puppet mouth ' + name + ' not found'); return a; });
  const tags = [], steps = [], report = [];
  const sway = puppet.sway ?? 0.7, swayPeriod = puppet.swayPeriod ?? 2.6;
  // 'stretch' (default, what templates/paper-stage does): every mouth cel is drawn into the pose's mouth box, whatever
  // its own proportions; 'contain': the cel keeps its proportions inside that box.
  const fit = puppet.mouthFit ?? 'stretch';
  if (fit !== 'stretch' && fit !== 'contain') throw new Error('Unknown puppet.mouthFit "' + fit + '" (stretch, contain).');
  puppet.schedule.forEach((raw, i) => {
    const seg = resolveSeg(puppet, raw);
    if (!(seg.t1 > seg.t0)) throw new Error('puppet.schedule[' + i + '] ends before it starts.');
    if (typeof seg.x !== 'number' || typeof seg.y !== 'number') throw new Error('puppet.schedule[' + i + '] needs x and y (or a spot that has them).');
    const base = art(seg.pose);
    if (!base) throw new Error('puppet.schedule[' + i + '].pose ' + seg.pose + ' has no picture.');
    const pose = poses[seg.pose] ?? {};
    // a film can correct one pose's mouth without touching the shared pose data: { mouth: [u, v, w, h, angle], talk: false }
    const fix = puppet.mouthOverrides?.[seg.pose] ?? {};
    const mouth = fix.mouth ?? pose.mouth;
    const talkArt = seg.talk === false || fix.talk === false ? null : art(seg.pose + '-talk');
    const talks = Boolean(talkArt && mouth && mouths.length);
    const box = place(seg, pose, base), id = 'pup-' + i, rot = seg.rot ?? 0;
    const origin = r1(box.ax * 100) + '% ' + r1(box.ay * 100) + '%';
    let inner = '<img id="' + id + '-b" class="pup-b" src="' + base.src + '" alt="">';
    if (talks) {
      const [u, v, wf, hf, angle = 0] = mouth;
      inner += '<img id="' + id + '-t" class="pup-t" src="' + talkArt.src + '" alt="">';
      mouths.forEach((m, n) => {
        let mw = box.w * wf * (n === 0 ? 0.88 : 1), mh = box.h * hf * (n === 0 ? 0.76 : 1);
        if (fit === 'contain') {
          // keep the cel's own proportions: the largest size that fits the pose's mouth box, times its mouthScale
          const k = Math.min(box.w * wf / m.w, box.h * hf / m.h) * (puppet.mouthScale?.[n] ?? 1);
          mw = m.w * k; mh = m.h * k;
        }
        inner += '<img id="' + id + '-m' + (n + 1) + '" class="pup-m" src="' + m.src + '" alt="" style="left:' + r1(box.w * u - mw / 2) + 'px;top:' + r1(box.h * v - mh / 2) + 'px;width:' + r1(mw) + 'px;height:' + r1(mh) + 'px' + (angle ? ';transform:rotate(' + angle + 'deg)' : '') + '">';
      });
    }
    tags.push('    <div id="' + id + '" class="pup" style="left:' + box.left + 'px;top:' + box.top + 'px;width:' + box.w + 'px;height:' + box.h + 'px;transform-origin:' + origin + '"><div id="' + id + '-s" class="pup-s" style="transform-origin:' + origin + '">' + inner + '</div></div>');

    // entrance: a small paper hop by default, or a slide in from outside the frame
    const s = '#' + id, enter = seg.enter ?? 'hop', exit = seg.exit ?? 'cut';
    const rest = { x: 0, y: 0, rotation: rot, scale: 1 };
    if (enter === 'cut') steps.push({ k: 'set', t: seg.t0, s, v: { ...rest, opacity: 1 } });
    else if (enter === 'hop') {
      const a = seg.hop ?? 1;
      steps.push({ k: 'set', t: seg.t0, s, v: { ...rest, y: 8 * a, rotation: rot - 2.2 * a, scale: 0.985, opacity: 1 } });
      steps.push({ k: 'to', t: seg.t0, s, v: { y: -16 * a, rotation: rot + 1.4 * a, scale: 1.012 }, d: 0.11, e: 'power2.out' });
      steps.push({ k: 'to', t: seg.t0 + 0.11, s, v: { y: 0, rotation: rot, scale: 1 }, d: 0.17, e: 'power2.in' });
      steps.push({ k: 'to', t: seg.t0 + 0.28, s, v: { y: -4 * a }, d: 0.07, e: 'power1.out' });
      steps.push({ k: 'to', t: seg.t0 + 0.35, s, v: { y: 0 }, d: 0.08, e: 'power1.in' });
    } else {
      const off = offstage(enter, box, W, H), over = Object.fromEntries(Object.entries(off).map(([key, v]) => [key, r1(-Math.sign(v) * 12)]));
      steps.push({ k: 'set', t: seg.t0, s, v: { ...rest, ...off, opacity: 1 } });
      steps.push({ k: 'to', t: seg.t0, s, v: over, d: seg.enterD ?? 0.3, e: 'power3.out' });
      steps.push({ k: 'to', t: seg.t0 + (seg.enterD ?? 0.3), s, v: { x: 0, y: 0 }, d: 0.14, e: 'power1.inOut' });
    }
    if (exit !== 'cut') {
      const d = seg.exitD ?? 0.24;
      steps.push({ k: 'to', t: seg.t1 - d, s, v: offstage(exit, box, W, H), d, e: 'power2.in' });
    }
    steps.push({ k: 'set', t: seg.t1, s, v: { opacity: 0 } });

    // a slow paper sway so a held pose is not a dead still
    if (sway && seg.sway !== 0) {
      const amp = seg.sway ?? sway, n = Math.max(1, Math.round((seg.t1 - seg.t0) / (swayPeriod / 2)));
      for (let q = 0; q < n; q++) steps.push({ k: 'to', t: r3(seg.t0 + q * swayPeriod / 2), s: s + '-s', v: { rotation: (q % 2 ? -1 : 1) * amp * ((i + q) % 3 === 0 ? 0.6 : 1) }, d: swayPeriod / 2, e: 'sine.inOut' });
    }

    // lip flap: the talk picture plus one mouth cel while a word is being spoken, the closed picture otherwise
    let flaps = 0;
    if (talks) {
      const show = level => {
        const out = [{ s: s + '-b', o: level ? 0 : 1 }, { s: s + '-t', o: level ? 1 : 0 }];
        mouths.forEach((_, n) => out.push({ s: s + '-m' + (n + 1), o: Math.min(level, mouths.length) === n + 1 ? 1 : 0 }));
        return out;
      };
      let last = 0;
      for (let f = Math.floor(seg.t0 * fps); f / fps < seg.t1 && f < track.length; f++) {
        const level = track[f], t = Math.max(seg.t0, f / fps);
        if (level === last) continue;
        const before = show(last);
        show(level).forEach((el, n) => { if (el.o !== before[n].o) steps.push({ k: 'set', t: r3(t), s: el.s, v: { opacity: el.o } }); });
        last = level; flaps++;
      }
    }
    report.push({ from: r3(seg.t0), to: r3(seg.t1), pose: seg.pose, box: [box.left, box.top, box.w, box.h], enter, exit, talks, ...(talks ? { mouth: [r1(box.left + box.w * mouth[0]), r1(box.top + box.h * mouth[1])] } : {}), flaps, ...(seg.mood ? { mood: seg.mood } : {}) });
  });
  const shadow = puppet.shadow === false ? '' : ' filter: drop-shadow(' + (puppet.shadow ?? '5px 9px 9px rgba(43, 33, 21, .30)') + ');';
  const css = '\n    /* Paper puppet presenter: cut-out poses in frame pixels (the camera does not move them). */\n'
    + '    .pup { position: absolute; z-index: 60; opacity: 0;' + shadow + ' }\n'
    + '    .pup-s { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }\n'
    + '    .pup-b, .pup-t { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }\n'
    + '    .pup-t, .pup-m { opacity: 0; }\n'
    + '    .pup-m { position: absolute; }\n';
  return { tags, steps, css, report, track, fps };
}
