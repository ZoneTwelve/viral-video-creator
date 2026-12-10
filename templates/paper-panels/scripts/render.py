#!/usr/bin/env python3
"""Paper-panels renderer: config-driven split-layout paper-puppet video.

Layout (1080x1920, 30 fps): product panel on top (1080x860), caption band
(1080x200), paper-puppet stage below (1080x860), then an end card.

Usage (run from templates/paper-panels):
  python3 scripts/render.py check                         # validate config + assets
  python3 scripts/render.py plan [--config X] [--out Y]   # timings -> work/plan.json
  python3 scripts/render.py stills --dir DIR [--phone]    # one still per scene
  python3 scripts/render.py render --output OUT.mp4       # full video

Config (template.json): scenes with say/voice(words)/panel/pose/captions,
a puppet set folder (poses.json + PNGs), theme, end card. Mouth open/close is
gated by forced-alignment word spans and graded by the loudness envelope;
caption cuts snap to word starts. Scenes without a words file fall back to
the envelope and say so in the plan.
"""
import argparse
import json
import random
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).parent.parent
W, H = 1080, 1920
FPS = 30
POSE_FPS = 12
PANEL_H, BAND_H = 860, 200
STAGE_Y, STAGE_H = 1060, 860
RATE = 48000

TAB_COLORS = ['#FFD84A', '#8FD3FF', '#FF9C8F', '#B9E88C', '#D3B5FF', '#FFC27A']


def fail(msg):
    raise SystemExit('paper-panels: ' + msg)


def run(cmd, **kw):
    p = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if p.returncode != 0:
        fail(f'{" ".join(cmd)} failed: {(p.stderr or "").strip()[-400:]}')
    return p


def resolve(rel, config_dir):
    if not rel or Path(rel).is_absolute():
        fail(f'asset path must be relative to the template: {rel}')
    p = (config_dir / rel).resolve()
    if p != config_dir and config_dir not in p.parents:
        fail(f'asset path leaves the template folder: {rel}')
    if not p.is_file():
        fail(f'asset is not a file: {rel}')
    return p


# ---------------------------------------------------------------- audio

def read_voice(path):
    """Decode to mono float32 at RATE via ffmpeg."""
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', str(path),
                          '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def trim_voice(pcm):
    window = RATE // 100
    n = len(pcm) // window
    if n == 0:
        fail('voice line is empty')
    rms = np.sqrt((pcm[:n * window].reshape(n, window) ** 2).mean(axis=1) + 1e-9)
    peak = rms.max()
    if peak < 0.001:
        fail('voice line is silent')
    gate = max(0.002, peak * 0.045)
    loud = np.where(rms > gate)[0]
    a = max(0, loud[0] - 6) * window
    b = min(len(pcm), (loud[-1] + 10) * window)
    return a / RATE, b / RATE


def envelope(pcm):
    per = RATE // FPS
    n = len(pcm) // per
    rms = np.sqrt((pcm[:n * per].reshape(n, per) ** 2).mean(axis=1) + 1e-9)
    scale = np.percentile(rms, 97) or 1.0
    return np.clip(rms / scale, 0, 1)


# ---------------------------------------------------------------- plan

def norm_text(s):
    import re
    import unicodedata
    return re.sub(r'[^\w]', '', unicodedata.normalize('NFKC', s).lower())


def load_words(path):
    try:
        marks = json.loads(Path(path).read_text(encoding='utf-8'))
    except (OSError, ValueError) as e:
        fail(f'cannot read words file {path}: {e}')
    if (not isinstance(marks, list) or not marks or
            any(not isinstance(m.get('text'), str) or not np.isfinite(m.get('start', np.nan)) or
                not np.isfinite(m.get('end', np.nan)) or m['end'] < m['start'] or m['start'] < 0
                for m in marks)):
        fail(f'{path}: needs entries with text, start, end')
    # Keep zero-length marks (the aligner could not place them): they never match
    # a frame (start <= t < end is empty) but keep word indices stable for captions.
    return marks


def parse_caption(text):
    import re
    runs = []
    for line in text.split('\n'):
        parts = [p for p in re.split(r'(\{[^}]*\}|\[[^\]]*\])', line) if p != '']
        row = []
        for p in parts:
            if p.startswith('{') and p.endswith('}'):
                row.append((p[1:-1], 'y'))
            elif p.startswith('[') and p.endswith(']'):
                row.append((p[1:-1], 'r'))
            else:
                row.append((p, ''))
        runs.append(row)
    if len(runs) > 2:
        fail(f'caption has more than two lines: {text[:40]}')
    return runs


def mouth_track(nframes, lead, trim_in, words, env):
    """Per-frame mouth: 0 shut, 1 half, 2 open. Alignment gates, envelope grades."""
    track = []
    for i in range(nframes):
        t = (i + 0.5) / FPS
        level = env[min(i, len(env) - 1)] if len(env) else 0.0
        if words is not None:
            tw = t - lead + trim_in
            span = next((m for m in words if m['start'] <= tw < m['end']), None)
            if span is None:
                track.append(0)
                continue
        if level < 0.12:
            track.append(0)
        elif level < 0.38:
            track.append(1)
        else:
            track.append(2)
    return track


def auto_blinks(seed, start, end):
    rng = random.Random(seed)
    out, t = [], start + 0.8 + rng.random() * 0.6
    while t < end - 0.25:
        out.append(round(t, 3))
        t += 2.2 + rng.random() * 1.6
    return out


def plan_scene(scene, config_dir, pos):
    sid = scene.get('id', f'scene{pos}')
    v = scene.get('voice') or {}
    panel = scene.get('panel') or {}
    if panel.get('kind') not in ('tabs', 'media', 'plate'):
        fail(f'{sid}: panel.kind must be tabs, media or plate')
    if 'pose' in scene and scene['pose'] not in POSES:
        fail(f'{sid}: unknown pose {scene["pose"]}')
    for fr in scene.get('frames', []):
        if fr.get('pose', scene.get('pose')) not in POSES:
            fail(f'{sid}: unknown pose in frames: {fr.get("pose")}')
    for pr in scene.get('props', []):
        if pr.get('kind') not in ('laptop', 'mug'):
            fail(f'{sid}: unknown prop {pr.get("kind")}')

    lead, tail = scene.get('lead', 0.25), scene.get('tail', 0.4)
    words, pcm, trim_in, trim_out, env = None, None, 0.0, 0.0, np.zeros(1)
    timing = 'silent'
    if v.get('src'):
        pcm = read_voice(resolve(v['src'], config_dir))
        trim_in, trim_out = trim_voice(pcm)
        pcm = pcm[int(trim_in * RATE):int(trim_out * RATE)]
        env = envelope(pcm)
        vlen = len(pcm) / RATE
        if v.get('words'):
            words = load_words(resolve(v['words'], config_dir))
            if scene.get('say') and norm_text(''.join(m['text'] for m in words)) != norm_text(scene['say']):
                print(f'  warn {sid}: words text differs from say (stale alignment?)', file=sys.stderr)
            timing = 'alignment'
        else:
            print(f'  warn {sid}: no words file, mouth falls back to loudness', file=sys.stderr)
            timing = 'envelope'
        seconds = lead + vlen + tail
    else:
        seconds = scene.get('seconds')
        if not seconds or seconds <= 0:
            fail(f'{sid}: silent scene needs seconds')
    nframes = round(seconds * FPS)
    seconds = nframes / FPS

    to_scene = lambda tw: tw - trim_in + lead
    cues = []
    raw = scene.get('captions', [])
    if raw and any('at' in c or 'word' in c for c in raw) and any('at' not in c and 'word' not in c for c in raw):
        fail(f'{sid}: give every caption an at/word, or none')
    if raw and all('at' not in c and 'word' not in c for c in raw):
        total = sum(len(c['text']) + 2 for c in raw)
        span = (lead, lead + (len(pcm) / RATE if pcm is not None else seconds))
        cursor = span[0]
        for c in raw:
            at = cursor
            cursor += (span[1] - span[0]) * (len(c['text']) + 2) / total
            cues.append({**c, 'at': round(at, 3)})
    else:
        for c in raw:
            if 'word' in c:
                if words is None:
                    fail(f'{sid}: caption word ref needs a words file')
                if not 0 <= c['word'] < len(words):
                    fail(f'{sid}: caption word {c["word"]} out of range')
                cues.append({**c, 'at': round(max(0.0, to_scene(words[c['word']]['start'])), 3)})
            else:
                cues.append(dict(c))
    for i, c in enumerate(cues):
        c['until'] = c.get('until', cues[i + 1]['at'] if i + 1 < len(cues) else seconds)
        if not (0 <= c['at'] < c['until'] <= seconds + 0.001):
            fail(f'{sid}: caption {i} times out of range')
        if i and c['at'] <= cues[i - 1]['at']:
            fail(f'{sid}: captions out of order')
        parse_caption(c['text'])

    blinks = scene.get('blinks', 'speech' if pcm is not None else False)
    if blinks == 'speech' and pcm is not None:
        blinks = auto_blinks(abs(hash(sid)) % 99991, lead, lead + len(pcm) / RATE)
    elif blinks is True:
        blinks = auto_blinks(abs(hash(sid)) % 99991, 0.8, seconds)
    elif blinks is False:
        blinks = []

    return {'id': sid, 'seconds': seconds, 'nframes': nframes, 'lead': lead,
            'pcm': pcm, 'trim_in': trim_in, 'words': words, 'env': env,
            'mouthTiming': timing,
            'mouth': mouth_track(nframes, lead, trim_in, words, env),
            'captions': cues, 'blinks': blinks, 'scene': scene}


# ---------------------------------------------------------------- drawing

FONTS = {}
FONT_PATH = None


def font(size):
    if size not in FONTS:
        FONTS[size] = ImageFont.truetype(str(FONT_PATH), size)
    return FONTS[size]


def text_w(draw, s, f):
    b = draw.textbbox((0, 0), s, font=f)
    return b[2] - b[0]


def fit_font(draw, plain_lines, size, max_w):
    while size > 20:
        f = font(size)
        if all(text_w(draw, ln, f) <= max_w for ln in plain_lines):
            return f, size
        size -= 2
    return font(20), 20


def draw_tabs(draw, panel, theme):
    draw.rectangle([0, 0, W, PANEL_H], fill=theme['paper'])
    m = 28
    draw.rounded_rectangle([m, m, W - m, PANEL_H - m], radius=36, fill=(255, 255, 255),
                           outline=(25, 25, 32), width=6)
    draw.rounded_rectangle([m + 6, m + 6, W - m - 6, m + 96], radius=30, fill=(28, 33, 48))
    draw.rectangle([m + 6, m + 70, W - m - 6, m + 96], fill=(28, 33, 48))
    for i, c in enumerate([(255, 95, 87), (254, 188, 46), (40, 200, 64)]):
        draw.ellipse([m + 34 + i * 44, m + 34, m + 62 + i * 44, m + 62], fill=c)
    if panel.get('chip'):
        f = font(38)
        tw = text_w(draw, panel['chip'], f)
        x0 = m + 190
        draw.rounded_rectangle([x0, m + 24, x0 + tw + 44, m + 72], radius=12, fill=theme['yellow'])
        draw.text((x0 + 22, m + 48), panel['chip'], font=f, fill=(25, 25, 30), anchor='lm')
    x = m + 40
    for k, tab in enumerate(panel.get('tabs', [])):
        f = font(40)
        tw = text_w(draw, tab, f)
        wbox = tw + 120
        if x + wbox > W - m - 40:
            break
        y0 = m + 122
        draw.rounded_rectangle([x, y0, x + wbox, y0 + 76], radius=18,
                               fill=TAB_COLORS[k % len(TAB_COLORS)], outline=(25, 25, 32), width=4)
        draw.ellipse([x + 22, y0 + 26, x + 46, y0 + 50], fill=(60, 60, 66))
        draw.text((x + 58, y0 + 38), tab, font=f, fill=(25, 25, 30), anchor='lm')
        draw.text((x + wbox - 30, y0 + 38), '×', font=f, fill=(60, 60, 66), anchor='mm')
        x += wbox + 22
    y = m + 260
    for wfrac in (0.52, 0.74, 0.38):
        draw.rounded_rectangle([m + 60, y, m + 60 + int((W - 2 * m - 200) * wfrac), y + 30],
                               radius=15, fill=(214, 210, 198))
        y += 58
    draw.rounded_rectangle([m + 60, PANEL_H - m - 110, W - m - 80, PANEL_H - m - 40],
                           radius=35, outline=(25, 25, 32), width=5)


def cover_fit(img, w, h):
    s = max(w / img.width, h / img.height)
    return img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)


def draw_chip(draw, text, theme):
    f = font(38)
    tw = text_w(draw, text, f)
    draw.rounded_rectangle([26, 26, 26 + tw + 48, 26 + 62], radius=14, fill=theme['yellow'],
                           outline=(25, 25, 32), width=4)
    draw.text((50, 57), text, font=f, fill=(25, 25, 30), anchor='lm')


def draw_media(draw, base, panel, theme, config_dir, frame_img=None):
    if frame_img is not None:
        img = frame_img
    else:
        src = resolve(panel['media'], config_dir)
        img = Image.open(src).convert('RGB')
    big = cover_fit(img, W, PANEL_H)
    base.paste(big.crop(((big.width - W) // 2, (big.height - PANEL_H) // 2,
                         (big.width + W) // 2, (big.height + PANEL_H) // 2)), (0, 0))
    if panel.get('chip'):
        draw_chip(draw, panel['chip'], theme)


def draw_plate(draw, base, panel, theme, config_dir):
    draw.rectangle([0, 0, W, PANEL_H], fill=(237, 241, 247))
    if panel.get('media'):
        logo = Image.open(resolve(panel['media'], config_dir)).convert('RGBA')
        s = min(420 / logo.width, 300 / logo.height)
        logo = logo.resize((round(logo.width * s), round(logo.height * s)), Image.LANCZOS)
        base.paste(logo, ((W - logo.width) // 2, 150), logo)
    f = font(44)
    role = panel.get('role', '')
    if role:
        tw = text_w(draw, role, f)
        draw.rounded_rectangle([(W - tw - 60) / 2, 500, (W + tw + 60) / 2, 566], radius=10,
                               fill=(27, 58, 120))
        draw.text((W / 2, 533), role, font=f, fill=(255, 255, 255), anchor='mm')
    f2 = font(76)
    name = panel.get('name', '')
    if name:
        tw = text_w(draw, name, f2)
        draw.rounded_rectangle([(W - tw - 90) / 2, 590, (W + tw + 90) / 2, 706], radius=10,
                               fill=(20, 20, 26))
        draw.text((W / 2, 648), name, font=f2, fill=(255, 255, 255), anchor='mm')


def draw_caption(draw, cue, theme):
    draw.rectangle([0, 0, W, BAND_H], fill=theme['band'])
    draw.rectangle([0, 0, W, 6], fill=(23, 32, 70))
    draw.rectangle([0, BAND_H - 6, W, BAND_H], fill=(5, 8, 20))
    if cue is None:
        return
    runs = parse_caption(cue['text'])
    plain = [''.join(p for p, _ in row) for row in runs]
    f, size = fit_font(draw, plain, 68, W - 64)
    lh = size * 1.24
    y0 = BAND_H / 2 - lh * (len(runs) - 1) / 2
    colors = {'': (255, 255, 255), 'y': theme['yellow'], 'r': theme['red']}
    for i, row in enumerate(runs):
        total = sum(text_w(draw, p, f) for p, _ in row)
        x = (W - total) / 2
        for piece, tone in row:
            draw.text((x, y0 + i * lh), piece, font=f, fill=colors[tone],
                      stroke_width=3, stroke_fill=(0, 0, 0), anchor='la')
            x += text_w(draw, piece, f)


STAGE_BG = None


def stage_bg(theme):
    global STAGE_BG
    if STAGE_BG is None:
        rng = np.random.default_rng(7)
        paper = np.array([int(theme['paper'][i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)
        base = np.full((STAGE_H, W, 3), paper, dtype=np.float32)
        base += rng.normal(0, 5.5, (STAGE_H, W, 1)).astype(np.float32)
        yy, xx = np.mgrid[0:STAGE_H, 0:W].astype(np.float32)
        base -= (((xx / W - 0.5) ** 2 + (yy / STAGE_H - 0.5) ** 2) * 46)[:, :, None]
        img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
        d = ImageDraw.Draw(img)
        desk_y = int(STAGE_H * 0.815)
        desk = tuple(int(theme['desk'][i:i + 2], 16) for i in (1, 3, 5))
        d.rectangle([0, desk_y, W, STAGE_H], fill=desk)
        d.rectangle([0, desk_y, W, desk_y + 10], fill=tuple(max(0, c - 26) for c in desk))
        sh = Image.new('L', (W, STAGE_H), 0)
        ImageDraw.Draw(sh).ellipse([W // 2 - 250, desk_y + 55, W // 2 + 250, desk_y + 125], fill=90)
        img.paste(Image.new('RGB', (W, STAGE_H), (60, 45, 30)), (0, 0),
                  sh.filter(ImageFilter.GaussianBlur(22)))
        STAGE_BG = img
    return STAGE_BG.copy()


_CARD_CACHE = {}
_PROP_CACHE = {}


def paper_card(text):
    if text in _CARD_CACHE:
        return _CARD_CACHE[text]
    f = font(54)
    probe = ImageDraw.Draw(Image.new('RGB', (8, 8)))
    tw = text_w(probe, text, f)
    w = min(470, tw + 80)
    card = Image.new('RGBA', (w + 30, 128), (0, 0, 0, 0))
    d = ImageDraw.Draw(card)
    d.rounded_rectangle([12, 8, w + 18, 118], radius=26, fill=(255, 255, 255, 235),
                        outline=(30, 30, 36), width=5)
    d.rounded_rectangle([w // 2 - 50, 2, w // 2 + 50, 30], radius=4, fill=(255, 232, 130, 230))
    d.text((w // 2 + 15, 63), text, font=f, fill=(25, 25, 30), anchor='mm')
    out = card.rotate(-3, expand=True, resample=Image.BICUBIC)
    _CARD_CACHE[text] = out
    return out


def paper_laptop():
    if 'laptop' in _PROP_CACHE:
        return _PROP_CACHE['laptop']
    lap = Image.new('RGBA', (465, 315), (0, 0, 0, 0))
    d = ImageDraw.Draw(lap)
    d.rounded_rectangle([45, 15, 420, 255], radius=20, fill=(42, 46, 58),
                        outline=(255, 255, 255), width=6)
    d.rounded_rectangle([68, 38, 398, 232], radius=9, fill=(38, 52, 92))
    d.rectangle([98, 69, 315, 92], fill=(255, 232, 90))
    for i, wdt in enumerate((270, 225, 248)):
        d.rectangle([98, 112 + i * 33, 98 + wdt, 128 + i * 33], fill=(150, 180, 235))
    d.rounded_rectangle([15, 255, 450, 279], radius=11, fill=(70, 74, 88),
                        outline=(255, 255, 255), width=5)
    _PROP_CACHE['laptop'] = lap
    return lap


def paper_mug():
    if 'mug' in _PROP_CACHE:
        return _PROP_CACHE['mug']
    mug = Image.new('RGBA', (225, 255), (0, 0, 0, 0))
    d = ImageDraw.Draw(mug)
    d.arc([45, 15, 112, 68], start=200, end=340, fill=(150, 150, 155), width=8)
    d.arc([112, 8, 180, 60], start=200, end=340, fill=(150, 150, 155), width=8)
    d.rounded_rectangle([30, 75, 165, 225], radius=23, fill=(214, 88, 70),
                        outline=(255, 255, 255), width=6)
    d.arc([158, 112, 210, 180], start=270, end=90, fill=(214, 88, 70), width=18)
    _PROP_CACHE['mug'] = mug
    return mug


def draw_label(draw, theme):
    if not theme.get('badge'):
        return
    f = font(29)
    tw = text_w(draw, theme['badge'], f)
    draw.rounded_rectangle([60, 105, 60 + tw + 34, 156], radius=9, fill=(255, 250, 240),
                           outline=(194, 184, 161), width=2)
    draw.text((77, 130), theme['badge'], font=f, fill=(64, 58, 49), anchor='lm')


# ---------------------------------------------------------------- puppet set

SET = {}
POSES = {}
SET_DIR = None
_NATIVE = {}


def load_set(config_dir, rel):
    global SET, POSES, SET_DIR
    SET_DIR = (config_dir / rel).resolve()
    manifest = json.loads((SET_DIR / 'poses.json').read_text(encoding='utf-8'))
    SET, POSES = manifest, manifest['poses']
    for name, pose in POSES.items():
        if not (SET_DIR / pose['art']).is_file():
            fail(f'pose {name}: missing art {pose["art"]}')


def skin_of(img, box):
    iw, ih = img.size
    arr = np.asarray(img.crop((box[0] * iw, box[1] * ih, box[2] * iw, box[3] * ih)))
    if arr.shape[2] == 4:
        arr = arr[:, :, :3]
    return tuple(int(v) for v in np.median(arr.reshape(-1, 3), axis=0))


def patch(img, box, color, feather=9):
    x0, y0, x1, y1 = (round(v) for v in box)
    m = Image.new('L', (x1 - x0 + feather * 2, y1 - y0 + feather * 2), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([feather, feather, m.width - feather, m.height - feather],
                        radius=feather + 6, fill=255)
    m = m.filter(ImageFilter.GaussianBlur(feather / 2))
    img.paste(Image.new('RGB', m.size, color), (x0 - feather, y0 - feather), m)


def draw_mouth(img, pose, state):
    if state == 0:
        return
    iw, ih = img.size
    u0, v0, u1, v1 = pose['mouth']
    box = (u0 * iw, v0 * ih, u1 * iw, v1 * ih)
    patch(img, (box[0] - 6, box[1] - 6, box[2] + 6, box[3] + 6), skin_of(img, pose['skin']))
    d = ImageDraw.Draw(img)
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    w, h = box[2] - box[0], box[3] - box[1]
    inner = (121, 48, 44)
    if state == 1:
        d.rounded_rectangle([cx - 0.30 * w, cy - 0.19 * h, cx + 0.30 * w, cy + 0.19 * h],
                            radius=max(4, round(0.10 * h)), fill=inner)
        d.line([cx - 0.30 * w, cy, cx + 0.30 * w, cy], fill=(255, 255, 255),
               width=max(2, round(0.06 * h)))
    else:
        d.ellipse([cx - 0.34 * w, cy - 0.42 * h, cx + 0.34 * w, cy + 0.55 * h], fill=inner)
        d.rounded_rectangle([cx - 0.29 * w, cy - 0.42 * h, cx + 0.29 * w, cy - 0.17 * h],
                            radius=max(3, round(0.08 * h)), fill=(250, 246, 238))
        d.ellipse([cx - 0.20 * w, cy + 0.10 * h, cx + 0.20 * w, cy + 0.52 * h], fill=(196, 96, 88))


def draw_blink(img, pose):
    iw, ih = img.size
    ehu, ehv = pose.get('eyeHalf', SET.get('eyeHalf', [0.0324, 0.0223]))
    for u, v in pose['eyes']:
        cx, cy = u * iw, v * ih
        patch(img, (cx - ehu * iw, cy - ehv * ih, cx + ehu * iw, cy + ehv * ih),
              skin_of(img, pose['skin']), feather=7)
        d = ImageDraw.Draw(img)
        d.arc([cx - 0.029 * iw, cy - 0.0193 * ih, cx + 0.029 * iw, cy + 0.0193 * ih],
              start=18, end=162, fill=(45, 32, 30), width=max(4, round(0.0061 * iw)))


def native(pose_name, mouth, blink):
    key = (pose_name, mouth, blink and POSES[pose_name].get('blink', True))
    if key not in _NATIVE:
        img = Image.open(SET_DIR / POSES[pose_name]['art']).convert('RGBA')
        rgb = img.convert('RGB')
        draw_mouth(rgb, POSES[pose_name], mouth)
        if key[2]:
            draw_blink(rgb, POSES[pose_name])
        _NATIVE[key] = Image.merge('RGBA', (*rgb.split(), img.getchannel('A')))
    return _NATIVE[key]


def figure_at(scene_cfg, pose_t):
    fig = {'pose': scene_cfg.get('pose', 'neutral'), 'scale': 1.0,
           'x': SET.get('centerX', 540), 'y': SET.get('bottom', 1905),
           **scene_cfg.get('figure', {})}
    for fr in scene_cfg.get('frames', []):
        if pose_t >= fr['at'] - 1e-6:
            fig.update({k: v for k, v in fr.items() if k != 'at'})
    return fig


# ---------------------------------------------------------------- frames

_SCALED = {}


def scaled_puppet(pose_name, mouth, blink, scale, tilt=0.0):
    key = (pose_name, mouth, blink, round(scale, 4), round(tilt, 2))
    if key not in _SCALED:
        img = native(pose_name, mouth, blink)
        w = round(img.width * SET.get('scale', 0.64) * scale)
        h = round(img.height * SET.get('scale', 0.64) * scale)
        small = img.resize((w, h), Image.LANCZOS)
        if abs(tilt) > 0.05:
            small = small.rotate(tilt, resample=Image.BICUBIC, center=(w / 2, h * 0.75))
        _SCALED[key] = small
    return _SCALED[key]


_PANEL_CACHE = {}
_BAND_CACHE = {}


def static_panel(plan, entry):
    sid = entry['id']
    if sid not in _PANEL_CACHE:
        panel = Image.new('RGB', (W, PANEL_H), (255, 255, 255))
        pdraw = ImageDraw.Draw(panel)
        kind = entry['scene']['panel']['kind']
        if kind == 'tabs':
            draw_tabs(pdraw, entry['scene']['panel'], plan['theme'])
        elif kind == 'media':
            draw_media(pdraw, panel, entry['scene']['panel'], plan['theme'], plan['config_dir'])
        else:
            draw_plate(pdraw, panel, entry['scene']['panel'], plan['theme'], plan['config_dir'])
        _PANEL_CACHE[sid] = panel
    return _PANEL_CACHE[sid]


def band_for(plan, entry, idx):
    key = (entry['id'], idx)
    if key not in _BAND_CACHE:
        band = Image.new('RGB', (W, BAND_H), plan['theme']['band'])
        cue = entry['captions'][idx] if idx >= 0 else None
        draw_caption(ImageDraw.Draw(band), cue, plan['theme'])
        _BAND_CACHE[key] = band
    return _BAND_CACHE[key]


def render_frame(plan, entry, t, video_frames=None):
    scene_cfg, theme = entry['scene'], plan['theme']
    pose_t = int(t * POSE_FPS) / POSE_FPS
    pose = int(pose_t * POSE_FPS)
    rng = random.Random(pose * 7919 + entry['seed'])
    frame = Image.new('RGB', (W, H), theme['band'])

    if video_frames is not None:
        panel = Image.new('RGB', (W, PANEL_H), (255, 255, 255))
        fr = video_frames[min(int(t * FPS), len(video_frames) - 1)]
        draw_media(ImageDraw.Draw(panel), panel, scene_cfg['panel'], theme, plan['config_dir'], fr)
        frame.paste(panel, (0, 0))
    else:
        frame.paste(static_panel(plan, entry), (0, 0))

    idx = next((i for i in reversed(range(len(entry['captions'])))
                if entry['captions'][i]['at'] <= t + 1e-6 and t < entry['captions'][i]['until']), -1)
    frame.paste(band_for(plan, entry, idx), (0, PANEL_H))

    stage = stage_bg(theme)
    fig = figure_at(scene_cfg, pose_t)
    fi = min(int(t * FPS), entry['nframes'] - 1)
    mouth = entry['mouth'][fi]
    blink = any(abs(pose_t - b) < 1 / POSE_FPS for b in entry['blinks'])
    env = entry['env']
    level = env[min(int(t * FPS), len(env) - 1)] if len(env) > 1 else 0
    tilt = round((fig.get('tilt', 0) + rng.uniform(-1.1, 1.1)) * 2) / 2
    puppet = scaled_puppet(fig['pose'], mouth, blink, fig['scale'], tilt)
    dx = rng.randint(-2, 2)
    dy = rng.randint(-2, 2) - int(level * 9)
    # fig x/y are frame coords of the puppet's bottom-centre; it may overflow
    # the stage upward (the ending close-up relies on this).
    x = fig['x'] - puppet.width / 2 + dx
    y = fig['y'] - puppet.height + dy
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    layer.paste(stage, (0, STAGE_Y))
    layer.paste(puppet, (round(x), round(y)), puppet)
    # Cards and desk props sit in front: the laptop is on the desk between
    # the viewer and her, like the v2 composition.
    if scene_cfg.get('card') and pose_t >= 0.15:
        card = paper_card(scene_cfg['card'])
        slide = min(1.0, (pose_t - 0.15) / 0.35)
        ease = 1 - (1 - slide) ** 3
        xx = W + 40 - (W + 40 - (W - card.width - 40)) * ease
        yy = 30
        if pose_t > entry['seconds'] - 0.22:
            yy += (pose_t - (entry['seconds'] - 0.22)) / 0.22 * 600
        layer.paste(card, (round(xx), round(STAGE_Y + yy)), card)
    for pr in scene_cfg.get('props', []):
        if pose_t < pr.get('from', 0):
            continue
        prop = paper_laptop() if pr['kind'] == 'laptop' else paper_mug()
        rise = min(1.0, (pose_t - pr.get('from', 0)) / 0.4)
        ease = 1 - (1 - rise) ** 3
        if pr['kind'] == 'laptop':
            layer.paste(prop, (round((W - prop.width) / 2 + 200),
                               round(STAGE_Y + STAGE_H - prop.height * ease + 25)), prop)
        else:
            layer.paste(prop, (round(50 - 300 * (1 - ease)),
                               round(STAGE_Y + STAGE_H - prop.height - 45)), prop)
    frame = Image.alpha_composite(frame.convert('RGBA'), layer).convert('RGB')

    draw_label(ImageDraw.Draw(frame), theme)
    return frame


def render_end(plan, t):
    end = plan['config']['endCard']
    frame = Image.new('RGB', (W, H), (8, 8, 12))
    d = ImageDraw.Draw(frame)
    k = min(1.0, t / 0.3)
    ease = 1 - (1 - k) ** 3
    pw, ph = round(760 * (0.9 + 0.1 * ease)), round(210 * (0.9 + 0.1 * ease))
    x0, y0 = (W - pw) / 2, 900 - ph / 2 + 24 * (1 - ease)
    glow = Image.new('RGB', (W, H), (8, 8, 12))
    gd = ImageDraw.Draw(glow)
    gd.rounded_rectangle([x0, y0, x0 + pw, y0 + ph], radius=ph // 2, outline=(59, 130, 246), width=10)
    frame = Image.blend(frame, glow, 0.35)
    d = ImageDraw.Draw(frame)
    d.rounded_rectangle([x0, y0, x0 + pw, y0 + ph], radius=ph // 2, fill=(16, 18, 30),
                        outline=(255, 255, 255), width=5)
    f = font(92)
    d.text((W / 2, 900 - 22 + 24 * (1 - ease)), end.get('title', ''), font=f,
           fill=(255, 255, 255), anchor='mm')
    if end.get('name'):
        f2 = font(52)
        d.text((W / 2, 900 + 52 + 24 * (1 - ease)), end['name'], font=f2,
               fill=(180, 190, 210), anchor='mm')
    draw_label(ImageDraw.Draw(frame), plan['theme'])
    return frame


# ---------------------------------------------------------------- build / render

def extract_video_frames(src, seconds, tmpdir):
    n = round(seconds * FPS)
    out = tmpdir / 'vf-%04d.png'
    run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', str(src), '-vf',
         f'fps={FPS},scale=1080:860:force_original_aspect_ratio=increase,crop=1080:860',
         '-frames:v', str(n), str(out)])
    return [Image.open(tmpdir / f'vf-{i + 1:04d}.png').convert('RGB') for i in range(n)]


def build_plan(config_path):
    global FONT_PATH
    config_path = Path(config_path)
    config_dir = ROOT
    config = json.loads(config_path.read_text(encoding='utf-8'))
    if not config.get('scenes'):
        fail('config needs at least one scene')
    FONT_PATH = resolve(config.get('font', 'assets/fonts/NotoSansTC.ttf'), config_dir)
    load_set(config_dir, config.get('puppetSet', 'assets/example/puppet'))
    theme = {'paper': '#E9DCC5', 'desk': '#B09476', 'band': '#0B1535', 'yellow': '#FFE81A',
             'red': '#FF2D2D', 'cream': '#F7E7A6', 'badge': '', **config.get('theme', {})}
    entries, cursor = [], 0.0
    for i, scene in enumerate(config['scenes']):
        entry = plan_scene(scene, config_dir, i)
        entry['start'] = cursor
        entry['seed'] = abs(hash(entry['id'])) % 100000
        cursor += entry['seconds']
        entries.append(entry)
    end = config.get('endCard', {})
    end_seconds = float(end.get('seconds', 2))
    return {'config': config, 'config_dir': config_dir, 'theme': theme, 'entries': entries,
            'body': cursor, 'end_seconds': end_seconds, 'duration': cursor + end_seconds}


def plan_json(plan):
    return {'duration': round(plan['duration'], 3), 'body': round(plan['body'], 3),
            'scenes': [{'id': e['id'], 'start': round(e['start'], 3), 'seconds': round(e['seconds'], 3),
                        'mouthTiming': e['mouthTiming'], 'mouth': e['mouth'],
                        'captions': [{'at': c['at'], 'until': round(c['until'], 3), 'text': c['text']}
                                     for c in e['captions']],
                        'blinks': e['blinks']} for e in plan['entries']]}


def write_mix(plan, output):
    mix = np.zeros(round(plan['duration'] * RATE), dtype=np.float32)
    for e in plan['entries']:
        if e['pcm'] is None:
            continue
        at = round((e['start'] + e['lead']) * RATE)
        clip = e['pcm'].copy()
        fade = min(400, len(clip) // 4)
        ramp = np.linspace(0, 1, fade, dtype=np.float32)
        clip[:fade] *= ramp
        clip[-fade:] *= ramp[::-1]
        mix[at:at + len(clip)] += clip
    tmp = output.parent / (output.stem + '.f32')
    tmp.write_bytes(mix.tobytes())
    target = 'loudnorm=I=-16:TP=-1.5:LRA=11'
    filt = ''
    if np.abs(mix).max() > 1e-4:
        r = run(['ffmpeg', '-hide_banner', '-nostats', '-nostdin', '-f', 'f32le', '-ar', str(RATE),
                 '-ac', '1', '-i', str(tmp), '-af', target + ':print_format=json', '-f', 'null', '-'])
        m = r.stderr[r.stderr.find('{'):r.stderr.rfind('}') + 1]
        try:
            ms = json.loads(m)
            filt = ':'.join([target, 'linear=true', f"measured_I={ms['input_i']}",
                             f"measured_TP={ms['input_tp']}", f"measured_LRA={ms['input_lra']}",
                             f"measured_thresh={ms['input_thresh']}", f"offset={ms['target_offset']}"])
        except (ValueError, KeyError):
            fail('ffmpeg did not return loudness measurements')
    args = ['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1',
            '-i', str(tmp)]
    if filt:
        args += ['-af', filt]
    args += ['-ar', str(RATE), '-ac', '1', '-c:a', 'pcm_s16le', str(output)]
    run(args)
    tmp.unlink()


def cmd_render(plan, output):
    import tempfile
    output = Path(output)
    if output.exists():
        fail(f'choose a new output path: {output}')
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='paper-panels-') as td:
        tmp = Path(td)
        silent = tmp / 'silent.mp4'
        cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
               '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264',
               '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
               '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
               str(silent)]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        try:
            for e in plan['entries']:
                vf = None
                media = e['scene']['panel'].get('media', '')
                if e['scene']['panel']['kind'] == 'media' and media.lower().endswith(('.mp4', '.mov', '.m4v', '.webm')):
                    vf = extract_video_frames(resolve(media, plan['config_dir']), e['seconds'], tmp)
                for i in range(e['nframes']):
                    proc.stdin.write(render_frame(plan, e, i / FPS, vf).tobytes())
                print(f'  {e["id"]} {e["seconds"]:.2f}s', flush=True)
            for i in range(round(plan['end_seconds'] * FPS)):
                proc.stdin.write(render_end(plan, i / FPS).tobytes())
            proc.stdin.close()
            if proc.wait() != 0:
                fail('ffmpeg encode failed')
        finally:
            if proc.poll() is None:
                proc.kill()
        mix = tmp / 'mix.wav'
        write_mix(plan, mix)
        run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', str(silent), '-i', str(mix),
             '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
             '-ar', '48000', '-movflags', '+faststart', str(output)])
    print(output)


def cmd_stills(plan, folder, phone=False):
    import tempfile
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='paper-stills-') as td:
        tmp = Path(td)
        for e in plan['entries']:
            vf = None
            media = e['scene']['panel'].get('media', '')
            if e['scene']['panel']['kind'] == 'media' and media.lower().endswith(('.mp4', '.mov', '.m4v', '.webm')):
                vf = extract_video_frames(resolve(media, plan['config_dir']), e['seconds'], tmp)
            at = min(e['scene'].get('previewAt', e['seconds'] * 0.55), e['seconds'] - 0.04)
            still = render_frame(plan, e, max(0.0, at), vf)
            still.save(folder / f"{e['id']}.png")
            if phone:
                still.resize((390, 693), Image.LANCZOS).save(folder / f"{e['id']}-phone.png")
        end = render_end(plan, 1.0)
        end.save(folder / 'end-card.png')
        if phone:
            end.resize((390, 693), Image.LANCZOS).save(folder / 'end-card-phone.png')
    print(f'stills -> {folder}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('cmd', choices=['check', 'plan', 'stills', 'render'])
    ap.add_argument('--config', default=str(ROOT / 'template.json'))
    ap.add_argument('--out', default=None)
    ap.add_argument('--dir', default=None)
    ap.add_argument('--output', default=None)
    ap.add_argument('--phone', action='store_true')
    args = ap.parse_args()
    plan = build_plan(args.config)
    print(f"paper-panels · {plan['duration']:.2f}s body {plan['body']:.2f}s · "
          f"{len(plan['entries'])} scenes · " +
          ', '.join(f"{e['id']}:{e['mouthTiming'][0]}" for e in plan['entries']))
    if args.cmd == 'check':
        return
    if args.cmd == 'plan':
        out = Path(args.out or (ROOT / 'work/plan.json'))
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(plan_json(plan), ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(out)
    elif args.cmd == 'stills':
        if not args.dir:
            fail('stills needs --dir')
        cmd_stills(plan, Path(args.dir), args.phone)
    else:
        if not args.output:
            fail('render needs --output')
        cmd_render(plan, args.output)


if __name__ == '__main__':
    main()
