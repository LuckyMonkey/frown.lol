#!/usr/bin/env python3
"""Write index.html from page.html as ONE self-contained file (owner 2026-12-23: lean, fast, loads right on phones):
the stylesheet and script go inline, and every image the page or script uses is embedded as a data: URI, so a visit is
a single request and nothing can fail to load later. Favicons and the share card stay as files (browsers and link
previews fetch them on their own). Run after editing page.html, assets/site.css or assets/site.js:
    python3 tools/build.py   # only after editing roadmap.json
    python3 tools/inline.py
"""
import base64, mimetypes, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
page = (root / "page.html").read_text()
css = (root / "assets/site.css").read_text()
js = (root / "assets/site.js").read_text()
KEEP = {"assets/icons/apple-touch-icon.png", "assets/icons/favicon-32.png", "assets/og.jpg"}

def data_uri(rel):
    rel = rel.split("?")[0]
    path = root / rel
    kind = mimetypes.guess_type(path.name)[0] or ("image/webp" if path.suffix == ".webp" else "application/octet-stream")
    return f"data:{kind};base64," + base64.b64encode(path.read_bytes()).decode()

def swap(m):
    attr, rel = m.group(1), m.group(2)
    if rel.split("?")[0] in KEEP or rel.startswith(("http", "#", "data:")) or not rel.startswith("assets/"):
        return m.group(0)
    return f'{attr}="{data_uri(rel)}"'

out = re.sub(r'<link rel="stylesheet" href="assets/site\.css[^"]*">', lambda m: "<style>\n" + css + "\n</style>", page)
js = re.sub(r"'(assets/(?:art|icons|shots)/[^']+)'", lambda m: "'" + data_uri(m.group(1)) + "'", js)
out = re.sub(r'<script src="assets/site\.js[^"]*" defer></script>', lambda m: "<script>\n" + js.replace("</script", "<\\/script") + "\n</script>", out)
out = re.sub(r'(src|href)="([^"]+)"', swap, out)
out = out.replace(' loading="lazy"', "")
left = re.findall(r'(?:src|href)="(assets/[^"]+)"', out)
left = [l for l in left if l.split("?")[0] not in KEEP]
assert not left, f"still linked: {left}"
out = "<!-- Built by tools/inline.py from page.html: edit page.html and assets/, then rerun. -->\n" + out
(root / "index.html").write_text(out)
print(f"index.html {len(out.encode()) / 1024:.0f} KiB")
