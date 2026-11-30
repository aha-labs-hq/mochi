"""Cuts the site's display face down to the characters its headings use.

Run by `bun run site:song` (build/song.ts), which collects the characters.
Reads Noto Serif SC as Fontsource packages it, a file per slice of Unicode,
keeps only the wanted characters of each slice, and merges them into one file.
Needs fontTools with brotli.
"""
import io, json, re, sys
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

package, weight, characters, target = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]), sys.argv[4]
wanted = {ord(c) for c in characters}
slices = json.load(open(f"{package}/unicode.json"))


def covers(ranges):
    found = set()
    for part in ranges.split(","):
        low, _, high = part.strip()[2:].partition("-")
        low = int(low, 16)
        found.update(c for c in wanted if low <= c <= int(high or f"{low:x}", 16))
    return found


missing, parts = set(wanted), []
# Latin first: its digits and letters must not come from a Chinese slice.
for name in sorted(slices, key=lambda n: (n != "latin", n)):
    here = covers(slices[name]) & missing
    if not here:
        continue
    font = TTFont(f"{package}/files/noto-serif-sc-{name.strip('[]')}-{weight}-normal.woff2")
    here &= set(font.getBestCmap())
    if not here:
        continue
    # The name table keeps the copyright and the licence the face travels under.
    options = subset.Options(hinting=False, notdef_outline=True, name_IDs=["*"])
    options.drop_tables += ["vhea", "vmtx", "VORG", "BASE", "STAT", "DSIG", "GDEF"]
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=here)
    cutter.subset(font)
    # One stylesheet face, one set of layout tables: slices disagree, so none is kept.
    for table in ("GSUB", "GPOS"):
        if table in font:
            del font[table]
    font.flavor = None
    buffer = io.BytesIO()
    font.save(buffer)
    buffer.seek(0)
    parts.append(buffer)
    missing -= here
if missing:
    sys.exit("The face has no glyph for: " + "".join(map(chr, sorted(missing))))
paths = []
for index, buffer in enumerate(parts):
    path = f"{target}.{index}.ttf"
    open(path, "wb").write(buffer.getvalue())
    paths.append(path)
merged = Merger().merge(paths) if len(paths) > 1 else TTFont(paths[0])
merged.flavor = "woff2"
merged.save(target)
import os
for path in paths:
    os.remove(path)
