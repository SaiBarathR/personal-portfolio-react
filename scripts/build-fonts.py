#!/usr/bin/env python3
"""Build the web fonts in src/assets/fonts/ from the source .otf files in fonts-src/.

Each face is subset to the Latin range below and saved as woff2. Every OpenType
layout feature is kept (tnum, kern, liga, stylistic sets...), as is the whole name table.
Features whose lookups only touch dropped glyphs (ccmp/mark/mkmk for combining accents,
Mono ss07 "Negative Symbols" for outline shapes) end up empty and are pruned, along with
ss07's UI name record; nothing in the subset renders differently.

Usage (from the repo root):
    python3 -m venv .venv-fonts && .venv-fonts/bin/pip install fonttools brotli
    .venv-fonts/bin/python scripts/build-fonts.py

The output is deterministic: the same sources give byte-identical files.
Any character outside UNICODES falls back to the next font in the CSS stack, so if the
site starts using a new symbol, add it here and rebuild.
"""
import os
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "fonts-src"
OUT = ROOT / "src" / "assets" / "fonts"

UNICODES = (
    set(range(0x0020, 0x007F))      # Basic Latin
    | set(range(0x00A0, 0x0180))    # Latin-1 Supplement, Latin Extended-A
    | {
        0x00B7, 0x00D7,             # · ×
        0x2013, 0x2014,             # – —
        0x2018, 0x2019, 0x201C, 0x201D,  # ‘ ’ “ ”
        0x2022, 0x2026,             # • …
        0x20AC, 0x20B9,             # € ₹
        0x2190, 0x2191, 0x2192, 0x2193,  # ← ↑ → ↓
        0x2196, 0x2197, 0x2198, 0x2199,  # ↖ ↗ ↘ ↙
        0x2212,                     # −
        0x25A0, 0x25CF,             # ■ ●
    }
)


def build(src: Path, out: Path) -> None:
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.name_legacy = True     # keep the Mac-platform name records too
    options.notdef_outline = True
    font = TTFont(src, recalcTimestamp=False)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=UNICODES)
    subsetter.subset(font)
    font.flavor = "woff2"
    font.save(out)


def main() -> int:
    sources = sorted(SRC.glob("*/*.otf"))
    if not sources:
        print(f"no .otf files under {SRC}", file=sys.stderr)
        return 1
    OUT.mkdir(parents=True, exist_ok=True)
    for src in sources:
        out = OUT / (src.stem + ".woff2")
        build(src, out)
        print(f"{src.relative_to(ROOT)}  {src.stat().st_size:>7,d} B  ->  "
              f"{out.relative_to(ROOT)}  {os.path.getsize(out):>6,d} B")
    return 0


if __name__ == "__main__":
    sys.exit(main())
