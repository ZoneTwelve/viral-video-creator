/* One stage renderer for the HyperFrames composition and the local MP4 export. */
(() => {
  'use strict';
  const width = 1080;
  const height = 1920;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const lerp = (a, b, t) => a + (b - a) * t;
  const radians = degrees => degrees * Math.PI / 180;
  const poseDefaults = { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1 };
  // Stage formats. Without "format" a plan is the original portrait stage. "format": "landscape" is a 1920x1080
  // stage: captions default to the bottom centre and may be wider, the end card is centred on the wide frame, the
  // page turn sweeps the full width, and a product shot may show its recording in a framed window
  // (media.window: [x, y, width, height]) on the paper instead of filling the canvas.
  const formats = {
    portrait: { width, height, captionX: 530, captionY: 1518, captionWidth: 866, endCardY: 910 },
    landscape: { width: 1920, height: 1080, captionX: 960, captionY: 966, captionWidth: 1240, endCardY: 560 },
  };
  const geometry = plan => formats[plan?.format] ?? formats.portrait;

  function sampleMotion(frames = [], t) {
    let previous = { ...poseDefaults, at: 0 };
    for (const frame of frames) {
      const next = { ...previous, ...frame };
      if (t < next.at) {
        const mix = clamp((t - previous.at) / (next.at - previous.at), 0, 1);
        return Object.fromEntries(Object.keys(poseDefaults).map(key => [key, lerp(previous[key], next[key], mix)]));
      }
      previous = next;
    }
    return previous;
  }

  function cropImage(ctx, image, left, top, w, h) {
    if (!image?.width || !image?.height) return;
    const scale = Math.max(w / image.width, h / image.height);
    const fromW = w / scale;
    const fromH = h / scale;
    ctx.drawImage(image, (image.width - fromW) / 2, (image.height - fromH) / 2, fromW, fromH, left, top, w, h);
  }

  function shadow(ctx, amount = 1) {
    ctx.shadowColor = 'rgba(43, 33, 21, 0.29)';
    ctx.shadowBlur = 15 * amount;
    ctx.shadowOffsetX = 7 * amount;
    ctx.shadowOffsetY = 12 * amount;
  }

  function clearShadow(ctx) {
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
  }

  function rounded(ctx, x, y, w, h, radius, fill) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function font(ctx, weight, size) {
    ctx.font = `${weight} ${size}px "Paper Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
  }

  function fitFont(ctx, text, weight, size, max) {
    font(ctx, weight, size);
    const textWidth = ctx.measureText(text).width;
    if (textWidth > max) {
      size = Math.floor(size * max / textWidth);
      font(ctx, weight, size);
    }
    return size;
  }

  function drawProp(ctx, item, t, images, theme) {
    if (t < (item.from ?? 0) || t >= (item.until ?? Infinity)) return;
    const image = images[item.art];
    if (!image?.width) return;
    const w = item.w;
    const h = item.h ?? w * image.height / image.width;
    const movement = sampleMotion(item.motion, t - (item.from ?? 0));
    ctx.save();
    ctx.globalAlpha = movement.opacity;
    ctx.translate(item.x + movement.x, item.y + movement.y);
    ctx.rotate(radians((item.rotation ?? 0) + movement.rotation));
    ctx.scale(movement.scale, movement.scale);
    if (item.shadow !== false) shadow(ctx, 0.68);

    if (item.border) {
      rounded(ctx, -w / 2 - item.border, -h / 2 - item.border, w + 2 * item.border, h + 2 * item.border, 6, '#fffaf0');
      clearShadow(ctx);
    }
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
    clearShadow(ctx);
    if (item.text) {
      fitFont(ctx, item.text, 760, item.fontSize ?? 58, w * 0.83);
      ctx.fillStyle = theme.ink;
      ctx.textAlign = 'center';
      const [x, y] = item.textPosition ?? [0, 0.012];
      ctx.fillText(item.text, w * x, h * y);
    }
    ctx.restore();
  }

  // Size of a mouth cel inside the pose's mouth box (boxW x boxH, already in drawn pixels). level: 1 small, 2 open, 3 round.
  // 'stretch' (default, the original behaviour): the cel is drawn into the box whatever its own proportions, the small
  // one a little narrower and flatter. 'contain': the cel keeps its own proportions, at the largest size that fits
  // the box, times scale[level - 1] (same rule as templates/screen-share puppet.mouthFit).
  function mouthSize(piece, level, boxW, boxH, fit = 'stretch', scale) {
    if (fit === 'contain') {
      const k = Math.min(boxW / piece.width, boxH / piece.height) * (scale?.[level - 1] ?? 1);
      return [piece.width * k, piece.height * k];
    }
    return [boxW * (level === 1 ? 0.88 : 1), boxH * (level === 1 ? 0.76 : 1)];
  }

  function drawFigure(ctx, figure, t, localFrame, scene, plan, images) {
    const swap = (figure.frames ?? []).findLast(frame => frame.at <= t + 0.00001);
    const cel = { ...figure, ...swap };
    const pose = plan.poses[cel.pose];
    const level = scene.mouth[localFrame] ?? 0;
    const mouthFrame = pose.mouthFrames?.[level - 1];
    const blinking = (figure.blinks ?? []).some(at => t >= at && t < at + 0.13);
    const talking = !mouthFrame && level > 0 && pose.mouth && plan.mouthCels.length > 0;
    const blink = blinking && pose.blink && !talking && !mouthFrame;
    const source = images[mouthFrame ?? (blink ? pose.blink : talking ? (pose.talk ?? pose.art) : pose.art)];
    if (!source?.width) return;
    const movement = sampleMotion(figure.motion, t);
    const h = cel.headH && pose.headFraction ? cel.headH / pose.headFraction : cel.h;
    const w = h * source.width / source.height;
    const left = -w * (cel.anchor?.[0] ?? 0.5);
    const top = -h * (cel.anchor?.[1] ?? 1);
    ctx.save();
    ctx.globalAlpha = movement.opacity;
    ctx.translate(cel.x + movement.x, cel.y + movement.y);
    ctx.rotate(radians((cel.rotation ?? 0) + movement.rotation));
    ctx.scale(movement.scale, movement.scale);
    if (cel.shadow !== false) shadow(ctx);
    ctx.drawImage(source, left, top, w, h);
    clearShadow(ctx);

    if (talking) {
      const mouth = pose.mouth;
      const [u, v, widthFraction, heightFraction, angle = 0] = mouth;
      const piece = images[plan.mouthCels[Math.min(level, plan.mouthCels.length) - 1]];
      if (piece?.width) {
        const [mw, mh] = mouthSize(piece, level, w * widthFraction, h * heightFraction, plan.mouthFit, plan.mouthScale);
        ctx.translate(left + w * u, top + h * v);
        ctx.rotate(radians(angle));
        ctx.drawImage(piece, -mw / 2, -mh / 2, mw, mh);
      }
    }
    ctx.restore();
  }

  function drawCaption(ctx, scene, t, theme, stage = formats.portrait) {
    const cue = scene.captions.findLast(c => c.at <= t + 0.00001);
    if (!cue || t >= cue.until) return;
    const rows = cue.text.split('\n').map(row => row.split('*'));
    const text = rows.map(row => row.join(''));
    const x = scene.captionX;
    const y = scene.captionY;
    const maxW = Math.min(stage.captionWidth, 2 * Math.min(x - 42, stage.width - x - 42));
    const size = Math.min(...text.map(line => fitFont(ctx, line, 760, scene.captionSize, maxW - 62)));
    font(ctx, 760, size);
    const rowWidths = text.map(line => ctx.measureText(line).width);
    const boxWidth = Math.max(...rowWidths) + 57;
    const lineHeight = size * 1.18;
    const boxHeight = rows.length * lineHeight + 28;
    const left = x - boxWidth / 2;
    const top = y - boxHeight / 2;
    ctx.save();
    rounded(ctx, left + 3, top + 7, boxWidth, boxHeight, 19, 'rgba(26, 36, 34, 0.20)');
    rounded(ctx, left, top, boxWidth, boxHeight, 19, theme.captionPaper);
    ctx.strokeStyle = theme.ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    rows.forEach((parts, index) => {
      let cursor = x - rowWidths[index] / 2;
      const baseline = y + (index - (rows.length - 1) / 2) * lineHeight + 1;
      parts.forEach((piece, i) => {
        const w = ctx.measureText(piece).width;
        if (i % 2 && w) rounded(ctx, cursor - 2, baseline + size * 0.09, w + 4, size * 0.38, 4, theme.accent);
        ctx.fillStyle = theme.ink;
        ctx.fillText(piece, cursor, baseline);
        cursor += w;
      });
    });
    ctx.restore();
  }

  function drawLabel(ctx, theme, scene) {
    const label = theme.label;
    if (!label) return;
    const [x, y] = scene.labelAt ?? [60, 105];
    ctx.save();
    font(ctx, 630, 29);
    const w = ctx.measureText(label).width + 34;
    rounded(ctx, x, y, w, 51, 9, '#fffaf0');
    ctx.strokeStyle = '#c2b8a1';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#403a31';
    ctx.fillText(label, x + 17, y + 25);
    ctx.restore();
  }

  function drawEndCard(ctx, end, t, images, theme, stage = formats.portrait) {
    const move = sampleMotion([{ at: 0, scale: 0.95, y: 24 }, { at: 0.3, scale: 1, y: 0 }], t);
    ctx.save();
    ctx.translate(stage.width / 2, stage.endCardY + move.y);
    ctx.scale(move.scale, move.scale);
    const logo = images[end.logo];
    if (logo?.width) {
      const w = end.logoWidth ?? 158;
      const h = w * logo.height / logo.width;
      ctx.drawImage(logo, -w / 2, -99 - h, w, h);
    }
    fitFont(ctx, end.name, 780, 124, 880);
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.ink;
    ctx.fillText(end.name, 0, 0);
    if (end.url) {
      font(ctx, 560, 47);
      ctx.textAlign = 'center';
      ctx.fillText(end.url, 0, 115);
    }
    ctx.restore();
  }

  function drawTransition(ctx, scene, t, theme, stage = formats.portrait) {
    if (!scene.pageTurn || t >= scene.pageTurn) return;
    const { width, height } = stage;
    const x = width - (width + 250) * t / scene.pageTurn;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - 182, 0);
    ctx.lineTo(x + 82, height);
    ctx.lineTo(x + 210, height);
    ctx.lineTo(x - 55, 0);
    ctx.closePath();
    shadow(ctx, 0.55);
    ctx.fillStyle = theme.paper;
    ctx.fill();
    ctx.restore();
  }

  // Landscape product shot with media.window: the recording shows through a hole in the paper, inside a paper frame.
  function drawScreenWindow(ctx, [x, y, w, h]) {
    const border = 9;
    ctx.save();
    shadow(ctx, 0.8);
    rounded(ctx, x - border, y - border, w + 2 * border, h + 2 * border, 15, '#fffaf0');
    clearShadow(ctx);
    ctx.strokeStyle = '#c2b8a1';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.globalCompositeOperation = 'destination-out';
    rounded(ctx, x, y, w, h, 7, '#000');
    ctx.restore();
  }

  function draw(ctx, scene, local, plan, images) {
    const localFrame = Math.max(0, Math.floor((local + 0.00001) * plan.paperFps));
    const t = localFrame / plan.paperFps;
    const theme = plan.theme;
    const stage = geometry(plan);
    const { width, height } = stage;
    const screenWindow = scene.mode === 'product' && scene.media?.window;
    ctx.clearRect(0, 0, width, height);
    if (scene.mode !== 'product' || screenWindow) {
      ctx.fillStyle = theme.paper;
      ctx.fillRect(0, 0, width, height);
      cropImage(ctx, images[scene.background], 0, 0, width, height);
    }
    if (screenWindow) drawScreenWindow(ctx, screenWindow);
    if (scene.mode === 'end-card') {
      drawEndCard(ctx, scene, t, images, theme, stage);
    } else {
      for (const item of scene.props) {
        if (item.behind) drawProp(ctx, item, t, images, theme);
      }
      if (scene.figure) drawFigure(ctx, scene.figure, t, localFrame, scene, plan, images);
      for (const item of scene.props) {
        if (!item.behind) drawProp(ctx, item, t, images, theme);
      }
      drawTransition(ctx, scene, t, theme, stage);
      drawCaption(ctx, scene, t, theme, stage);
    }
    drawLabel(ctx, theme, scene);
  }

  const api = { draw, width, height, sampleMotion, mouthSize, formats, geometry };
  if (typeof module === 'object') module.exports = api;
  else globalThis.PaperStage = api;
})();
