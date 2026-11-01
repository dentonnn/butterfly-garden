#!/usr/bin/env python3
"""Records every narration line with Kokoro (open-source, local) into voice/<id>.m4a.

Usage:
    uv run --with kokoro-onnx --with soundfile tools/build-voice-kokoro.py
    ... --voice af_bella --speed 0.92 --force --list

Reads voice/lines.json (write it first with: node tools/export-lines.mjs) and writes the
same voice/manifest.json contract the game already reads, so no game code changes.

The macOS `say` builder (tools/build-voice.mjs) remains the offline fallback.
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOICE_DIR = ROOT / "voice"
LINES_PATH = VOICE_DIR / "lines.json"
MODEL_URL = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx"
VOICES_URL = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin"
PREFERRED = ["af_heart", "af_bella", "af_nicole", "af_sarah", "bf_emma"]


def fetch(url: str, dest: Path):
    if dest.exists() and dest.stat().st_size > 0:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    print(f"downloading {dest.name}…", flush=True)
    # curl carries the system trust store; the python.org build often ships without one
    if subprocess.run(["which", "curl"], capture_output=True).returncode == 0:
        subprocess.run(["curl", "-L", "--fail", "--progress-bar", "-o", str(tmp), url], check=True)
    else:
        import ssl
        ctx = ssl.create_default_context()
        try:
            import certifi
            ctx = ssl.create_default_context(cafile=certifi.where())
        except ImportError:
            pass
        with urllib.request.urlopen(url, context=ctx) as r, open(tmp, "wb") as f:
            while chunk := r.read(1 << 20):
                f.write(chunk)
    tmp.replace(dest)


def sha(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default=None, help="Kokoro voice id, e.g. af_heart")
    ap.add_argument("--speed", type=float, default=0.95, help="1.0 = normal storyteller pace")
    ap.add_argument("--force", action="store_true", help="re-record every line")
    ap.add_argument("--list", action="store_true", help="list available voices and exit")
    ap.add_argument("--models-dir", default=str(VOICE_DIR / ".kokoro"))
    ap.add_argument("--skip-export", action="store_true", help="trust the existing voice/lines.json")
    args = ap.parse_args()

    models = Path(args.models_dir)
    fetch(MODEL_URL, models / "kokoro-v1.0.onnx")
    fetch(VOICES_URL, models / "voices-v1.0.bin")

    from kokoro_onnx import Kokoro  # imported after the download so --list is cheap

    kokoro = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
    if args.list:
        try:
            print("\n".join(kokoro.get_voices()))
        except Exception:
            print("af_heart af_bella af_nicole af_sarah bf_emma")
        return 0

    voice = args.voice or PREFERRED[0]
    # always refresh the catalogue from the live narration source: a stale lines.json
    # would let both this builder and the clip test certify old audio as current
    if not args.skip_export:
        subprocess.run(["node", str(ROOT / "tools" / "export-lines.mjs")], check=True)
    if not LINES_PATH.exists():
        print("voice/lines.json is missing — run: node tools/export-lines.mjs", file=sys.stderr)
        return 1
    lines = json.loads(LINES_PATH.read_text())

    manifest_path = VOICE_DIR / "manifest.json"
    try:
        prev = json.loads(manifest_path.read_text())
    except Exception:
        prev = {"voice": None, "lines": {}}

    import soundfile as sf

    recorded = kept = 0
    manifest = {"voice": voice, "rate": 24000, "speed": args.speed, "lines": {}}
    for line_id, text in lines.items():
        name = "".join(c if (c.isalnum() or c in "-_") else "_" for c in line_id)
        out = VOICE_DIR / f"{name}.m4a"
        h = sha(text)
        manifest["lines"][line_id] = h
        unchanged = prev.get("voice") == voice and prev.get("speed") == args.speed and prev.get("lines", {}).get(line_id) == h and out.exists()
        if unchanged and not args.force:
            kept += 1
            continue
        samples, rate = kokoro.create(text, voice=voice, speed=args.speed, lang="en-us")
        wav = VOICE_DIR / f"{name}.wav"
        sf.write(str(wav), samples, rate)
        subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "48000", str(wav), str(out)], check=True)
        wav.unlink(missing_ok=True)
        recorded += 1
        print(f"  {recorded:3d} {line_id}: {text}", flush=True)

    keep = set(manifest["lines"].keys())
    keep_files = {f"{''.join(c if (c.isalnum() or c in '-_') else '_' for c in i)}.m4a" for i in keep}
    removed = 0
    for f in VOICE_DIR.iterdir():
        if f.suffix in (".m4a", ".wav") and f.name not in keep_files:
            f.unlink()
            removed += 1
    manifest_path.write_text(json.dumps(manifest, indent=2))
    if removed:
        print(f"removed {removed} orphaned clip(s)")
    print(f"voice: {voice} · speed {args.speed} · recorded {recorded} · unchanged {kept} · total {len(lines)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
