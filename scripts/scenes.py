"""Small georeferenced composites for fixed camera moves and the Sol print.
Run after the GIS pipeline. Inputs are the published WebP tiles only.
"""
import json
import sys
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
src = root / "site" / "img"
out = src.parent / "quick"
out.mkdir(exist_ok=True)
maps = json.loads((src.parent / "maps.json").read_text())
extra = json.loads((src.parent / "extra.json").read_text())
scenes = json.loads((root / "scripts" / "scenes.json").read_text())

def image(key):
    with Image.open(src / (key + ".webp")) as tile:
        return tile.convert("RGBA")

def layers(year):
    for x, y, d in maps[str(year)]["tiles"]:
        yield x, y, d, f"{year}_{x}_{y}"
    for k, x, y, d, key in extra:
        if k == year:
            yield x, y, d, key
    for x in range(-1000, 2000, 1000):
        for y in range(-1000, 2000, 1000):
            key = f"{year}_detail_{x}_{y}"
            if (src / (key + ".webp")).exists():
                yield x, y, 1000, key

def composite(year, left, bottom, side, n):
    result = Image.new("RGBA", (n, n))
    # Work in the same corrected local ETRS89 frame as tilePlan.
    if year == 1957:
        left, bottom = left + 109, bottom + 207
    for x, y, size, key in sorted(layers(year), key=lambda p: -p[2]):
        u, v = max(left, x), max(bottom, y)
        r, t = min(left + side, x + size), min(bottom + side, y + size)
        if r <= u or t <= v:
            continue
        tile = image(key)
        k = tile.width / size
        crop = ((u-x)*k, (y+size-t)*k, (r-x)*k, (y+size-v)*k)
        x0, x1 = [round((i-left)*n/side) for i in (u,r)]
        y0, y1 = [round((bottom+side-i)*n/side) for i in (t,v)]
        patch = tile.resize((x1-x0,y1-y0), Image.Resampling.LANCZOS, box=crop)
        result.alpha_composite(patch, (x0, y0))
    return result

years = set(sys.argv[1:])
for year in maps:
    if years and year not in years:
        continue
    for suffix in ("preview", "-16000_-16000"):
        key = year + "_" + suffix
        im = image(key)
        im.thumbnail((720,720), Image.Resampling.LANCZOS)
        im.save(out / (key + ".webp"), quality=55)
for name, bounds in scenes.items():
    if years and str(bounds[0]) not in years:
        continue
    n, quality = (736, 91) if name.startswith("sol") else (
        (1200, 60) if name == "opening" else (2304, 73))
    result = composite(*bounds, n)
    result.save(out / (name + ".webp"), quality=quality, method=5)
    if n > 1600:
        result.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
        result.save(out / (name + "-small.webp"), quality=65)
    print(name, (out / (name + ".webp")).stat().st_size)
