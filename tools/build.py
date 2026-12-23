#!/usr/bin/env python3
"""Draw roadmap.json as the transit map (the fridge Beyond page's style) into index.html between the transit markers."""
import html, json, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
road = json.loads((root / "roadmap.json").read_text())
hub, lines = road["interchange"], road["lines"]
STEP, LEFT, LEVELS = 132, 150, [100, 330]
hub_at = {k: [s[0] for s in l["stops"]].index(hub) for k, l in enumerate(lines)}
hub_col = max(hub_at.values())
pts, cols = [], 0
for k, line in enumerate(lines):
    row = []
    for i, (name, state) in enumerate(line["stops"]):
        col = i + hub_col - hub_at[k]
        cols = max(cols, col + 1)
        y = LEVELS[k]
        if name == hub:
            y = sum(LEVELS) / 2 + (-16 if k == 0 else 16)     # the two lines lean together at the shared stop
        elif k == 0 and col % 3 == 2:
            y += 26                                           # a gentle wander on the first line
        row.append({"x": LEFT + col * STEP, "y": y, "name": name, "state": state})
    pts.append(row)
W, H = LEFT + (cols - 1) * STEP + 140, 450
e = html.escape

def label(name, dy, below):
    words, rows, cur = name.split(), [], ""
    for w in words:
        if cur and len(cur) + 1 + len(w) > 14:
            rows.append(cur); cur = w
        else:
            cur = (cur + " " + w).strip()
    rows.append(cur)
    start = dy if below else dy - (len(rows) - 1) * 16
    spans = "".join(f'<tspan x="0" dy="{start if i == 0 else 16}">{e(r)}</tspan>' for i, r in enumerate(rows))
    return f'<text class="fr-stop-name" text-anchor="middle" y="0">{spans}</text>'

state_word = {"done": "built", "now": "now", "next": "next"}
desc = ". ".join(l["name"] + ": " + ", ".join(f'{p["name"]} ({state_word[p["state"]]})' for p in pts[k]) for k, l in enumerate(lines))
out = [f'<svg class="fr-transit" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-labelledby="fr-transit-desc"><desc id="fr-transit-desc">{e(desc)}.</desc>']
for k, line in enumerate(lines):
    built = future = ""
    for a, b in zip(pts[k], pts[k][1:]):
        mid = (a["x"] + b["x"]) / 2
        seg = f'M{a["x"]:.1f} {a["y"]:.1f} C{mid:.1f} {a["y"]:.1f} {mid:.1f} {b["y"]:.1f} {b["x"]:.1f} {b["y"]:.1f}'
        if b["state"] in ("done", "now"): built += seg
        else: future += seg
    f0 = pts[k][0]
    out.append(f'<g class="fr-line" style="--line: {line["color"]}"><text class="fr-line-name" x="{f0["x"] - 26}" y="{f0["y"] + 5:.0f}" text-anchor="end">{e(line["name"])}</text>')
    if built: out.append(f'<path class="fr-track" d="{built}" pathLength="1"/>')
    if future: out.append(f'<path class="fr-track is-future" d="{future}"/>')
    out.append("</g>")
h = [p for row in pts for p in row if p["name"] == hub]
top = min(p["y"] for p in h) - 13
out.append(f'<rect class="fr-interchange" x="{h[0]["x"] - 13}" y="{top:.0f}" width="26" height="{abs(h[0]["y"] - h[1]["y"]) + 26:.0f}" rx="13"/>')
for k, line in enumerate(lines):
    for p in pts[k]:
        is_hub = p["name"] == hub
        below = (not is_hub and k == 1)
        g = f'<g class="fr-stop is-{p["state"]}" style="--line: {line["color"]}" transform="translate({p["x"]} {p["y"]:.0f})">'
        if p["state"] == "now": g += '<circle class="fr-pulse" r="15"/>'
        g += f'<circle class="fr-dot" r="{8 if is_hub else 7}"/>'
        if not (is_hub and k == 1):
            g += label(p["name"], 30 if below else -22, below)
        out.append(g + "</g>")
svg = "".join(out) + "</svg>"
page = root / "index.html"
text = page.read_text()
new = re.sub(r"(<!-- transit:start -->).*?(<!-- transit:end -->)", lambda m: m.group(1) + svg + m.group(2), text, flags=re.S)
assert new != text or svg in text, "transit markers missing"
page.write_text(new)
print("transit map:", W, "x", H)
