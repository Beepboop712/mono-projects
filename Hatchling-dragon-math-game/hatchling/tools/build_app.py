#!/usr/bin/env python3
"""Build The Hatchling as a web app: a page that runs on its own, can be put on a tablet's home screen,
and opens with no network once it has been visited.

    python3 hatchling/tools/build_app.py

The game in hatchling/ stays the only source. This script copies it into hatchling-app/ (beside hatchling/)
and makes the changes a page needs outside claude.ai:

  * Three.js and the two fonts come from local files (hatchling/tools/vendor/), with their licence texts
  * the <claude-share> elements and the claude.ai search description are taken out
  * a manifest, icons, the home screen tags and a service worker that keeps every file are added
  * app.css and app.js (hatchling/tools/app/) add what a tablet needs: safe areas, no zoom, no long-press menu

Nothing under hatchling/ is changed. Standard library only. Run it again after any change to the game.
It stops with a plain message if the game's page no longer looks the way it expects, so that a change
to the page cannot quietly produce an app that asks the internet for something.
"""
import argparse
import hashlib
import html as htmllib
import json
import re
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

TOOLS = Path(__file__).resolve().parent
GAME = TOOLS.parent
APP = TOOLS / 'app'
VENDOR = TOOLS / 'vendor'

NAME = 'The Hatchling'
SHORT_NAME = 'Hatchling'
THEME = '#141a4a'      # the game's navy: outlines and shadows
BACKDROP = '#c98a86'   # the page's own colour, seen before the first picture is drawn
LISTED = False         # False asks search engines not to list the page. Make it True for a public release.

# What the game's page asks the internet for today. If either changes, new local copies are needed.
THREE_TAG = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
FONTS_ASKED = {'Baloo 2': '500;700', 'Lilita One': ''}

# Files fetched once into tools/vendor/ and never changed:
# (file there, where it goes in the app, where it came from, its SHA-256)
VENDORED = [
    ('three/three.min.js', 'vendor/three.min.js',
     'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
     '9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2'),
    ('three/LICENSE', 'licenses/three.js-LICENSE.txt',
     'https://cdn.jsdelivr.net/npm/three@0.128.0/LICENSE',
     '7dddf7c5b8fd10ee654db8857d75d104b5557889aa5a91fc4ca545ea7c07062f'),
    ('baloo-2/baloo-2-latin-wght-normal.woff2', 'fonts/baloo-2-latin-wght-normal.woff2',
     'https://cdn.jsdelivr.net/npm/@fontsource-variable/baloo-2@5.3.0/files/baloo-2-latin-wght-normal.woff2',
     '26fb4610d4bc976d2584ca15e66c11465dbc1f267a10dca668fcb3080dfe59c1'),
    ('baloo-2/baloo-2-latin-ext-wght-normal.woff2', 'fonts/baloo-2-latin-ext-wght-normal.woff2',
     'https://cdn.jsdelivr.net/npm/@fontsource-variable/baloo-2@5.3.0/files/baloo-2-latin-ext-wght-normal.woff2',
     'dfd52ee2e67ff597c9a47238d59adcee2b27d8adf9245e2d53a46dd73db99dde'),
    ('baloo-2/LICENSE', 'licenses/Baloo-2-OFL.txt',
     'https://cdn.jsdelivr.net/npm/@fontsource-variable/baloo-2@5.3.0/LICENSE',
     '273d4bb4d30d7f7011adfa11ee858b1d70a6b1f94cae89e6fa261ed8f1b8839a'),
    ('lilita-one/lilita-one-latin-400-normal.woff2', 'fonts/lilita-one-latin-400-normal.woff2',
     'https://cdn.jsdelivr.net/npm/@fontsource/lilita-one@5.3.0/files/lilita-one-latin-400-normal.woff2',
     'd2575d4fa3632580aafcbcdf6978b3b57e144b90cf5bd9c2c98194f28b869704'),
    ('lilita-one/lilita-one-latin-ext-400-normal.woff2', 'fonts/lilita-one-latin-ext-400-normal.woff2',
     'https://cdn.jsdelivr.net/npm/@fontsource/lilita-one@5.3.0/files/lilita-one-latin-ext-400-normal.woff2',
     'f40903e46b04b3f1f423fd1416e89c17fddaf4c75afc6cb4b2f83c5a487a6db1'),
    ('lilita-one/LICENSE', 'licenses/Lilita-One-OFL.txt',
     'https://cdn.jsdelivr.net/npm/@fontsource/lilita-one@5.3.0/LICENSE',
     '2db08f46f614cf63e96dc99390112b2a1d2c4171370443f510e2163fd4ad40eb'),
]

ICONS = ['favicon-32.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png',
         'apple-touch-icon-152.png', 'apple-touch-icon-167.png', 'apple-touch-icon-180.png']

# The same alphabets Google Fonts splits these fonts into. A file is only read when a letter in its range is shown.
LATIN = ('U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, '
         'U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD')
LATIN_EXT = ('U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, '
             'U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF')


def face(family, weight, file, alphabet):
    return ("@font-face { font-family: '%s'; font-style: normal; font-weight: %s; font-display: swap;\n"
            "  src: url(%s) format('woff2'); unicode-range: %s; }\n" % (family, weight, file, alphabet))


FONTS_CSS = (
    "/* Baloo 2 and Lilita One, read from this folder instead of Google Fonts.\n"
    "   Both are under the SIL Open Font License 1.1: see ../licenses/.\n"
    "   Baloo 2 is one file per alphabet that holds every weight; the game uses 500 and 700, as before. */\n"
    + face('Baloo 2', 500, 'baloo-2-latin-ext-wght-normal.woff2', LATIN_EXT)
    + face('Baloo 2', 500, 'baloo-2-latin-wght-normal.woff2', LATIN)
    + face('Baloo 2', 700, 'baloo-2-latin-ext-wght-normal.woff2', LATIN_EXT)
    + face('Baloo 2', 700, 'baloo-2-latin-wght-normal.woff2', LATIN)
    + face('Lilita One', 400, 'lilita-one-latin-ext-400-normal.woff2', LATIN_EXT)
    + face('Lilita One', 400, 'lilita-one-latin-400-normal.woff2', LATIN)
)

# Only this page's own files may be asked for: the browser refuses anything else.
POLICY = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
          "font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; "
          "base-uri 'self'; form-action 'self'")

# Wording that only makes sense inside claude.ai, in the note for grown-ups about saving: (file, old, new)
WORDING = [
    ('js/cloud.js',
     ", in this browser only, because this view cannot save with a Claude account. '",
     ", in this browser only. '"),
    ('js/cloud.js',
     "It can reach neither a Claude account\\'s saved games nor this browser\\'s storage",
     "This browser\\'s storage cannot be reached"),
]

NOTICES = """The Hatchling: other people's work that travels with this app

Three.js r128 (vendor/three.min.js)
  Copyright 2010-2021 three.js authors. MIT License: licenses/three.js-LICENSE.txt

Baloo 2 (fonts/baloo-2-*.woff2)
  Copyright 2019 The Baloo 2 Project Authors. SIL Open Font License 1.1: licenses/Baloo-2-OFL.txt

Lilita One (fonts/lilita-one-*.woff2)
  Copyright (c) 2011 Juan Montoreano, with Reserved Font Name "Lilita One". SIL Open Font License 1.1: licenses/Lilita-One-OFL.txt

The font files are the ones Google Fonts serves, as packaged by the Fontsource project (versions 5.3.0).
Nothing in them was changed, and they are not sold on their own.
Everything else in this folder is the game itself.
"""


class Stop(Exception):
    """The build cannot go on, and the message says why."""


def need(ok, why):
    if not ok:
        raise Stop(why)


def swap(text, pattern, new, what, times=1):
    """Replace a piece of the page that must be there exactly `times` times."""
    found = len(re.findall(pattern, text))
    need(found == times, 'index.html: expected %d of %s and found %d. The page has changed; '
         'look at make_page() in tools/build_app.py.' % (times, what, found))
    return re.sub(pattern, lambda m: new(m) if callable(new) else new, text)


def make_page(src):
    """The game's page, changed to run on its own. Returns the new page and the scripts it loads."""
    page = src

    # The fonts: check that the page asks for exactly the ones there are local copies of.
    links = re.findall(r'<link rel="stylesheet" href="(https://fonts\.googleapis\.com/[^"]+)">', page)
    need(len(links) == 1, 'index.html: expected one Google Fonts link and found %d.' % len(links))
    asked = {}
    for fam in parse_qs(urlsplit(htmllib.unescape(links[0])).query).get('family', []):
        name, _, axes = fam.partition(':')
        asked[name] = axes.partition('@')[2]
    need(asked == FONTS_ASKED, 'index.html now asks Google Fonts for %r, but the local copies are %r. '
         'Fetch the new font files into tools/vendor/ and update FONTS_ASKED, VENDORED and FONTS_CSS.'
         % (asked, FONTS_ASKED))

    head = ['<meta name="theme-color" content="%s">' % THEME,
            '<meta name="mobile-web-app-capable" content="yes">',
            '<meta name="apple-mobile-web-app-capable" content="yes">',
            '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
            '<meta name="apple-mobile-web-app-title" content="%s">' % SHORT_NAME,
            '<meta name="format-detection" content="telephone=no">',
            '<link rel="manifest" href="manifest.webmanifest">',
            '<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">',
            '<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">',
            '<link rel="apple-touch-icon" sizes="180x180" href="icons/apple-touch-icon-180.png">',
            '<link rel="apple-touch-icon" sizes="167x167" href="icons/apple-touch-icon-167.png">',
            '<link rel="apple-touch-icon" sizes="152x152" href="icons/apple-touch-icon-152.png">',
            '<link rel="preload" as="font" type="font/woff2" href="fonts/baloo-2-latin-wght-normal.woff2" crossorigin>',
            '<link rel="preload" as="font" type="font/woff2" href="fonts/lilita-one-latin-400-normal.woff2" crossorigin>',
            '<link rel="stylesheet" href="fonts/fonts.css">']
    if not LISTED:
        head.insert(0, '<meta name="robots" content="noindex">')
    page = swap(page, r'<link rel="stylesheet" href="https://fonts\.googleapis\.com/[^"]+">', '\n'.join(head),
                'Google Fonts link')

    page = swap(page, r'<meta charset="utf-8">',
                '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="%s">' % POLICY,
                'charset tag')
    page = swap(page, r'<meta name="viewport"[^>]*>',
                '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, '
                'user-scalable=no, viewport-fit=cover">', 'viewport tag')
    # The description written for claude.ai's search becomes an ordinary page description, word for word.
    page = swap(page, r'<meta name="claude:search" content="([^"]*)">',
                lambda m: '<meta name="description" content="%s">' % m.group(1), 'claude:search tag')
    page = swap(page, r'<link rel="stylesheet" href="game\.css">',
                '<link rel="stylesheet" href="game.css">\n<link rel="stylesheet" href="app.css">', 'game.css link')

    # The share buttons belong to claude.ai. The title card gains a few words on whether the game is kept for
    # playing offline; app.css puts them in the card's first row, so the card is no taller than before.
    page = re.sub(r'[ \t]*<claude-share>\s*</claude-share>[ \t]*\n?', '', page)
    page = swap(page, r'(<p class="eyebrow">[^<]*</p>)',
                lambda m: m.group(1) + '\n    <p id="app-note" class="app-note" role="status" hidden></p>',
                'eyebrow line of the title card')

    page = swap(page, re.escape(THREE_TAG), '<script src="vendor/three.min.js"></script>', 'Three.js r128 script tag')
    scripts = re.findall(r'<script src="(js/[A-Za-z0-9_.-]+\.js)"></script>', page)
    need(scripts, 'index.html: found no game scripts.')
    need(len(re.findall(r'<script\b', page)) == len(scripts) + 1,
         'index.html has a script that is neither Three.js nor a file in js/. Decide what the app should do with it.')
    page = swap(page, r'</body>', '<script src="app.js"></script>\n</body>', 'closing body tag')
    return page, scripts


def sha(data):
    return hashlib.sha256(data).hexdigest()


def collect():
    """Every file of the app, as {path: bytes}, and anything worth telling whoever runs this."""
    files, notes = {}, []
    page, scripts = make_page((GAME / 'index.html').read_text(encoding='utf-8'))
    files['index.html'] = page.encode('utf-8')

    css = (GAME / 'game.css').read_text(encoding='utf-8')
    need('url(' not in css and '@import' not in css,
         'game.css now loads another file (url or @import). Decide how the app should get it.')
    files['game.css'] = css.encode('utf-8')

    for name in scripts:
        text = (GAME / name).read_text(encoding='utf-8')
        for path, old, new in WORDING:
            if path != name:
                continue
            if old in text:
                text = text.replace(old, new)
            else:
                notes.append('%s: the wording %r was not found, so it was left as it is. '
                             'Check what the note for grown-ups says about saving.' % (path, old[:48] + '...'))
        files[name] = text.encode('utf-8')

    for name in ('app.css', 'app.js', 'README.md'):
        need((APP / name).is_file(), 'tools/app/%s is missing.' % name)
        files[name] = (APP / name).read_bytes()
    for name in ICONS:
        need((APP / 'icons' / name).is_file(),
             'tools/app/icons/%s is missing. Draw the icons first: python3 hatchling/tools/make_icons.py' % name)
        files['icons/' + name] = (APP / 'icons' / name).read_bytes()
    for here, there, source, digest in VENDORED:
        need((VENDOR / here).is_file(), 'tools/vendor/%s is missing. It came from %s' % (here, source))
        data = (VENDOR / here).read_bytes()
        need(sha(data) == digest, 'tools/vendor/%s is not the file that was fetched (its SHA-256 is %s, expected %s). '
             'It came from %s' % (here, sha(data), digest, source))
        files[there] = data

    files['fonts/fonts.css'] = FONTS_CSS.encode('utf-8')
    files['THIRD-PARTY-NOTICES.txt'] = NOTICES.encode('utf-8')
    files['manifest.webmanifest'] = (json.dumps({
        'name': NAME, 'short_name': SHORT_NAME, 'lang': 'en', 'dir': 'ltr',
        'start_url': './', 'scope': './', 'display': 'fullscreen',
        'background_color': BACKDROP, 'theme_color': THEME,
        'categories': ['games', 'education', 'kids'],
        'icons': [
            {'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png', 'purpose': 'any'},
            {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'any'},
            {'src': 'icons/icon-maskable-192.png', 'sizes': '192x192', 'type': 'image/png', 'purpose': 'maskable'},
            {'src': 'icons/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
        ],
    }, indent=2) + '\n').encode('utf-8')

    # The service worker keeps everything except this folder's notes. The page itself is kept as "./".
    kept = sorted(p for p in files if p != 'README.md')
    stamp = hashlib.sha256()
    for p in kept:
        stamp.update(p.encode('utf-8') + b'\0' + sha(files[p]).encode('ascii') + b'\n')
    build = stamp.hexdigest()[:12]
    need((APP / 'sw.js').is_file(), 'tools/app/sw.js is missing.')
    worker = (APP / 'sw.js').read_text(encoding='utf-8')
    need(worker.count('{{BUILD}}') == 1 and worker.count('{{FILES}}') == 1, 'tools/app/sw.js has lost its two blanks.')
    listed = ['./' if p == 'index.html' else p for p in kept]
    worker = worker.replace('{{BUILD}}', build).replace('{{FILES}}', json.dumps(listed, indent=2))
    files['sw.js'] = worker.encode('utf-8')
    files['build.json'] = (json.dumps({'app': NAME, 'build': build, 'made_by': 'hatchling/tools/build_app.py',
                                       'files': sorted(list(files) + ['build.json'])}, indent=2) + '\n').encode('utf-8')
    return files, build, notes


OUTSIDE = re.compile(r'''https?://(?!www\.w3\.org/)[^\s"'<>)]+|(?:src|href)\s*=\s*["']//|url\(\s*["']?//''')


def check(files):
    """The app must hold every file it names, and name nothing that lives anywhere else."""
    page = files['index.html'].decode('utf-8')
    for ref in re.findall(r'(?:src|href)="([^"]+)"', page):
        need(ref in files, 'index.html names %r, which is not in the app.' % ref)
    need('claude-share' not in page and 'claude:' not in page, 'index.html still holds something meant for claude.ai.')
    for ref in re.findall(r'url\(([^)]+)\)', files['fonts/fonts.css'].decode('utf-8')):
        need('fonts/' + ref in files, 'fonts.css names %r, which is not in the app.' % ref)
    for icon in json.loads(files['manifest.webmanifest'])['icons']:
        need(icon['src'] in files, 'The manifest names %r, which is not in the app.' % icon['src'])
    own = [p for p in files if p.endswith(('.html', '.css', '.js', '.webmanifest')) and not p.startswith('vendor/')]
    for p in sorted(own):
        hit = OUTSIDE.search(files[p].decode('utf-8'))
        need(not hit, '%s names an address outside the app: %s' % (p, hit.group(0) if hit else ''))


def write(out, files):
    """Put the files in place. Only files an earlier build made are ever removed."""
    marker = out / 'build.json'
    old = []
    if out.exists():
        need(out.is_dir(), '%s is not a folder.' % out)
        if marker.is_file():
            try:
                old = [str(p) for p in json.loads(marker.read_text(encoding='utf-8')).get('files', [])]
            except ValueError:
                old = []
        else:
            need(not any(out.iterdir()), '%s holds files this script did not make, so it was left alone. '
                 'Empty it, or build somewhere else with --out.' % out)
    changed = 0
    for rel, data in files.items():
        path = out / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.is_file() or path.read_bytes() != data:
            path.write_bytes(data)
            changed += 1
    gone = 0
    for rel in old:
        path = out / rel
        if rel not in files and '..' not in Path(rel).parts and path.is_file():
            path.unlink()
            gone += 1
            if path.parent != out and not any(path.parent.iterdir()):
                path.parent.rmdir()
    return changed, gone


def main():
    ask = argparse.ArgumentParser(description='Build The Hatchling as a web app that works offline.')
    ask.add_argument('--out', type=Path, default=GAME.parent / 'hatchling-app',
                     help='where to put the app (default: hatchling-app, beside hatchling)')
    ask.add_argument('--check', action='store_true', help='build in memory and report, but write nothing')
    args = ask.parse_args()
    try:
        files, build, notes = collect()
        check(files)
        changed, gone = (0, 0) if args.check else write(args.out, files)
    except Stop as stop:
        print('Not built. ' + str(stop), file=sys.stderr)
        return 1
    size = sum(len(d) for d in files.values())
    print('%s build %s: %d files, %.2f MB' % (NAME, build, len(files), size / 1e6))
    if args.check:
        print('Checked only; nothing was written.')
    else:
        print('Written to %s (%d files new or changed, %d removed)' % (args.out, changed, gone))
    for note in notes:
        print('NOTE: ' + note)
    return 0


if __name__ == '__main__':
    sys.exit(main())
