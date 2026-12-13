"""Generate the mobile map mask from the Barrios snapshot documented in SOURCES.md."""
import json
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform, unary_union

features = json.loads(Path("raw/barrios.json").read_text())["features"]
city = unary_union([shape(f["geometry"]).buffer(0) for f in features])
project = Transformer.from_crs(4326, 25830, always_xy=True).transform
outline = transform(project, city).simplify(2).exterior.coords
points = [[round(x - 440000), round(y - 4474000)] for x, y in outline[:-1]]
Path("scripts/boundary.json").write_text(json.dumps(points, separators=(",", ":")) + "\n")
