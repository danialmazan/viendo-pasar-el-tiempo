"""Build address-based close zoom imagery after extra.py, before register.py."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import io
import json
from pathlib import Path
import subprocess

from PIL import Image

SITE = Path("site")
MAPS = json.loads((SITE / "maps.json").read_text())
YEARS = (2025, 1999, 1978, 1957, 1927)


def address_cells(year, addresses):
    # Return cells in the source grid. The renderer translates 1957 on display.
    dx, dy = (109, 207) if year == 1957 else (0, 0)
    cells = {
        ((x + dx) // 1000 * 1000, (y + dy) // 1000 * 1000)
        for street in addresses.values() for _, x, y in street
    }
    left, bottom, right, top = MAPS[str(year)]["box"]
    for x, y in cells:
        if (x + 441000 > left and x + 440000 < right and
                y + 4475000 > bottom and y + 4474000 < top):
            yield x, y


def plan(extra, addresses):
    existing = {(k, x, y) for k, x, y, d, _ in extra if d == 1000}
    for year in (1927, 2025):
        existing.update((year, x, y) for x in range(-1000, 2000, 1000)
                        for y in range(-1000, 2000, 1000))

    # Fetch adjacent cells together, but only ship the populated quarters.
    jobs = defaultdict(list)
    for year in YEARS:
        for x, y in address_cells(year, addresses):
            if (year, x, y) not in existing:
                jobs[year, x // 2000 * 2000, y // 2000 * 2000].append((x, y))
    return sorted(jobs.items(), reverse=True)


def fetch(year, u, v, pixels):
    layer = MAPS[str(year)]["layer"]
    a, b = 440000 + u, 4474000 + v
    url = ("https://servpub.madrid.es/georaster/ORTOFOTOS_COMPLETAS/ows?"
           f"service=WMS&version=1.1.1&request=GetMap&layers={layer}&styles=&"
           f"format=image/png&transparent=true&srs=EPSG:25830&bbox={a},{b},{a+2000},{b+2000}"
           f"&width={pixels}&height={pixels}")
    data = subprocess.check_output(["curl", "-fsSL", "--retry", "3", "--max-time", "120", url])
    image = Image.open(io.BytesIO(data)).convert("RGBA")
    if image.size != (pixels, pixels):
        raise ValueError(f"Unexpected image size for {year} {u} {v}")
    return image


def download(job):
    (year, u, v), cells = job
    n = 1600 if year == 2025 else 1200
    target = Path("raw/registration") if year == 1927 else SITE / "img"
    rows = []
    image = None
    for x, y in sorted(cells):
        key = f"{year}_street_{x}_{y}"
        path = target / (key + ".webp")
        if not path.exists():
            if image is None:
                image = fetch(year, u, v, 2 * n)
            i, j = (x - u) * n // 1000, (v + 1000 - y) * n // 1000
            tile = image.crop((i, j, i + n, j + n))
            if not tile.getbbox():
                print("empty", key, flush=True)
                continue
            tile.save(path, quality=72 if year == 1927 else 64, method=4)
        rows.append([year, x, y, 1000, key])
    return rows


if __name__ == "__main__":
    manifest = SITE / "extra.json"
    extra = [row for row in json.loads(manifest.read_text()) if "_street_" not in row[4]]
    jobs = plan(extra, json.loads((SITE / "addresses.json").read_text()))
    with ThreadPoolExecutor(4) as pool:
        for i, rows in enumerate(pool.map(download, jobs), 1):
            extra.extend(rows)
            if i % 10 == 0:
                print(i, "of", len(jobs), flush=True)
    manifest.write_text(json.dumps(extra))
