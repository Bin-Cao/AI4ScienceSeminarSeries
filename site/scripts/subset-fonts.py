"""Rebuild the optional display fonts after changing headings or names.

Run with Python, fonttools and brotli. Pass the directory containing these
original variable fonts from https://github.com/google/fonts/tree/main/ofl/
  newsreader/Newsreader[opsz,wght].ttf
  newsreader/Newsreader-Italic[opsz,wght].ttf
  notoserifsc/NotoSerifSC[wght].ttf
The published site needs only the resulting WOFF2 files and their OFL notices.
"""

import argparse
import re
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


DIST = Path(__file__).resolve().parents[1] / "dist"


def heading_characters():
    strings = (DIST / "i18n.js").read_text(encoding="utf-8")
    content = (DIST / "content.js").read_text(encoding="utf-8")
    headings = re.findall(
        r'"[^"]*\.(?:title|committee|join|speaker|host|abstract|outcome|founder|follow|'
        r'read|ended|name|focus|ready)"\s*:\s*"(.*)"', strings
    )
    names = re.findall(r'(?:name|speaker|title|recapTitle)"?\s*:\s*"([^"]+)"', content)
    return set(re.findall(r"[\u3000-\u9fff\uff00-\uffef]", "".join(headings + names) + "研透"))


def build(source, name, chinese=False):
    font = TTFont(source)
    options = subset.Options()
    options.layout_features.extend(["palt", "halt"])
    subsetter = subset.Subsetter(options=options)
    if chinese:
        subsetter.populate(text="".join(sorted(heading_characters())))
        axes = {"wght": 560}
    else:
        latin = set(range(32, 256)) | set(range(0x2000, 0x2070))
        subsetter.populate(unicodes=latin | {0x20AC, 0x0153, 0x0152, 0x0161, 0x0178, 0xFB01, 0xFB02})
        axes = {"wght": (350, 600), "opsz": 52}
    subsetter.subset(font)
    instantiateVariableFont(font, axes, inplace=True)
    font.flavor = "woff2"
    target = DIST / "assets/type" / (name + ".woff2")
    font.save(target)
    print(name, len(font.getBestCmap()), "characters,", target.stat().st_size, "bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("originals", type=Path)
    src = parser.parse_args().originals
    for face in ["Newsreader", "Newsreader-Italic"]:
        build(src / "newsreader" / (face + "[opsz,wght].ttf"), face)
    build(src / "notoserifsc/NotoSerifSC[wght].ttf", "NotoSerifSC", chinese=True)
