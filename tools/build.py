#!/usr/bin/env python3
"""Draw roadmap.json as a transit map (the fridge Beyond page's style) into index.html between the transit markers.
Every line ends at the same interchange, drawn in the last column as one capsule."""
import html, json, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
road = json.loads((root / "roadmap.json").read_text())
hub, lines = road["interchange"], road["lines"]
STEP, LEFT, TOP, GAP = 132, 160, 90, 150
n = len(lines)
levels = [TOP + k * GAP for k in range(n)]
hub_at = {k: [s[0] for s in l["stops"]].index(hub) for k, l in enumerate(lines)}
hub_col = max(hub_at.values())
hub_y0 = (levels[0] + levels[-1]) / 2 - (n - 1) * 17      # the lines bunch together at the shared stop
pts = []
for k, line in enumerate(lines):
    row = []
    for i, (name, state) in enumerate(line["stops"]):
        col = i + hub_col - hub_at[k]
        y = hub_y0 + k * 34 if name == hub else levels[k] + (22 if (col + k) % 3 == 2 else 0)
        row.append({"x": LEFT + col * STEP, "y": y, "name": name, "state": state})
    pts.append(row)
W, H = LEFT + hub_col * STEP + 190, levels[-1] + 110
e = html.escape

def label(name, dy, below, anchor="middle", x=0):
    words, rows, cur = name.split(), [], ""
    for w in words:
        if cur and len(cur) + 1 + len(w) > 14:
            rows.append(cur); cur = w
        else:
            cur = (cur + " " + w).strip()
    rows.append(cur)
    start = dy if below else dy - (len(rows) - 1) * 16
    spans = "".join(f'<tspan x="{x}" dy="{start if i == 0 else 16}">{e(r)}</tspan>' for i, r in enumerate(rows))
    return f'<text class="fr-stop-name" text-anchor="{anchor}" y="0">{spans}</text>'

word = {"done": "built", "now": "now", "next": "next"}
desc = ". ".join(l["name"] + ": " + ", ".join(f'{p["name"]} ({word[p["state"]]})' for p in pts[k]) for k, l in enumerate(lines))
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
hx = LEFT + hub_col * STEP
out.append(f'<rect class="fr-interchange" x="{hx - 13}" y="{hub_y0 - 13:.0f}" width="26" height="{(n - 1) * 34 + 26}" rx="13"/>')
for k, line in enumerate(lines):
    for p in pts[k]:
        is_hub = p["name"] == hub
        g = f'<g class="fr-stop is-{p["state"]}" style="--line: {line["color"]}" transform="translate({p["x"]} {p["y"]:.0f})">'
        if p["state"] == "now": g += '<circle class="fr-pulse" r="15"/>'
        g += f'<circle class="fr-dot" r="{8 if is_hub else 7}"/>'
        if is_hub:
            if k == 0: g += label(p["name"], -22, False)
        else:
            g += label(p["name"], 30 if k % 2 else -22, bool(k % 2))
        out.append(g + "</g>")
svg = "".join(out) + "</svg>"
page = root / "index.html"
text = page.read_text()
new = re.sub(r"(<!-- transit:start -->).*?(<!-- transit:end -->)", lambda m: m.group(1) + svg + m.group(2), text, flags=re.S)
assert "<!-- transit:start -->" in text, "transit markers missing"

# Phones: the same lines as vertical strips, each ending at the interchange.
said = {"done": "built", "now": "being built now", "next": "next"}
strips = ['<div class="fr-strips">']
for line in road["lines"]:
    strips.append(f'<section class="fr-strip" style="--line: {line["color"]}"><h3>{html.escape(line["name"])}</h3><ol>')
    for name, state in line["stops"]:
        hub = ' is-hub' if name == road["interchange"] else ''
        strips.append(f'<li class="is-{state}{hub}">{html.escape(name)}<span class="fr-sr"> ({said[state]})</span></li>')
    strips.append('</ol></section>')
strips.append('</div>')
assert "<!-- strips:start -->" in new, "strips markers missing"
new = re.sub(r"(<!-- strips:start -->).*?(<!-- strips:end -->)", lambda m: m.group(1) + "".join(strips) + m.group(2), new, flags=re.S)
page.write_text(new)
print("transit map:", W, "x", H)
