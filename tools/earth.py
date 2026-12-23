#!/usr/bin/env python3
"""Draws assets/art/earth.jpg, the texture the hero's globe is wrapped in: an equirectangular map from
Natural Earth's public-domain 1:50m land outlines (pass the GeoJSON path), cartoon-coloured: deep ocean
that lightens toward the coasts, land shaded by climate, deserts, ice, and soft clouds. Needs Pillow only."""
import json, math, pathlib, random, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

W, H = 2048, 1024
root = pathlib.Path(__file__).resolve().parent.parent
land = json.loads(pathlib.Path(sys.argv[1]).read_text())
xy = lambda lon, lat: ((lon + 180) / 360 * W, (90 - lat) / 180 * H)

mask = Image.new("L", (W, H), 0); md = ImageDraw.Draw(mask)
for f in land["features"]:
    g = f["geometry"]; polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
    for poly in polys:
        for k, ring in enumerate(poly):
            if len(ring) > 2: md.polygon([xy(*p[:2]) for p in ring], fill=0 if k else 255)

def band(stops):
    """A top-to-bottom colour ramp by latitude: stops = [(lat, (r,g,b)), ...] from north to south."""
    im = Image.new("RGB", (1, H)); px = im.load()
    for y in range(H):
        lat = 90 - (y + .5) / H * 180
        for (la, ca), (lb, cb) in zip(stops, stops[1:]):
            if la >= lat >= lb:
                t = (la - lat) / (la - lb or 1); px[0, y] = tuple(round(a + (b - a) * t) for a, b in zip(ca, cb)); break
    return im.resize((W, H))

# Ocean: deep in the middle of the seas, lighter and greener over the shelves near every coast.
deep = band([(90, (22, 70, 140)), (40, (14, 58, 128)), (0, (12, 66, 140)), (-40, (14, 58, 128)), (-90, (22, 70, 140))])
shelf = Image.new("RGB", (W, H), (46, 140, 200))
near = mask.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(14))
far = mask.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(60)).point(lambda v: min(255, int(v * 2)))
ocean = Image.composite(shelf, deep, ImageChops.lighter(near.point(lambda v: int(v * .9)), far.point(lambda v: int(v * .35))))

# Land: tundra in the far north, forests, savanna and jungle toward the equator.
terrain = band([(90, (190, 200, 190)), (72, (120, 150, 112)), (58, (62, 120, 70)), (40, (78, 146, 70)), (24, (150, 160, 82)),
                (10, (56, 138, 58)), (-10, (52, 132, 56)), (-24, (150, 158, 84)), (-40, (84, 146, 72)), (-56, (110, 140, 104)), (-90, (200, 210, 205))])
desert = Image.new("L", (W, H), 0); dd = ImageDraw.Draw(desert)
for lon, lat, rx, ry in [(10, 23, 32, 9), (45, 23, 12, 7), (100, 42, 20, 5), (133, -25, 13, 8), (21, -23, 6, 5), (-70, -23, 3, 9),
                         (-112, 33, 7, 5), (63, 33, 10, 6), (75, 27, 4, 3), (-65, -38, 4, 6)]:
    (x0, y0), (x1, y1) = xy(lon - rx, lat + ry), xy(lon + rx, lat - ry); dd.ellipse([x0, y0, x1, y1], fill=230)
desert = desert.filter(ImageFilter.GaussianBlur(22))
terrain = Image.composite(Image.new("RGB", (W, H), (222, 194, 128)), terrain, desert)
ice = Image.new("L", (W, H), 0); idd = ImageDraw.Draw(ice)
idd.rectangle([0, xy(0, -64)[1], W, H], fill=255); idd.rectangle([0, 0, W, xy(0, 78)[1]], fill=255)
x0, y0 = xy(-58, 84); x1, y1 = xy(-20, 61); idd.ellipse([x0, y0, x1, y1], fill=255)
ice = ice.filter(ImageFilter.GaussianBlur(10))
terrain = Image.composite(Image.new("RGB", (W, H), (240, 246, 250)), terrain, ice)
# Texture: fine noise for relief, and a soft inner shade that makes every coast read as a raised edge.
random.seed(7)
noise = Image.effect_noise((W // 2, H // 2), 48).resize((W, H)).filter(ImageFilter.GaussianBlur(1.2))
terrain = ImageChops.multiply(terrain, Image.merge("RGB", [noise.point(lambda v: 228 + v // 9)] * 3))
inner = mask.filter(ImageFilter.GaussianBlur(5))
coast = ImageChops.subtract(mask, inner).point(lambda v: min(255, int(v * 3)))
terrain = Image.composite(Image.new("RGB", (W, H), (226, 214, 160)), terrain, coast.point(lambda v: int(v * .5)))
earth = Image.composite(terrain, ocean, mask.filter(ImageFilter.GaussianBlur(.8)))

# Clouds: streaky bands of soft puffs, thicker along the storm tracks and the equator.
clouds = Image.new("L", (W, H), 0); cd = ImageDraw.Draw(clouds)
for _ in range(420):
    lat = random.choice([random.gauss(52, 8), random.gauss(-52, 8), random.gauss(6, 5), random.uniform(-65, 65)])
    lon = random.uniform(-180, 180); x, y = xy(lon, max(-80, min(80, lat))); slant = random.uniform(-.35, .35)
    for k in range(random.randint(3, 7)):          # a streak: puffs strung out along the wind
        rx = random.uniform(8, 26); ry = rx * random.uniform(.18, .32); px = x + k * rx * 1.1; py = y + k * rx * slant
        for dx in (-W, 0, W): cd.ellipse([px - rx + dx, py - ry, px + rx + dx, py + ry], fill=random.randint(70, 160))
clouds = clouds.filter(ImageFilter.GaussianBlur(7))
earth = Image.composite(Image.new("RGB", (W, H), (250, 252, 255)), earth, clouds.point(lambda v: int(v * .62)))
out = root / "assets" / "art" / "earth.jpg"
earth.save(out, quality=84, optimize=True, progressive=True)
print(out, out.stat().st_size, "bytes")
