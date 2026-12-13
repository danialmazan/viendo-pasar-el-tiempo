"""Resample the 1622 plan and 1927 flight into the exhibit's ETRS89 grid.

The inputs in raw/registration are the native WMS tiles. The display pyramid
is always rebuilt from them, so a second build never reapplies a correction.
"""
from functools import lru_cache
import json
from pathlib import Path
import shutil

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "raw/registration"
SITE = ROOT / "site"
# The illustrated sheet gets one affine transformation. Keep straight lines
# straight, anchoring Puerta del Sol and Plaza Mayor (see SOURCES.md).
PLAN_SCALE = np.array([0.96, 1.14])
PLAN_SHIFT = np.array([73, 63])


def flight():
    controls = np.loadtxt(ROOT / "scripts/registration-1927.csv", delimiter=",", skiprows=1)
    core_count = len(controls)
    outer = np.loadtxt(ROOT / "scripts/registration-outer.csv", delimiter=",", skiprows=1)
    controls = np.vstack((controls, outer[:, :5]))
    original, shift, confidence = controls[:, :2], controls[:, 2:4], controls[:, 4]
    target = original + shift
    # Reserve a fixed subset of each grid before fitting the inverse model.
    check = (original[:, 0] // 125 + 2 * (original[:, 1] // 125)) % 4 == 1
    check[core_count:] = (np.arange(len(outer)) % 5 == 3)
    core = np.arange(len(controls)) < core_count
    points = target[~check]
    design = np.column_stack((points, np.ones(len(points))))
    trend = np.linalg.lstsq(design, shift[~check], rcond=None)[0]
    residual = shift[~check] - design @ trend

    def inverse(xy):
        source = xy.astype(float, copy=True)
        for start in range(0, len(xy), 1024):
            chunk = xy[start:start+1024]
            dist2 = ((chunk[:, None, :] - points) ** 2).sum(axis=2)
            # Smooth more widely in the sparsely built outskirts of 1927.
            radius = np.where(core[~check], 210, 385)
            weights = np.exp(-dist2 / (2 * radius**2)) * confidence[~check] ** 2
            local = (weights @ residual) / (weights.sum(axis=1, keepdims=True) + 0.01)
            delta = chunk @ trend[:2] + trend[2] + local
            # Return smoothly to the supplied georeferencing outside the
            # observed area. No extrapolation across the whole municipality.
            t = np.clip((2450 - np.sqrt(dist2.min(axis=1))) / 1500, 0, 1)
            source[start:start+len(chunk)] -= delta * (t*t*(3-2*t))[:, None]
        return source

    for name, mask in [("centre", check & core), ("outer", check & ~core)]:
        before = np.linalg.norm(shift[mask], axis=1)
        after = np.linalg.norm(inverse(target[mask]) - original[mask], axis=1)
        print(f"1927: {name}, {mask.sum()} withheld. Median / P90 (m)",
              np.round(np.percentile(before, [50, 90]), 2), "->",
              np.round(np.percentile(after, [50, 90]), 2))
        if np.median(after) >= np.median(before) or (name == "centre" and np.percentile(after, 90) > 14):
            raise ValueError("Check 1927 registration before rebuilding")
    sol = np.array([[291., 257.]])
    print("1927: Sol shift", (sol-inverse(sol)).round(2))
    return inverse


def layers(year, maps):
    for x, y, d in maps[str(year)]["tiles"]:
        yield x, y, d, f"{year}_{x}_{y}"
    for k, x, y, d, key in json.loads((SITE / "extra.json").read_text()):
        if k == year:
            yield x, y, d, key
    if year == 1927:
        for x in (-1000, 0, 1000):
            for y in (-1000, 0, 1000):
                yield x, y, 1000, f"{year}_detail_{x}_{y}"


@lru_cache(maxsize=6)
def image(key):
    with Image.open(SRC / (key + ".webp")) as tile:
        return tile.convert("RGBA")


def rectify(tile, pyramid, inverse):
    x, y, side, key = tile
    path = SITE / "img" / (key + ".webp")
    with Image.open(SRC / path.name) as im:
        n = im.width
    k = n / side
    # Evaluate in world coordinates, including the shared edges of each tile.
    steps = min(240, side // 50)
    px = np.linspace(0, n, steps + 1).round().astype(int)
    i, j = np.meshgrid(px, px)
    world = np.column_stack((x+i.ravel()/k, y+side-j.ravel()/k))
    source = inverse(world)
    displacement = np.max(np.abs(source-world))
    if displacement < 0.01:
        shutil.copyfile(SRC / path.name, path)
        return
    pad = int(np.ceil(displacement * k)) + 3
    # Sample through tile boundaries. Use a coarser native tile where the
    # high-resolution flight ends, never wrap or stretch the last pixel.
    canvas = Image.new("RGBA", (n + 2*pad,) * 2)
    for u, v, size, name in pyramid:
        if size != side and not (side in (1000, 2000) and size in (side * 2, 4000)):
            continue
        left = pad + round((u-x)*k)
        top = pad + round((y+side-v-size)*k)
        width = round(size*k)
        if max(left, top) >= canvas.width or min(left, top) + width <= 0:
            continue
        # The 1 km core and outer cells have different pixel densities.
        if size == side and image(name).width == width:
            canvas.paste(image(name), (left, top))
        else:
            # Crop before enlarging to limit peak memory.
            l, t = max(0, left), max(0, top)
            r, b = min(canvas.width, left+width), min(canvas.height, top+width)
            im = image(name)
            crop = tuple(a * im.width / width for a in (l-left, t-top, r-left, b-top))
            canvas.paste(im.resize((r-l, b-t), Image.Resampling.BICUBIC, box=crop), (l, t))
    uv = ((source - [x, y+side]) * [k, -k] + pad).reshape(*i.shape, 2)
    mesh = []
    for row, (t, b) in enumerate(zip(px, px[1:])):
        for col, (l, r) in enumerate(zip(px, px[1:])):
            ul, ur = uv[row, col:col+2]
            ll, lr = uv[row+1, col:col+2]
            mesh.append(((int(l), int(t), int(r), int(b)), (*ul, *ll, *lr, *ur)))
    result = canvas.transform((n, n), Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)
    quality = 74 if "_street_" in key else (87 if side <= 2000 else 78)
    result.save(path, quality=quality)
    print(key, path.stat().st_size, flush=True)


def main():
    maps_path = SITE / "maps.json"
    maps = json.loads(maps_path.read_text())
    plan = maps["1622"]
    native = plan.setdefault("nativeBox", plan["box"])
    origin = np.array([440000, 4474000])
    plan["box"] = ((np.reshape(native, (2, 2))-origin)*PLAN_SCALE+PLAN_SHIFT+origin).ravel().tolist()
    for year, inverse in [(1622, lambda p: (p-PLAN_SHIFT)/PLAN_SCALE), (1927, flight())]:
        pyramid = sorted(layers(year, maps), key=lambda t: -t[2])
        for tile in pyramid:
            rectify(tile, pyramid, inverse)
    maps_path.write_text(json.dumps(maps))


if __name__ == "__main__":
    main()
