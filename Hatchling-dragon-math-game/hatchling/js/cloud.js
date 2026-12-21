/* Saved games that last between visits, one for each child.

   Every saved game sits in a nest. Nests are kept in this browser when the browser allows it. Where the page is
   opened by someone who is signed in to Claude and may save here, they are also kept with that account, one small
   document for each nest, in a place only that account can read. So the same games come back on another day or
   on another device, and two children playing at once on two devices write to two different documents.

   The rules that keep saved games safe:
   - Nothing is written until the account has answered what it holds. A slow answer is not an empty one.
   - An egg that has not hatched is never written, so a new egg cannot wipe out a real game.
   - Nothing is thrown away because the account does not list it. A game is forgotten only where the account
     holds a note saying that someone removed it on purpose.
   - If one nest holds two different games, one in this browser and one with the account, both are kept:
     the one in this browser moves to a nest of its own.
   - One write at a time, only when something changed, and never more often than every few seconds.
     Walking about is written at most once a minute.

   This file knows nothing about the 3D world, so it can be checked without a browser. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};
  var cloud = H.cloud = {};

  var WAIT = 10000;        // how long the title screen waits for the account before the player may go on
  var SETTLE = 1500;       // a change is given this long to settle before it is written
  var GAP = 5000;          // and writes keep at least this far apart, so a run of sparks is one write, not ten
  var STROLL = 60000;      // with nothing new but the place the child stands, write at most this often
  var RETRY = 3000;        // one more try after a write that did not get through
  var REST = 60000;        // after that, leave the store alone for this long
  var PATH = 'data/users/';        // each person's own corner of the page's store, which nobody else can read
  /* Answers that mean this view may not save here, or that the store is gone for this visit. Trying again cannot help. */
  var STOP = { invalid_argument: 1, quota_exceeded: 1, revoked: 1, not_granted: 1, capability_disabled: 1, capability_removed: 1, transform_error: 1 };

  cloud.NESTS = 4;         // how many saved games the title screen offers to start

  /* Timers go through here so that a test can run the clock by hand. */
  cloud.clock = {
    now: function () { return Date.now(); },
    set: function (fn, ms) { return root.setTimeout(fn, ms); },
    clear: function (id) { root.clearTimeout(id); }
  };

  var hooks = null, coll = null, stop = null, run = 0;
  var seen = {};           // when each nest in this browser was last saved, before this visit began
  var sent = {};           // what the account holds of each nest, as far as this page knows: { key, pos, at }
  var gone = {};           // nests removed in this visit, and when
  var jobs = [];           // nests waiting to be written, or to be marked as removed: { id, gone }
  var waitT = null, planT = null, againT = null, tryT = null, writing = false, retried = false, eager = false, restUntil = 0;

  function reset() {
    cloud.state = 'off';       // off: not begun. looking: waiting for the account. ready: it answered, and games are kept there. local: this browser only.
    cloud.late = false;        // the account is slow to answer: the player need not wait any longer
    cloud.failed = false;      // the last write did not get through
  }
  reset();

  function changed() { if (hooks && hooks.changed) hooks.changed(); }
  function drop(id) { if (id != null) cloud.clock.clear(id); return null; }
  function unhear() { var s = stop; stop = null; if (s) { try { s(); } catch (e) { /* already gone */ } } }

  /* Everything about a game that is worth a write: all of it but the play clock, the place, and the time of saving. */
  function keyOf(st) {
    return JSON.stringify(st, function (k, v) { return this === st && (k === 'time' || k === 'pos' || k === 'savedAt') ? undefined : v; });
  }
  function posOf(st) { return st.pos ? st.pos.x + ',' + st.pos.z : ''; }
  /* A fingerprint of a game. It changes when anything but the play clock does. */
  cloud.print = function (st) { return keyOf(st) + '@' + posOf(st); };

  /* Compare the nests in this browser with what the account holds, and say what to do about each.
     local: [{ id, made, game }], games that have been begun.
     remote: one entry for each document: { id, made, game }, with game null where it could not be read,
       or { id, gone: when } where someone removed that nest on purpose.
     seenAt: when each nest in this browser was last saved before this visit. playing: the id of the nest being
     played right now, or null on the title screen. makeId(): a new nest id.
     The answer lists:
       adopt: nests to take from the account, new ones and newer copies.
       push: ids of nests to write to the account.
       fork: one nest, two games. The game in this browser moves from nest id to a nest of its own, to.
       drop: ids removed on purpose elsewhere and not played since, to be forgotten here.
       same: ids where both sides hold the same save. */
  cloud.merge = function (local, remote, seenAt, playing, makeId) {
    var out = { adopt: [], push: [], fork: [], drop: [], same: [] }, mine = {}, held = {};
    function fork(r) { var to = makeId(); out.fork.push({ id: r.id, to: to }); out.adopt.push(r); out.push.push(to); }
    local.forEach(function (n) { mine[n.id] = n; });
    remote.forEach(function (r) {
      var l = mine[r.id], at, was;
      held[r.id] = true;
      if (r.gone != null) {                                        // removed on purpose
        if (!l) return;
        if ((l.game.savedAt || 0) <= r.gone && playing !== r.id) out.drop.push(r.id);
        else out.push.push(r.id);                                  // played since, or being played now: it stays
        return;
      }
      if (!r.game) { if (l) out.push.push(r.id); return; }        // a document that cannot be read: this browser's copy mends it
      if (!l) { out.adopt.push(r); return; }
      at = r.game.savedAt || 0; was = l.game.savedAt || 0;
      if (!l.game.id || l.game.id !== r.game.id) fork(r);          // two different games in one nest: keep both
      else if (playing === r.id) {
        if (at <= (seenAt[r.id] || 0)) out.push.push(r.id);
        else fork(r);                                              // played on from an older save while a newer one waited: two branches of one game
      } else if (at > was) out.adopt.push(r);
      else if (at === was) out.same.push(r.id);
      else out.push.push(r.id);
    });
    local.forEach(function (n) { if (!held[n.id]) out.push.push(n.id); });
    return out;
  };

  function queue(id, isGone) {
    var i;
    for (i = 0; i < jobs.length; i++) if (jobs[i].id === id) { jobs[i].gone = jobs[i].gone || isGone; return; }
    jobs.push({ id: id, gone: isGone });
  }

  /* The account has answered. Only its first full answer is acted on: after that this visit's games are the ones that count. */
  function heard(snap) {
    var remote = [], todo, now;
    if (cloud.state !== 'looking' || !snap) return;
    if (snap.metadata && snap.metadata.fromCache) return;          // a copy kept from an earlier visit may be out of date: wait for the store itself
    (snap.docs || []).forEach(function (d) {
      var body = d && typeof d.data === 'function' ? d.data() : null, game;
      if (!d || typeof d.id !== 'string') return;
      if (gone[d.id] != null) { if (!(body && body.gone)) queue(d.id, true); return; }      // removed here while the account was slow to answer
      if (body && body.gone) { remote.push({ id: d.id, gone: +body.at || 0 }); return; }
      game = body && body.game && hooks.valid(body.game) && body.game.started ? JSON.parse(JSON.stringify(body.game)) : null;      // what is delivered is frozen, so work on a copy
      remote.push({ id: d.id, made: body ? +body.made || 0 : 0, game: game });
    });
    waitT = drop(waitT); unhear();
    cloud.state = 'ready'; cloud.late = false;
    now = cloud.clock.now();
    remote.forEach(function (r) { if (r.game) sent[r.id] = { key: keyOf(r.game), pos: posOf(r.game), at: now }; });
    todo = cloud.merge(hooks.nests(), remote, seen, hooks.playing(), hooks.makeId);
    hooks.apply(todo);
    todo.push.forEach(function (id) { queue(id, false); });
    pump();
    changed();
  }

  /* The nest on screen. 0: nothing to write. 1: only the place changed. 2: something real changed. */
  function due() {
    var a, s;
    if (cloud.state !== 'ready') return 0;
    a = hooks.active();
    if (!a || !a.game || !a.game.started) return 0;                // an egg that has not hatched is not a game to keep
    s = sent[a.id];
    if (!s || keyOf(a.game) !== s.key) return 2;
    return posOf(a.game) !== s.pos ? 1 : 0;
  }
  function plan(ms) {
    if (planT != null) return;
    planT = cloud.clock.set(function () {
      var a;
      planT = null;
      if (due()) { a = hooks.active(); queue(a.id, false); pump(); }
    }, ms);
  }
  /* Do the next piece of waiting work, one write at a time. force: the page is being put away, so do not hold back. */
  function pump(force) {
    var job = null, nest, key, pos, body, task, wasGone, s, mine = run;
    if (writing || cloud.state !== 'ready' || !coll) return;
    if (!force && (cloud.clock.now() < restUntil || tryT != null)) return;
    tryT = drop(tryT);
    while (jobs.length) {
      job = jobs[0];
      if (job.gone) { body = { v: 1, gone: true, at: gone[job.id] || cloud.clock.now() }; break; }
      nest = hooks.find(job.id);
      if (nest && nest.game && nest.game.started) {
        key = keyOf(nest.game); pos = posOf(nest.game); s = sent[job.id];
        if (!s || s.key !== key || s.pos !== pos) { body = { v: 1, at: nest.game.savedAt || 0, made: nest.made || 0, game: JSON.parse(JSON.stringify(nest.game)) }; break; }
      }
      jobs.shift(); job = null;                                    // the account already has this one as it stands
    }
    if (!job) return;
    wasGone = job.gone;
    writing = true;
    try { task = Promise.resolve(coll.doc(job.id).set(body)); } catch (e) { task = Promise.reject(e); }
    task.then(function () {
      var i;
      if (mine !== run) return;
      writing = false; retried = false; restUntil = 0;
      if (wasGone) delete sent[job.id]; else sent[job.id] = { key: key, pos: pos, at: cloud.clock.now() };
      i = jobs.indexOf(job);
      if (i >= 0 && job.gone === wasGone) jobs.splice(i, 1);       // if it was removed while it was being written, the note still has to be left
      if (cloud.failed) { cloud.failed = false; changed(); }
      if (eager && due()) queue(hooks.active().id, false);         // the page is being put away: do not wait to write what changed meanwhile
      pump(eager);
      cloud.note();
    }, function (err) {
      if (mine !== run) return;
      writing = false;
      refused(err && err.code);
    });
  }
  function refused(code) {
    if (STOP[code]) {                                              // this browser only, for the rest of the visit
      planT = drop(planT); tryT = drop(tryT);
      cloud.state = 'local'; cloud.failed = true;
      changed();
      return;
    }
    /* Anything else is taken for a passing fault: one more try soon, then leave the store alone for a while. */
    if (!retried && code !== 'resource_exhausted') {
      retried = true;
      tryT = drop(tryT);
      tryT = cloud.clock.set(function () { tryT = null; pump(); }, RETRY + Math.random() * 2000);
      return;
    }
    retried = false;
    restUntil = cloud.clock.now() + REST;
    if (!cloud.failed) { cloud.failed = true; changed(); }
  }

  /* Start looking for the saved games. platform: window.claude, or nothing where the page runs on its own.
     h.nests(): the nests in this browser, [{ id, made, game }]. h.find(id): one of them. h.active(): the nest whose
     game is on screen, or null while an egg has not hatched. h.valid(game): can this version load it?
     h.playing(): the id of the nest being played, or null on the title screen. h.makeId(): a new nest id.
     h.apply(plan): carry out what cloud.merge decided. h.changed(): what is said about saving has changed. */
  cloud.begin = function (platform, h) {
    var mine = ++run, tries = 0, both;
    waitT = drop(waitT); planT = drop(planT); againT = drop(againT); tryT = drop(tryT); unhear();
    reset();
    hooks = h; coll = null; writing = false; retried = false; eager = false; restUntil = 0;
    seen = {}; sent = {}; gone = {}; jobs = [];
    h.nests().forEach(function (n) { seen[n.id] = n.game.savedAt || 0; });
    if (!platform || typeof platform.use !== 'function') { cloud.state = 'local'; changed(); return; }
    cloud.state = 'looking';
    waitT = cloud.clock.set(function () {
      waitT = null;
      if (mine === run && cloud.state === 'looking') { cloud.late = true; changed(); }
    }, WAIT);
    /* No saved games in this view: signed out, not allowed, or the store cannot be had. */
    function none() {
      if (mine !== run || cloud.state !== 'looking') return;
      waitT = drop(waitT); againT = drop(againT); unhear();
      cloud.state = 'local'; cloud.late = false;
      changed();
    }
    function listen() {
      try {
        stop = coll.onSnapshot(function (snap) { if (mine === run) heard(snap); }, function (err) {
          if (mine !== run) return;
          stop = null;
          if (cloud.state !== 'looking') return;
          if (STOP[err && err.code] || tries >= 2) { none(); return; }
          tries++;                                                  // the listener is dead, and a new one is the only way back
          againT = cloud.clock.set(function () { againT = null; if (mine === run && cloud.state === 'looking') listen(); }, tries * 5000);
        });
      } catch (e) { stop = null; none(); return; }
      if (cloud.state !== 'looking') unhear();                     // it answered at once
    }
    try { both = Promise.all([platform.use('db'), platform.use('user')]); } catch (e) { none(); return; }
    both.then(function (got) {
      if (mine !== run) return null;
      if (!got[0] || !got[1]) { none(); return null; }
      return Promise.resolve(got[1].id()).then(function (uid) {
        if (mine !== run) return;
        if (!uid) { none(); return; }
        coll = got[0].collection(PATH + uid);                      // this person's own nests, one document each
        listen();
        /* Ask once directly as well, and use whichever full answer comes first. */
        try { Promise.resolve(coll.get()).then(function (snap) { if (mine === run) heard(snap); }, function () { /* the listener reports what is wrong */ }); }
        catch (e) { /* the listener is enough */ }
      });
    }).then(null, none);
    changed();
  };

  /* The game has just been saved in this browser: see whether the account's copy is due as well. */
  cloud.note = function () {
    var d, a, last, now = cloud.clock.now();
    if (cloud.state !== 'ready' || now < restUntil) return;
    eager = false;
    if (jobs.length && !writing && tryT == null) pump();           // left over from a write that did not get through
    d = due();
    if (!d) return;
    a = hooks.active(); last = (sent[a.id] || {}).at || 0;
    if (d === 2) plan(Math.max(SETTLE, GAP - (now - last)));
    else if (now - last >= STROLL) plan(0);
  };
  /* The page is being put away: write now what has not been written. */
  cloud.flush = function () {
    if (!due()) return;
    planT = drop(planT);
    queue(hooks.active().id, false);
    eager = true;
    pump(true);
  };
  /* A saved game was removed on purpose. A note is left with the account so that other devices forget it too. */
  cloud.remove = function (id) {
    var i, known = !!sent[id];
    gone[id] = cloud.clock.now();
    for (i = 0; i < jobs.length; i++) if (jobs[i].id === id) known = true;       // about to be written, or being written now
    if (cloud.state !== 'ready' || !known) return;                 // if the account answers later, heard() leaves the note
    queue(id, true);
    pump();
  };
  /* The title screen holds its button for a moment, until the account has answered or is taking too long. */
  cloud.waiting = function () { return cloud.state === 'looking' && !cloud.late; };

  /* What to tell the player about saving: a short line for the title screen, and a paragraph for grown-ups.
     started: the game on screen has been begun. store: this browser can keep games.
     kept: a new egg is waiting in a nest that still holds a saved game. */
  cloud.words = function (started, store, kept) {
    var s = cloud.state, title, journal;
    var each = ' Each child can have a hatchling of their own: the title screen asks who is playing, and offers a new egg until there are four. ' +
      'Start over begins a new egg in the same nest, and the saved game is replaced when that egg hatches.';
    if (s === 'looking') {
      title = cloud.late ? 'Saved games cannot be reached yet. You can wait a little, or play now.' : 'Looking for saved games...';
      journal = 'The game is still looking for the saved games kept with the Claude account that is signed in. Nothing is written there until it has answered.' +
        (store ? ' Meanwhile progress is kept in this browser.' : '');
    } else if (s === 'ready') {
      if (started) title = 'Your game is saved with your Claude account.';
      else title = kept ? 'Your saved game is kept until the new egg hatches.' : 'Your game will be saved with your Claude account.';
      journal = 'Progress saves by itself. It is kept with this page for the Claude account that is signed in, where only that account can read it, ' +
        'so the games come back on another day or on another device.' + each;
      if (cloud.failed) journal += ' The last save did not get through, and the game will try again.';
    } else if (store) {
      if (started) title = 'Your game is saved in this browser.';
      else title = kept ? 'Your saved game is kept until the new egg hatches.' : 'Your game will be saved in this browser.';
      journal = 'Progress saves by itself, in this browser only, because this view cannot save with a Claude account. ' +
        'It stays until the browser\'s data is cleared, and it does not follow you to another device.' + each;
    } else {
      title = 'This visit cannot be saved.';
      journal = 'Progress cannot be saved in this view. It can reach neither a Claude account\'s saved games nor this browser\'s storage, so the next visit begins with a new egg.';
    }
    return { title: title, journal: journal };
  };
})(typeof window !== 'undefined' ? window : globalThis);
