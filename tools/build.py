#!/usr/bin/env python3
"""Inline add-on modules into the app page.

usage: python3 -I tools/build.py   ->  build/app.html  (the claude.ai artifact page; CDN libs)
The page must contain the marker <!--MODULES--> after its main <script>.
Then: python3 -I tools/make-github.py build/app.html docs tools/vendor tools/fontsrc  (public site)
"""
import os, glob
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(ROOT, 'src/index.html'); out = os.path.join(ROOT, 'build/app.html')
mods = sorted(glob.glob(os.path.join(ROOT, 'src/modules/*.js')))
html = open(src, encoding='utf-8').read()
assert '<!--MODULES-->' in html, 'marker missing'
for m in mods:
    assert '</script' not in open(m, encoding='utf-8').read().lower(), f'{m} contains </script'
libs = '<script src="https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js"></script>\n'
blocks = ''.join(f'<script>/* module: {os.path.basename(m)} */\n{open(m, encoding="utf-8").read()}\n</script>\n' for m in mods)
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w', encoding='utf-8').write(html.replace('<!--MODULES-->', libs + blocks))
print('built', out, 'with', [os.path.basename(m) for m in mods])
