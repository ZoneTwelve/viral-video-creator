"""Clay-toy art for UI Cards, drawn by Codex ImageGen and keyed from a flat magenta background.

    python3 scripts/clay.py gen <job> [--attempt N] [--extra "<one more sentence>"]   # draw one sheet
    python3 scripts/clay.py cut <job> [--attempt N]                                   # key, slice, trim
    python3 scripts/clay.py sheet                                                     # contact sheet of every cut

Codex (`~/.local/bin/codex exec`, its built-in image tool) is only a relay: it gets the prompt and calls the image tool
once. The PNG is copied from ~/.codex/generated_images/<thread>/ to assets/generated/raw/<job>-<attempt>.png, and the
call (prompt, seconds, image count, exit status) is logged to assets/generated/log.jsonl and GENERATION-LOG.md. The
STYLE BLOCK is read from DESIGN.md and pasted verbatim; every job after the style lock attaches the lock as a reference.
Needs only Pillow and numpy.
"""
import argparse
import json
import shutil
import subprocess
import time
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets/generated"
RAW = OUT / "raw"
LOCK = RAW / "lock-1.png"
CODEX = Path.home() / ".local/bin/codex"
GENERATED = Path.home() / ".codex/generated_images"
STYLE = (ROOT / "DESIGN.md").read_text().split("<!-- style-block:start -->")[1].split("<!-- style-block:end -->")[0].strip()

# Each job is one sheet: a grid of items (read left to right, top to bottom) or one item. `names` are the files cut from it.
JOBS = {
    "lock": dict(grid=(2, 2), canvas="square", names=["open-duet", "open-bot", "open-muse", "open-dots"], items=[
        "OpenDuet: a round sky-blue clay robot blob with two tiny white dot eyes and stubby dark-blue earmuff ears on both sides of its head",
        "OpenBot: a smooth clay ball marbled from violet into sky blue, with two small black bead eyes",
        "OpenMuse: a chubby sitting capybara in warm caramel clay with tiny round ears and a calm face",
        "OpenDots: a lilac clay ghost blob with a round head, two black bead eyes and a small smile",
    ]),
    "apps": dict(grid=(2, 2), canvas="square", names=["grok-bot", "muse", "dots", "claude-duet"], items=[
        "a soft white-grey clay pebble face with two tilted black oval eyes",
        "a thick cobalt-blue clay rope bent into a playful wave with three rounded humps",
        "a loose rounded bunch of six clay dots in lilac, sky blue, mint, butter yellow, coral and peach",
        "a coral clay ball with two little dark-brown clay loops pressed across its front like a doodled squiggle",
    ]),
    "team": dict(grid=(2, 2), canvas="square", names=["bot-1", "bot-2", "bot-3", "bot-4"], items=[
        "a lilac five-point clay star character wearing a coral knitted clay scarf",
        "a cobalt-blue fuzzy clay blob character wearing cream clay headphones",
        "a mint-green clay pear-shaped character with two leaf sprouts on top",
        "a tangerine-orange clay bean-shaped character with a lilac clay pocket on its belly",
    ]),
    "marks": dict(grid=(3, 3), canvas="square", names=["openai", "anthropic", "gemini", "xai", "unbiased", "cloud", "github", "gmail-calendar", "claude-mark"], items=[
        "a charcoal-grey clay spiral swirl like a snail shell",
        "two stacked rounded clay triangles, terracotta in front of cream, like a small mountain",
        "four small clay balls in sky blue, tomato orange, butter yellow and mint green set in a tidy diamond",
        "two crossed charcoal clay sticks with rounded ends",
        "a small coral clay balance scale with two round pans",
        "a soft white puffy clay cloud",
        "a round charcoal clay badge with a little branching path of three cream clay dots joined by short cream clay lines",
        "a white clay envelope with a tomato-orange flap next to a small sky-blue clay calendar block with a cream page",
        "a coral clay ball with a cream clay sparkle swirl pressed on its front",
    ]),
    "pile": dict(grid=(1, 1), canvas="wide landscape", names=["shared-screen"], items=[
        "seven small clay blob characters piled together in one cheerful, slightly squashed heap: a tomato orange-red"
        " triangle, a butter-yellow triangle, a teal ball, a slate-grey ball, a sky-blue hexagon, a deep-teal hexagon and"
        " a tangerine ball, each with two tiny white dot eyes",
    ]),
    "wordmark": dict(grid=(1, 1), canvas="wide landscape", names=["dots-logo"], items=[
        "the lowercase word dots spelled in chunky plasticine letters, d in lilac, o in sky blue, t in mint, s in butter"
        " yellow, letters touching slightly, front view. This one image is the only exception to the no-text rule:"
        " the four letters d o t s and nothing else",
    ]),
}

RELAY = (
    "You are only an image relay. Call your built-in image generation tool exactly ONCE{ref}. Pass the text between"
    " <prompt> and </prompt> to the image tool verbatim as its prompt and ask for a {canvas} output. Do not run shell"
    " commands, do not write or move files, do not make more than one image, do not rewrite the prompt. When the image"
    " is done, reply with one word: DONE.\n\n<prompt>\n{prompt}\n</prompt>"
)


def build_prompt(job, extra=""):
    spec = JOBS[job]
    rows, cols = spec["grid"]
    if rows * cols == 1:
        layout = "ONE object, centered, filling about 70 percent of the frame width."
    else:
        layout = (f"A {rows} by {cols} sheet of {len(spec['items'])} separate objects on one {spec['canvas']} canvas, read left"
                  " to right, top to bottom, each centered in its own equal cell, all the same scale, with wide empty"
                  " magenta gaps between cells; nothing touches or crosses a cell border or the canvas edge.")
    items = "\n".join(f"{i + 1}. {item}" for i, item in enumerate(spec["items"]))
    parts = [layout, items]
    if job != "lock":
        parts.append("The attached image is the style reference: match its clay material, lighting, softness and palette"
                     " exactly, but draw the new objects listed above, not the characters in the reference.")
    if extra:
        parts.append(extra)
    parts += ["STYLE BLOCK:", STYLE]
    return "\n\n".join(parts)


def log_markdown(entry):
    path = OUT / "GENERATION-LOG.md"
    if not path.exists():
        path.write_text("# UI Cards v3 · Codex ImageGen log\n\nEvery call of `scripts/clay.py gen`, newest last. Command:"
                        " `~/.local/bin/codex exec --skip-git-repo-check --json -s read-only -c model_reasoning_effort=\"low\""
                        " -C assets/generated/raw [-i raw/lock-1.png] -- <relay + prompt>`.\n\n")
    with open(path, "a") as f:
        f.write(f"## {entry['job']}-{entry['attempt']}\n\n- seconds: {entry['seconds']}\n- images: {entry['images']}\n"
                f"- exit: {entry['exit']}\n- reference: {entry['ref'] or 'none'}\n- file: {entry.get('file', '—')}\n\n"
                f"<details><summary>prompt</summary>\n\n```\n{entry['prompt']}\n```\n\n</details>\n\n")


def gen(job, attempt, extra):
    RAW.mkdir(parents=True, exist_ok=True)
    target = RAW / f"{job}-{attempt}.png"
    if target.exists():
        raise SystemExit(f"exists: {target}")
    ref = None if job == "lock" else LOCK
    if ref and not ref.exists():
        raise SystemExit("Generate the style lock first: python3 scripts/clay.py gen lock")
    prompt = build_prompt(job, extra)
    relay = RELAY.format(ref=", using the attached image as a style reference only" if ref else "", canvas=JOBS[job]["canvas"], prompt=prompt)
    cmd = [str(CODEX), "exec", "--skip-git-repo-check", "--json", "-s", "read-only", "-c", 'model_reasoning_effort="low"', "-C", str(RAW)]
    if ref:
        cmd += ["-i", str(ref)]
    cmd += ["--", relay]
    started = time.time()
    run = subprocess.run(cmd, capture_output=True, text=True, timeout=900, stdin=subprocess.DEVNULL)
    thread = None
    for line in run.stdout.splitlines():
        try:
            thread = thread or json.loads(line).get("thread_id")
        except json.JSONDecodeError:
            continue
    (RAW / "logs").mkdir(exist_ok=True)
    (RAW / "logs" / f"{job}-{attempt}.jsonl").write_text(run.stdout + "\n--- stderr ---\n" + run.stderr)
    images = sorted((GENERATED / thread).glob("*.png"), key=lambda p: p.stat().st_mtime) if thread else []
    entry = {"job": job, "attempt": attempt, "thread": thread, "seconds": round(time.time() - started, 1), "exit": run.returncode,
             "images": len(images), "ref": ref and str(ref.relative_to(ROOT)), "prompt": prompt, "command": " ".join(cmd[:-1]) + " <relay+prompt>"}
    if images:
        shutil.copy2(images[-1], target)
        entry["file"] = str(target.relative_to(ROOT))
    with open(OUT / "log.jsonl", "a") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    log_markdown(entry)
    print(json.dumps({k: entry[k] for k in ("job", "attempt", "seconds", "exit", "images")}))
    if not images:
        raise SystemExit(1)


def key(image):
    """Magenta to transparency: alpha from the distance to the sampled background colour, fringe colours unmixed."""
    rgb = np.asarray(image.convert("RGB")).astype(np.float32)
    border = np.concatenate([rgb[:6].reshape(-1, 3), rgb[-6:].reshape(-1, 3), rgb[:, :6].reshape(-1, 3), rgb[:, -6:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    distance = np.sqrt(((rgb - bg) ** 2).sum(-1))
    alpha = np.clip((distance - 38) / 72, 0, 1)
    a = alpha[..., None]
    fg = np.clip((rgb - (1 - a) * bg) / np.maximum(a, 0.04), 0, 255)
    # What spill survives on the edge (red and blue both well above green) is pulled back toward neutral.
    spill = np.clip(np.minimum(fg[..., 0], fg[..., 2]) - fg[..., 1] - 40, 0, None) * (alpha < 0.999)
    fg[..., 0] -= spill * 0.6
    fg[..., 2] -= spill * 0.6
    out = Image.fromarray(np.dstack([np.clip(fg, 0, 255), alpha * 255]).astype(np.uint8))
    out.putalpha(out.getchannel("A").filter(ImageFilter.MinFilter(3)))
    return out


def trim(cell, pad=10):
    a = np.asarray(cell.getchannel("A")) > 128
    rows, cols = np.flatnonzero(a.sum(1) > 2), np.flatnonzero(a.sum(0) > 2)
    if not rows.size:
        raise SystemExit("empty cell")
    x0, x1, y0, y1 = cols[0], cols[-1], rows[0], rows[-1]
    return cell.crop((max(0, x0 - pad), max(0, y0 - pad), min(cell.width, x1 + pad + 1), min(cell.height, y1 + pad + 1)))


def cut(job, attempt):
    spec = JOBS[job]
    keyed = key(Image.open(RAW / f"{job}-{attempt}.png"))
    rows, cols = spec["grid"]
    w, h = keyed.width / cols, keyed.height / rows
    for i, name in enumerate(spec["names"]):
        r, c = divmod(i, cols)
        piece = trim(keyed.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h))))
        piece.save(OUT / f"{name}.png", optimize=True)
        print(f"{name}.png {piece.width}x{piece.height}")


def sheet():
    files = sorted(p for p in OUT.glob("*.png"))
    cell, cols = 260, 6
    rows = (len(files) + cols - 1) // cols
    board = Image.new("RGB", (cols * cell, rows * (cell + 34)), "#F3EADD")
    draw = ImageDraw.Draw(board)
    for i, path in enumerate(files):
        art = Image.open(path).convert("RGBA")
        art.thumbnail((cell - 24, cell - 24))
        x, y = (i % cols) * cell, (i // cols) * (cell + 34)
        board.paste(art, (x + (cell - art.width) // 2, y + (cell - art.height) // 2), art)
        draw.text((x + 10, y + cell + 6), path.stem, fill="#3B2F29", font=ImageFont.load_default(18))
    board.save(OUT / "raw/contact-sheet.jpg", quality=88)
    print(OUT / "raw/contact-sheet.jpg")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("command", choices=["gen", "cut", "sheet"])
    ap.add_argument("job", nargs="?", choices=sorted(JOBS))
    ap.add_argument("--attempt", default="1")
    ap.add_argument("--extra", default="")
    args = ap.parse_args()
    if args.command == "gen":
        gen(args.job, args.attempt, args.extra)
    elif args.command == "cut":
        cut(args.job, args.attempt)
    else:
        sheet()
