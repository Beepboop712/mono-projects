# The Hatchling, as a web app

A built copy of the game in `../hatchling/` that runs on its own: no Claude login, nothing fetched from the
internet, and playable offline once it has been opened. Do not edit files here. Change the game in
`hatchling/`, then build again. (This note is kept in `hatchling/tools/app/README.md` and copied in by the build.)

## Build again

From the folder that holds `hatchling/`:

    python3 hatchling/tools/build_app.py

Python 3 only, no packages. It rewrites this folder (only files an earlier build made are ever removed) and
prints a build name such as `7b2056e80919`, also kept in `build.json`. A tablet that already has the game
fetches a new build by itself the next time it opens the game online. The new build takes over at the title
screen, never in the middle of a game.

The build stops with a plain message if the game's page changes in a way it does not know, for example a new
font or another Three.js version. Those need new local copies in `hatchling/tools/vendor/`; the script names
the file and where it came from. The icon is drawn by `python3 hatchling/tools/make_icons.py`, which only
needs running if the icon should change.

## Try it on this computer

    python3 -m http.server 8788 --bind 127.0.0.1 --directory hatchling-app

then open http://127.0.0.1:8788/ in a browser. An address on this computer counts as secure, so offline play
works here. Stop the server with Ctrl+C. In Claude Code the same server is the `hatchling-app` preview entry
in `.claude/launch.json`.

## Put it on a tablet

The contents of this folder have to be on a web address that starts with https. Any host for plain files
will do: there is no server code. Over plain http (for example this computer's address on the home Wi-Fi) a
tablet can play the game but cannot keep it for offline play or add it as an app, and the title card says
"Online only".

Once it is on an https address:

- iPad or iPhone: open the address in Safari, tap Share, then Add to Home Screen. Open the game from the home
  screen once while online. The title card says "Ready to play offline" when every file is on the device.
- Android: open the address in Chrome, then the menu, then Add to Home screen or Install app.

Good to know:

- Saved games stay on the device, up to four of them. On an iPad the home screen app and Safari keep separate
  saved games, so add the game to the home screen first and play from there. Safari may also clear a page's
  saved games after about a week without a visit; it does not do that to a home screen app.
- If there is no sound on an iPad or iPhone, check that silent mode is off. It mutes web pages.
- The page asks search engines not to list it. `LISTED` in `build_app.py` changes that.

## What is different from the game in hatchling/

- Three.js r128 and the fonts (Baloo 2, Lilita One) are local files. Their licences are in `licenses/` and
  `THIRD-PARTY-NOTICES.txt`.
- The `<claude-share>` buttons are gone, and the description written for claude.ai search is an ordinary page
  description with the same words.
- Two sentences in the grown-ups' note about saving no longer mention a Claude account (`WORDING` in
  `build_app.py`).
- Added: `manifest.webmanifest` and `icons/` (home screen), `sw.js` (keeps every file for offline play),
  `app.css` (room for the notch and home bar, no zoom, no long-press menu), `app.js` (starts the service
  worker, wakes the sound again after the tablet was put away), a few words on the title card and a paragraph
  in the journal's grown-ups box about offline play, and a rule that makes the browser refuse any request to
  another host.
- Every other file of the game is copied byte for byte.

## What was checked

On 21 December 2026, build `7b2056e80919`, in a desktop Chromium preview. Everything below was run on a copy
served from a sub-folder; booting, the kept files and opening from them were then repeated on this folder itself,
served from the root of its own address:

- The page boots with no console errors and asks no other host for anything (31 requests, all local).
- A new game can be hatched with the Hatch button and is still there after a reload.
- The service worker keeps all 46 files. With the server answering "not found" for every file, and again
  with the server stopped, the game opened and went on with the saved game.
- A newer build waits while a game is in play and takes over at the next title screen, with one reload.
- The sound engine starts on the first press.
- Touch layout at 1024 by 768, 768 by 1024 and 375 by 812, in play, in a bridge den, at a balance, at a stall,
  talking to a villager and in the journal: nothing leaves the screen. With a pretend status bar and home bar,
  everything pinned to an edge moves in by exactly that much and nothing new overlaps.
- The manifest reads correctly and all eight icon files load.
- The logic checks (`node hatchling/test/check_logic.js`) pass, and nothing in `hatchling/` outside `tools/`
  was changed.

## What was not checked

- A real tablet. Adding to the home screen, full screen, the notch and home bar, pinch and double-tap zoom, the
  long-press menu and sound after switching apps follow the platforms' rules but were only tried in a desktop
  browser with a pretend touch screen.
- How anything sounds. Only that the sound engine starts.
- Safari. The preview is Chromium.

Seen while checking, in the game itself and left as it is:

- A phone held sideways has no layout of its own: there the game shows a card that asks for the phone to be turned upright.

Three other things seen then have since been fixed in the game, and checked at these sizes in the desktop
preview only:

- At 768 by 1024 the objective at the top now takes a row of its own under the other two boxes.
- At 375 by 812 a prompt now stands to the left of the Use button, not under it.
- On a 1024 by 768 screen a first-time player's title card now fits without scrolling.
