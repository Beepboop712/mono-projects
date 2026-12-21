/* The Hatchling as a web app: what the page needs when it runs on its own, outside claude.ai.
   tools/build_app.py adds this script after the game's own. It does three things:
   stops the gestures a browser would answer itself, keeps the sound awake on a tablet,
   and keeps the game's files on the device so that it opens with no network. */
(function (root) {
  'use strict';
  var doc = root.document, nav = root.navigator;
  /* Two places say whether the game is kept on this device: a few words on the title card,
     and a paragraph for grown-ups in the journal, after the one about saved games. */
  var note = doc.getElementById('app-note'), about = doc.createElement('p');
  about.hidden = true;
  (function () {
    var after = doc.getElementById('save-note');
    if (after && after.parentNode) after.parentNode.insertBefore(about, after.nextSibling);
  })();
  function say(few, more) {
    if (note) { note.textContent = few; note.hidden = !few; }
    about.textContent = more; about.hidden = !more;
  }
  function atTitle() { return !!(root.H && root.H.mode === 'title'); }
  var asApp = nav.standalone === true ||
    !!(root.matchMedia && root.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);

  /* ---------- gestures ---------- */
  /* Safari's own pinch. (Zooming by double tap and by pinch elsewhere is switched off in app.css.) */
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (n) {
    doc.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false });
  });
  /* A long press, as when Jump is held to glide, must not open a menu. The name field keeps its menu. */
  doc.addEventListener('contextmenu', function (e) {
    var tag = e.target && e.target.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA') e.preventDefault();
  });

  /* ---------- sound ---------- */
  /* The game starts its sound at the first touch. A tablet can stop it again when the app is put away or a call comes in,
     and then only a touch may start it. So every touch checks, which costs nothing while the sound is running. */
  function wakeSound() {
    var ctx = root.H && root.H.sfx && root.H.sfx.ctx;
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed' || !ctx.resume) return;
    try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* the next touch will try again */ }
  }
  ['touchend', 'pointerup', 'click', 'keydown'].forEach(function (n) { doc.addEventListener(n, wakeSound, true); });
  doc.addEventListener('visibilitychange', function () { if (!doc.hidden) wakeSound(); });

  /* ---------- playing with no network ---------- */
  var sw = nav.serviceWorker;
  if (!sw) {
    if (root.isSecureContext === false) {
      say('Online only', 'This address is not secure (it has no https), so the game cannot be kept on this device. It needs the internet every time, and it cannot be added to the home screen as an app.');
    }
    return;
  }
  function ready() {
    say('Ready to play offline', 'This copy of the game is kept on this device, so it opens and plays with no internet connection.' +
      (asApp ? '' : ' To open it like an app, add this page to the home screen: in Safari, tap Share and then Add to Home Screen. In Chrome, open the menu and tap Add to Home screen or Install app.'));
  }
  function failed() {
    say('Offline play not ready', 'The game could not be copied to this device this time, so it still needs the internet. It will try again on the next visit.');
  }
  var kept = !!sw.controller;        // an earlier visit already keeps the files
  var reloading = false;

  /* A newer copy has arrived. Let it in only while the title screen is showing, so a game in play is never swapped. */
  function letIn(reg) { if (reg.waiting && kept && atTitle()) reg.waiting.postMessage('take-over'); }
  sw.addEventListener('controllerchange', function () {
    if (!kept) { kept = true; return; }               // the first copy took its place: this page is already that copy
    if (reloading || !atTitle()) return;
    reloading = true;
    root.location.reload();
  });

  function begin() {
    if (kept) ready();
    else say('Getting ready...', 'The game is being copied to this device so that it can be played with no internet connection. On a first visit that takes a few seconds.');
    sw.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      function watch(w) {
        if (!w) return;
        w.addEventListener('statechange', function () {
          if (w.state === 'installed') letIn(reg);
          else if (w.state === 'redundant' && !reg.active) failed();
        });
      }
      watch(reg.installing);
      reg.addEventListener('updatefound', function () { watch(reg.installing); });
      letIn(reg);
      return sw.ready;
    }).then(function () {
      ready();
      /* Ask the device not to clear the saved games when it runs short of room. Only as an app, where no one is asked. */
      if (asApp && nav.storage && nav.storage.persist) nav.storage.persist().catch(function () {});
    }, failed);
  }
  if (doc.readyState === 'complete') begin(); else root.addEventListener('load', begin);
})(window);
