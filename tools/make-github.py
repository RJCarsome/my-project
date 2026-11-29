#!/usr/bin/env python3
"""Turn the built artifact page into a zero-third-party GitHub Pages site.

usage (run from anywhere):
  python3 -I make-github.py BUILT_HTML OUT_DIR VENDOR_DIR FONT_DIR
    BUILT_HTML : lim/build.html (output of sdd3/build.py)
    OUT_DIR    : e.g. docs/            (index.html, vendor/, fonts/ are written here)
    VENDOR_DIR : folder holding three.min.js, OrbitControls.js, jspdf.umd.min.js (the npm bytes)
    FONT_DIR   : folder holding the 7 woff2 files listed in D-report.md section "Fonts"
What it does: removes the Google Fonts links, points the 3 libraries at ./vendor/ with SRI,
adds ./fonts/fonts.css, adds <meta> CSP (inline scripts allowed by sha256 hash) + no-referrer,
adds doctype/lang/charset/viewport wrapper. Fails loudly if any https:// URL is left in markup.
"""
import sys, os, re, shutil, hashlib, base64
built, out, vend, fonts = sys.argv[1:5]
h = open(built, encoding='utf-8').read()
sri = lambda p: 'sha384-' + base64.b64encode(hashlib.sha384(open(p, 'rb').read()).digest()).decode()
os.makedirs(out + '/vendor', exist_ok=True); os.makedirs(out + '/fonts', exist_ok=True)
for f in ('three.min.js', 'OrbitControls.js', 'jspdf.umd.min.js'): shutil.copy(os.path.join(vend, f), out + '/vendor/' + f)
for f in os.listdir(fonts): shutil.copy(os.path.join(fonts, f), out + '/fonts/' + f)
UR = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"
css = ''
for fam, fn, ws in (("Newsreader", "newsreader", (500, 600)), ("IBM Plex Sans", "ibm-plex-sans", (400, 500, 600)), ("IBM Plex Mono", "ibm-plex-mono", (400, 500))):
    for w in ws:
        css += "@font-face{font-family:'%s';font-style:normal;font-display:swap;font-weight:%d;src:url(./%s-latin-%d-normal.woff2) format('woff2');unicode-range:%s}\n" % (fam, w, fn, w, UR)
open(out + '/fonts/fonts.css', 'w').write(css)
n0 = len(h)
h = re.sub(r'<link rel="preconnect"[^>]*>\n?', '', h)
h, a = re.subn(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>', '<link rel="stylesheet" href="fonts/fonts.css">', h)
for url, f in (('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'three.min.js'),
               ('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js', 'OrbitControls.js'),
               ('https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js', 'jspdf.umd.min.js')):
    tag = '<script src="%s"></script>' % url
    assert tag in h, 'missing ' + tag
    h = h.replace(tag, '<script src="vendor/%s" integrity="%s" crossorigin="anonymous"></script>' % (f, sri(out + '/vendor/' + f)))
assert a == 1, 'font link not found'
left = re.findall(r'https?://[^"\'\s<>)]+', re.sub(r'<script>.*?</script>', '', h, flags=re.S))
left = [u for u in left if 'w3.org' not in u]
assert not left, 'third-party URLs still in markup: %s' % left
hs = ["'sha256-" + base64.b64encode(hashlib.sha256(m.group(1).encode('utf-8')).digest()).decode() + "'"
      for m in re.finditer(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', h, re.S)]
csp = ("default-src 'none'; script-src 'self' " + ' '.join(hs) + "; style-src 'self' 'unsafe-inline'; font-src 'self'; "
       "img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'")
head = ('<!doctype html>\n<html lang="en"><head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
        '<meta http-equiv="Content-Security-Policy" content="%s">\n<meta name="referrer" content="no-referrer">\n' % csp
        + '<meta name="description" content="Rebal&#39;s Test Architectural Programmer: arrange every programme space at true m\u00b2, across floors and in 3D.">\n'
        + '<style>html{color-scheme:light}:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,-apple-system,"Segoe UI",sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>\n')
open(out + '/index.html', 'w', encoding='utf-8').write(head + h + '\n</html>\n')
open(out + '/.nojekyll', 'w').close()
print('wrote', out + '/index.html', '| inline script hashes:', len(hs))
