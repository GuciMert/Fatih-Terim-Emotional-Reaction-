"""
Finds near-duplicate photos in public/reactions.

    python scripts/find-similar-photos.py          # default threshold, 90%
    python scripts/find-similar-photos.py 85       # looser

Why this exists: two of the original photos were the same shot saved at
different sizes. Their byte hashes differed, so nothing caught it, and both
ended up in the smile pool. The pool looked like four photos and behaved like
three, with one of them turning up twice as often as the rest. On screen that
reads as the app being stuck.

A difference hash is what catches that. It shrinks each image to 17x16 grey
pixels and records, for every pair of neighbours, which one is brighter. The
result survives resizing and recompression, which is exactly how that pair
slipped through.

Python rather than Node because the JS side has no image decoder, and this is
something you run when you add photos, not on every build. Needs Pillow:

    pip install Pillow
"""

import itertools
import os
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    sys.exit("Pillow gerekiyor:  pip install Pillow")

HERE = Path(__file__).resolve().parent
PHOTOS = HERE.parent / "public" / "reactions"
SIZE = 16


def dhash(path: Path) -> list[bool]:
    """Brightness comparison between each pixel and its right-hand neighbour."""
    img = Image.open(path).convert("L").resize((SIZE + 1, SIZE), Image.LANCZOS)
    px = list(img.convert("L").tobytes())
    bits = []
    for row in range(SIZE):
        line = px[row * (SIZE + 1):(row + 1) * (SIZE + 1)]
        bits += [line[c] > line[c + 1] for c in range(SIZE)]
    return bits


def main() -> int:
    threshold = float(sys.argv[1]) if len(sys.argv) > 1 else 90.0

    files = sorted(p for p in PHOTOS.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"})
    if not files:
        sys.exit(f"{PHOTOS} içinde fotoğraf yok")

    hashes = {p.name: dhash(p) for p in files}
    pairs = list(itertools.combinations(sorted(hashes), 2))
    print(f"{len(files)} fotoğraf, {len(pairs)} çift, eşik %{threshold:g}\n")

    hits = []
    for a, b in pairs:
        same = sum(x == y for x, y in zip(hashes[a], hashes[b]))
        pct = 100 * same / len(hashes[a])
        if pct >= threshold:
            hits.append((pct, a, b))

    for pct, a, b in sorted(hits, reverse=True):
        print(f"  %{pct:5.1f}   {a}  <->  {b}")

    if hits:
        print(f"\n{len(hits)} benzer çift. Aynı havuzdaysalar birini çıkarın,")
        print("farklı havuzlardaysalar sorun yok.\n")
        return 1

    print("  Eşiğin üstünde çift yok.\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
