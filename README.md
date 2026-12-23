# frown.lol

The homepage of [Frown](https://frown.lol/), a small web browser for Linux written in C. A static site served by GitHub Pages.

- `page.html`, `assets/site.css`, `assets/site.js`: the page's source, in the style of the fridge's Beyond page.
- `index.html` is BUILT: `python3 tools/inline.py` writes it from `page.html` as one self-contained file (CSS, JS and
  images embedded), so a visit is one request and phones never miss an image. Never edit `index.html` by hand.
- `roadmap.json`: the roadmap. After editing it, run `python3 tools/build.py` to redraw the transit map in `page.html`, then `python3 tools/inline.py`.
- Numbers on the page come from Frown's own benchmark notes (12 December 2026); keep them honest when they change.
