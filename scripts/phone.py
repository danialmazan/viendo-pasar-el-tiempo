"""Lighter intermediate zoom levels for small screens. Run after registration."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
from PIL import Image

site = Path("site")


def sizes():
    for year, source in json.loads((site / "maps.json").read_text()).items():
        for x, y, d in source["tiles"]:
            if d == 2000:
                yield f"{year}_{x}_{y}", 896
    for pattern in ("*_district_*", "*_fine_*_4000", "*_fine_*_1800", "*_detail_*"):
        for path in (site / "img").glob(pattern + ".webp"):
            yield path.stem, 1152 if "_detail_" in path.stem else 896


def shrink(item):
    key, n = item
    with Image.open(site / "img" / (key + ".webp")) as tile:
        tile.resize((n, n), Image.Resampling.LANCZOS).save(
            site / "phone" / (key + ".webp"), quality=59)


if __name__ == "__main__":
    (site / "phone").mkdir(exist_ok=True)
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(shrink, sizes()))
