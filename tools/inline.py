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

# Chapter pages (owner 2026-12-23: the bar's address is real). The bar shows /the-browser etc. as you read; each
# such path is a small page here (GitHub Pages serves /the-browser from the-browser.html) that sends you to that
# chapter, so a copied or reloaded address lands where it should. Their share card names the chapter.
import html as _html
CHAPTER = r'<a href="/([a-z0-9-]+)" data-target="(fr-[a-z0-9-]+)" data-path="[a-z0-9-]+">([^<]+)</a>'
for path, target, label in re.findall(CHAPTER, page):
    title = f"{_html.unescape(label)} · Frown"
    (root / f"{path}.html").write_text(f"""<!DOCTYPE html>
<!-- Built by tools/inline.py: the address frown.lol/{path} is real, and opens the {_html.unescape(label)} chapter. -->
<html lang="en"><head><meta charset="utf-8">
<title>{_html.escape(title)}</title>
<link rel="canonical" href="http://frown.lol/{path}">
<meta property="og:type" content="website"><meta property="og:url" content="http://frown.lol/{path}">
<meta property="og:title" content="{_html.escape(title)}"><meta property="og:site_name" content="frown.lol">
<meta property="og:description" content="Bloat makes us frown. A small browser for Linux, written in C.">
<meta property="og:image" content="http://frown.lol/assets/og.jpg?v=4"><meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0; url=/#{target}">
<script>location.replace('/#{target}');</script>
</head><body><a href="/#{target}">{_html.escape(_html.unescape(label))} · frown.lol</a></body></html>
""")
    print(f"{path}.html")
