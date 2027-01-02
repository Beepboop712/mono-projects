/* The cairn puzzle, for the Stack power. The rules live in cairn.js, and the rows of cairns themselves are built in
   world.js. This file runs one visit to a row: it takes the taps that lift a stone from one place to another or make
   two cairns change places, takes the number tiles the child adds up for an answer, has the work checked when the
   child says it is done, writes the names and numbers that belong on the row, and gives the hatchling's hints.

   How a row is shown. From the front and only a little from above, as a bar graph is read, so that the heights of
   the cairns can be set against each other. The camera stands back until everything that is set out is in the
   picture: the cairns, the spare pile where there is one, the tally board behind the row, and the hatchling on its
   stone at the right-hand end. The child stands beside the row, out of the way.
   What is written over the picture:
     on each plaque    the name of the cairn that stands there, and with dragon sight how many stones it has
     on the pile       how many spare stones are left
     on the board      the tally, where the problem has one, with a question mark for a line that is worn away, then
                       what one stone stands for, and with dragon sight how many stones there are in all

   How stones are moved. A tap on a cairn or on the spare pile, in the picture or on the row of buttons under it,
   chooses where the next stone comes from: a ring of light goes round that place. Every tap after that, on another
   place, sends one stone there. A tap on the ringed place lets it go again. Where cairns change places, the first
   tap chooses one cairn and the second the other. A place is a number from 0, the leftmost cairn; the pile is -1. */
(function (root) {
  'use strict';
  var H = root.H, THREE = root.THREE, clamp = H.clamp, ease = H.ease;
  var B = H.stack = { active: false };
  var S = null;                            // the visit in progress
  var tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  var PILE = -1, SMALL = 1.3, FLIERS = 8;  // SMALL: the biggest a dragon is drawn while it sits on its stone beside the row
  var KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyR'];      // the keys that add a number tile to the answer
  var ONE = { sheep: 'sheep', birds: 'bird', peats: 'peat' };
  var $ = function (id) { return document.getElementById(id); };

  function name() { return H.state.name; }
  function fill(text) { return text.replace(/\{name\}/g, name()); }
  function say(text, secs) { H.ui.say(name(), text, secs || 5); }
  /* A row's words may depend on the numbers in play, and one variant may bring words of its own. */
  function words(key) { var t = S.v[key] || S.beat[key]; return fill(typeof t === 'function' ? t(S.v) : t); }
  /* Timers and tweens that quietly stop if the child leaves the row. */
  function later(secs, fn) { var me = S; H.wait(secs, function () { if (me && S === me) fn(); }); }
  function anim(dur, upd, done, e) {
    var me = S;
    return H.tween(dur, function (k) { if (S === me) upd(k); }, function () { if (S === me && done) done(); }, e);
  }
  function has(move) { return (S.v.moves || []).indexOf(move) >= 0; }
  function zeros(n) { var a = [], i; for (i = 0; i < n; i++) a.push(0); return a; }
  /* What stands on the floor: the cairns as the child has left them, or as the problem leaves them once it is done. */
  function shown() { return S.end || S.model; }

  /* ---------- starting and leaving ---------- */
  B.start = function (den) {
    if (B.active || H.mode !== 'play') return false;
    var st = H.state, ds = H.replay.record(den), site = den.cairns, p = H.player, C = H.CAIRNROW;      // the den's own record, or a replay's
    if (ds.beatsDone >= den.beats.length) { H.denComplete(den); return false; }
    if (ds.level == null) {
      /* First visit: fix this row's numbers from how the last den went. */
      ds.level = st.level;
      if (ds.level !== site.level) H.fx.shake(0.25, 0.5);
    }
    site.level = ds.level;
    S = { den: den, ds: ds, site: site, level: ds.level, busy: true, hint: 0, tags: [], from: null, bad: [], gen: 0, slot: 0, air: [], pileAir: 0, swap: null, end: null, last: '' };
    /* A full-grown dragon on its stone would lean over the last cairn, so here it draws itself in. */
    S.size = Math.min(H.dragon.size, SMALL);
    H.dragon.group.scale.setScalar(S.size);
    den.stones.forEach(function (s) { s.beam.visible = false; });       // the den stone's tall light would cross the view
    B.active = true;
    H.setMode('puzzle');
    var stand = site.at(6.9, 0.4), mid = site.at(0, C.MID);
    H.placePlayer(stand.x, stand.z, Math.atan2(mid.x - stand.x, mid.z - stand.z));
    p.frozen = true;
    H.ui.showBench(true);
    loadBeat(ds.beatsDone);
    return true;
  };

  B.leave = function (done) {
    if (!S) return;
    var s = S;
    if (!done) {
      s.ds.mistakes += s.model.mistakes;
      s.ds.maxHint = Math.max(s.ds.maxHint, s.hint);
    }
    clearTags();
    s.site.grounded();
    s.site.setDone(s.ds.beatsDone);          // an unfinished problem starts again next time, as it began
    H.dragon.group.scale.setScalar(H.dragon.size);
    S = null; B.active = false; H.workLight = null;
    H.ui.showBench(false); H.ui.closeDream();
    H.cam.clearOverride(1.0);
    H.dragon.follow();
    H.player.frozen = false;
    H.setMode('play');
    H.replay.end(s.den);                      // a row that was being played again goes back to how it was
    H.refreshDens();
    H.save();
  };

  /* ---------- one problem: a row of cairns, and something to do with them or to say about them ---------- */
  function loadBeat(i) {
    var beat = S.den.beats[i], v = beat.variants[S.level], site = S.site, n = S.den.beats.length, C = H.CAIRNROW;
    S.beatIndex = i; S.beat = beat; S.v = v; S.hint = 0; S.sight = false; S.busy = true; S.from = null; S.bad = []; S.end = null; S.swap = null; S.last = '';
    S.gen++; S.air = zeros(v.h.length); S.pileAir = 0;
    S.model = new H.CairnModel(v);
    site.crown(false);
    site.set(v);
    H.workLight = site.at(0, C.MID - 1.5, 4.5);
    H.ui.benchSetup({
      stack: true, title: S.den.name, step: 'Row ' + (i + 1) + ' of ' + n, name: name(), go: H.cairnGo(v),
      places: v.names.length, pile: has('pile'), stones: (v.moves || []).length > 0, swap: has('swap'),
      tiles: (v.tiles || []).map(function (t) { return { n: t, label: H.cairnNum(t), say: t === 0.5 ? 'a half' : String(t) }; })
    });
    writeTags();
    refreshUI();
    aimCamera(1.1);                              // once the tools are laid out, so that the row can be framed clear of them
    perch();
    H.sfx.play('rumble'); H.fx.shake(0.1, 0.6);
    var ask = words('ask');
    later(0.9, function () { say(ask, clamp(ask.length / 12, 9, 18)); });
    later(1.5, function () { S.busy = false; refreshUI(); });
  }

  /* Seat the hatchling on its stone at the right-hand end of the row, looking along the cairns. */
  function perch() {
    var d = H.dragon, C = H.CAIRNROW, at = S.site.perch(0.34 * S.size + 0.03);
    d.script(at, S.site.at(S.site.perchU() - 6, C.MID - 2.5, at.y - S.site.y));
    d.resting = true;
  }

  /* ---------- the names and numbers on the row ---------- */
  function clearTags() { S.tags.forEach(function (t) { H.ui.removeTag(t.el); }); S.tags = []; }
  function tag(cls, kind, place) {
    var el = H.ui.makeTag(cls);
    S.tags.push({ el: el, kind: kind, place: place });
    return el;
  }
  /* Write everything afresh: it is little, and it changes whenever a stone does. */
  function writeTags() {
    var v = S.v, m = S.model, st = shown(), sight = S.sight ? H.cairnSight(v) : '', hid = v.hide || [], fixed = v.fixed || [], e = v.each || 1, html = '', all, el;
    clearTags();
    st.h.forEach(function (cnt, p) {
      var who = st.who[p];
      el = tag('plate' + (S.from === p ? ' on' : '') + (S.bad.indexOf(p) >= 0 ? ' bad' : '') + (fixed.indexOf(who) >= 0 ? ' done' : ''), 'plate', p);
      el.innerHTML = '<span>' + H.escapeHTML(v.names[who]) + '</span>' + (sight === 'heights' ? '<b>' + cnt + '</b>' : '');
    });
    if (S.site.pile) {
      el = tag('spare' + (S.from === PILE ? ' on' : ''), 'spare');
      el.innerHTML = '<span>Spare</span><b>' + st.spare + '</b>';
    }
    if (v.tally) {
      html += '<div class="trow"><em>Tally</em>' + v.names.map(function (nm, i) {
        return '<span>' + H.escapeHTML(nm) + ' <b' + (hid.indexOf(i) >= 0 ? ' class="ask">?' : '>' + v.tally[i]) + '</b></span>';
      }).join('') + '</div>';
    }
    html += '<div class="tkey">1 stone = ' + e + (v.unit ? ' ' + (e === 1 ? ONE[v.unit] || v.unit : v.unit) : '') + '</div>';
    if (sight === 'total') {                     // one number for the whole row, or for the cairns a missing one is the mean of
      all = m.sight().total;
      html += '<div class="tsight">' + (v.clue && v.clue.meanOf ? 'The other cairns: ' : 'In all: ') + all + (all === 1 ? ' stone' : ' stones') + '</div>';
    }
    el = tag('cboard', 'board');
    el.innerHTML = html;
    S.boardEl = el;
  }
  /* Set the stones out as they stand, less any that are still in the air. */
  function redraw() { S.site.draw(shown(), { less: S.air, pileLess: S.pileAir }); }

  /* Frame everything that is set out, from the front, however wide or tall the screen is. The row is put in the gap
     between the words at the top of the screen and the tools at its foot, wherever that gap happens to be. */
  function aimCamera(dur) {
    var cam = H.camera, C = H.CAIRNROW, site = S.site, tall = cam.aspect < 1, el = (tall ? 24 : 18) * Math.PI / 180;
    var vHalf = cam.fov * Math.PI / 360, hHalf = Math.atan(Math.tan(vHalf) * cam.aspect);
    var vh = root.innerHeight || 1, bench = $('bench').getBoundingClientRect(), hud = $('hud').getBoundingClientRect();
    /* Room is left under the words at the top for whoever is speaking: what they say should not lie over the tally. */
    var top = hud.bottom + (tall ? 84 : 96), foot = bench.top > top + 150 ? bench.top - 14 : vh * 0.62, gap = clamp((foot - top) / vh, 0.2, 0.9);
    var span = site.span(), mid = (span[0] + span[1]) / 2, halfW = (span[1] - span[0]) / 2 + (tall ? 0.45 : 0.8);
    var Dw = halfW / Math.tan(hHalf) + 1.3;      // far enough back for both ends to be in the picture
    var room = 0.2, lo, hi, half, D, pass, tagH = 0, shownAs;
    if (S.boardEl) { shownAs = S.boardEl.style.display; S.boardEl.style.display = 'flex'; tagH = S.boardEl.offsetHeight; S.boardEl.style.display = shownAs; }      // a tag is not laid out until it is shown
    /* How much of the screen's height the row takes, from the plaques at its foot to the top of the board, measured
       along the screen. On a small screen the words on the board stand taller than the slate itself: room is left for them. */
    for (pass = 0; pass < 2; pass++) {
      lo = -1.3 * Math.sin(el) - 0.5; hi = (C.BOARD_HI + room) * Math.cos(el) + C.BOARD * Math.sin(el); half = (hi - lo) / 2;
      D = Math.max(Dw, half / (Math.tan(vHalf) * gap));
      room = Math.max(0.2, tagH / (vh / (2 * D * Math.tan(vHalf))) - (C.BOARD_HI - C.BOARD_LO) + 0.25);
    }
    /* The middle of all that, as a height above the row, and how far up the screen from its middle it should sit. */
    var up = (hi + lo) / 2 / Math.cos(el), t = clamp((vh / 2 - (top + foot) / 2) / (vh / 2), -0.6, 0.85) * Math.tan(vHalf);
    var lookUp = up - D * t * Math.cos(el), lookV = C.MID - D * t * Math.sin(el);
    H.cam.setOverride(site.at(mid, lookV - Math.cos(el) * D, lookUp + Math.sin(el) * D), site.at(mid, lookV, lookUp), dur);
  }
  B.onResize = function () { if (S) aimCamera(0.3); };

  /* ---------- lifting stones and changing places ---------- */
  function refuse(res, secs) { H.sfx.play('no'); var t = H.cairnRefused(res); if (t) say(t, secs || 6); }
  function choose(place) { S.from = place; S.site.pick(place); writeTags(); refreshUI(); }
  /* Can a stone be lifted from here? If not, why: in the words of the rules. */
  function source(place) {
    var m = S.model;
    if (place === PILE) return m.spare > 0 ? { ok: true } : { ok: false, why: 'bare', have: 0, n: 1 };
    if ((S.v.fixed || []).indexOf(m.who[place]) >= 0) return { ok: false, why: 'fixed', name: m.name(place) };
    return m.h[place] > 0 ? { ok: true } : { ok: false, why: 'empty', name: m.name(place), have: 0, n: 1 };
  }
  /* One stone through the air, from one place in the row's own frame to another, and down with a tap. */
  function fly(a, b, land) {
    var me = S, gen = S.gen, slot = S.slot = (S.slot + 1) % FLIERS, site = S.site, high = 0.45 + a.distanceTo(b) * 0.13, d = H.dragon.pos, w, n;
    w = site.group.localToWorld(tmpB.copy(a));
    for (n = 0; n < 5; n++) H.fx.emit(H.lerp(d.x, w.x, 0.3 + n * 0.14), H.lerp(d.y, w.y, 0.3 + n * 0.14), H.lerp(d.z, w.z, 0.3 + n * 0.14), 0, 0.5, 0, n % 2 ? H.dragon.fire.light : 0xfff3d6, 0.35, -0.2);      // the hatchling's breath does the lifting
    site.fly(slot, a);
    H.tween(0.26, function (k) {
      if (S !== me || S.gen !== gen) return;
      tmpA.lerpVectors(a, b, k); tmpA.y += high * 4 * k * (1 - k);
      site.fly(slot, tmpA);
    }, function () {
      site.land(slot);
      if (S === me && S.gen === gen) { land(); H.sfx.play('land'); }
    }, ease.inOut);
  }
  function doPick(place) {
    if (!S || S.busy || S.model.solved) return;
    var m = S.model, site = S.site, moves = S.v.moves || [], res, a, b, from = S.from;
    if (!moves.length) { H.sfx.play('no'); say('These cairns stay as they are. They are there to be read.', 5); return; }
    if (place === PILE ? !has('pile') : !(place >= 0 && place < m.h.length)) return;
    if (from === place) { H.sfx.play('pick'); choose(null); return; }                   // tapped again: let go of it
    if (has('swap')) {
      if (from == null) { H.sfx.play('pick'); choose(place); return; }
      doSwap(from, place);
      return;
    }
    if (from == null) {                          // nothing is chosen yet: this is where the next stones come from
      res = source(place);
      if (!res.ok) { refuse(res); return; }
      H.sfx.play('pick'); choose(place);
      return;
    }
    /* A stone goes from the chosen place to this one. */
    if (from !== PILE && place !== PILE && !has('lift')) { H.sfx.play('no'); say('Here a stone comes off the spare pile, or goes back onto it. Nothing changes.', 6); return; }
    res = from === PILE ? m.apply('take', place) : (place === PILE ? m.apply('back', from) : m.apply('lift', from, place));
    if (!res.ok) { refuse(res); return; }
    S.last = 'stone';
    H.sfx.play('pick');
    /* It leaves where it was at once, and is set down where it is going when it lands. */
    a = from === PILE ? site.pileLoc(m.spare) : site.topLoc(from, m.h[from]);
    if (place === PILE) { b = site.pileLoc(m.spare - 1); S.pileAir++; } else { b = site.topLoc(place, m.h[place] - 1); S.air[place]++; }
    redraw();
    fly(a, b, function () { if (place === PILE) S.pileAir--; else S.air[place]--; redraw(); });
    if (!source(from).ok) S.from = null;         // nothing left to lift from there
    site.pick(S.from);
    writeTags(); refreshUI();
  }
  /* Two cairns change places: one goes round in front of the other, each with its name. */
  function doSwap(a, b) {
    var m = S.model, site = S.site, was = { h: m.h.slice(), who: m.who.slice(), spare: m.spare }, res = m.apply('swap', a, b), far = site.u(b) - site.u(a), shift = [];
    if (!res.ok) { refuse(res); return; }
    S.last = 'stone'; S.busy = true; S.from = null; site.pick(null);
    S.swap = { du: [], dv: [] };
    H.sfx.play('whoosh');
    refreshUI();
    anim(0.55, function (k) {
      var bow = Math.sin(Math.PI * k) * 0.95;
      shift[a] = [far * k, -bow]; shift[b] = [-far * k, bow];
      S.swap.du[a] = far * k; S.swap.dv[a] = -bow; S.swap.du[b] = -far * k; S.swap.dv[b] = bow;
      site.draw(was, { shift: shift });
    }, function () {
      S.swap = null;
      redraw(); writeTags();
      H.sfx.play('land');
      S.busy = false; refreshUI();
    }, ease.inOut);
  }
  /* Put back the last thing done to the stones, whole. */
  function doUndo() {
    if (!S || S.busy || !S.model.undo()) return;
    settle();
    H.sfx.play('whoosh');
  }
  function doReset() {
    if (!S || S.busy || S.model.solved) return;
    S.model.reset();                           // the cairns stand as they began, and every tile is taken back. The misses so far are kept
    S.last = '';
    settle();
    H.sfx.play('whoosh');
  }
  /* The stones have changed all at once: nothing is in the air any more, and nothing is chosen. */
  function settle() {
    S.gen++; S.air = zeros(S.v.h.length); S.pileAir = 0; S.from = null; S.swap = null;
    S.site.grounded(); S.site.pick(null);
    redraw(); writeTags(); refreshUI();
  }

  /* ---------- adding up an answer ---------- */
  function doTile(t) {
    if (!S || S.busy || (S.v.tiles || []).indexOf(t) < 0) return;
    var res = S.model.apply('tile', t);
    if (!res.ok) { refuse(res); return; }     // refused: nothing changes, and it is not a miss
    S.last = 'tile';
    H.sfx.play('pick');
    refreshUI();
  }
  function doUntile() {
    if (!S || S.busy || !S.model.untile()) return;
    H.sfx.play('pick');
    refreshUI();
  }
  /* The key that takes one thing back: the last number tile, or the last thing done to the stones, whichever came later. */
  function doBack() {
    if (!S || S.busy) return;
    if ((S.last === 'tile' || !S.model.trail.length) && S.model.tiles.length) doUntile(); else doUndo();
  }

  /* ---------- saying that the work is done ---------- */
  function doCommit() {
    if (!S || S.busy) return;
    var m = S.model, v = S.v, site = S.site, res = m.commit(), last = S.beatIndex === S.den.beats.length - 1, after;
    if (!res.ok && res.why === 'done') return;
    if (!res.ok && res.why === 'blank') { refuse(res, 7); return; }      // nothing has been named yet: not a miss
    S.busy = true; S.from = null; site.pick(null);
    if (!res.ok) {                             // a miss: nothing is moved or taken back, so the work can be mended where it stands
      H.sfx.play('no'); H.fx.shake(0.12, 0.35);
      S.bad = res.wrong ? res.wrong.slice() : (res.why === 'uneven' ? [res.tall, res.short] : []);
      writeTags(); refreshUI();
      say(H.cairnMiss(res, v), 11);
      later(1.6, function () { S.bad = []; writeTags(); S.busy = false; refreshUI(); });
      return;
    }
    /* Done. The row is left as the problem leaves it: built, level, or in order, whatever the child did on the way. */
    S.gen++; S.air = zeros(v.h.length); S.pileAir = 0; site.grounded();
    S.end = H.cairnEnd(v);
    if (last) site.crown(true);                // the last row of a den gets its capstones
    redraw(); writeTags(); refreshUI();
    S.end.h.forEach(function (cnt, p) { var w = site.top(p, cnt, 0.2); H.fx.burst(w.x, w.y, w.z, 0xffe9a8, 12, 2.2, 0.8, 1); });
    H.sfx.play('good');
    after = H.cairnAfter(v);
    later(0.5, function () { say(after, clamp(after.length / 11, 8, 14)); });
    later(0.6, beatComplete);
  }

  /* ---------- hints: look, then dragon sight, then a worked example ---------- */
  function doHint() {
    if (!S || S.busy) return;
    S.hint = Math.min(3, S.hint + 1);
    if (S.hint === 1) {
      H.sfx.play('chirp');
      say(words('hint1'), 10);
    } else if (S.hint === 2) {
      /* Dragon sight counts the stones. What they stand for, and what to do with the numbers, are still the child's to work out. */
      S.sight = true;
      H.sfx.play('sight');
      writeTags();
      aimCamera(0.3);                            // the board may stand a line taller now
      say('Dragon sight! ' + S.model.sight().text, 13);
    } else {
      var dreams = (S.v.words && S.den.dreamsWords) || S.den.dreams;
      H.ui.openDream(dreams[Math.min(S.beatIndex, dreams.length - 1)], name(), 'cairns');
    }
    refreshUI();
  }

  /* ---------- finishing ---------- */
  function beatComplete() {
    var ds = S.ds;
    ds.mistakes += S.model.mistakes;
    ds.maxHint = Math.max(ds.maxHint, S.hint);
    ds.beatsDone = S.beatIndex + 1;
    ds.fills = [];
    S.model.mistakes = 0;
    H.save();
    if (ds.beatsDone < S.den.beats.length) {
      later(6.2, function () { loadBeat(ds.beatsDone); });        // time to read how the answer is reached
    } else {
      var den = S.den;
      S.finishing = true;
      later(5.4, function () { B.leave(true); H.denComplete(den); });
    }
  }

  /* ---------- wiring to the tool buttons and the keyboard ---------- */
  /* What can be done now, in a line: the rules' own words, or what the next tap will do once a place is chosen. */
  function tip() {
    var m = S.model;
    if (S.from == null || m.solved) return H.cairnTip(m);
    if (has('swap')) return 'Now tap the cairn that should change places with ' + m.name(S.from) + '.';
    return 'Lifting from ' + (S.from === PILE ? 'the spare pile' : 'the ' + m.name(S.from) + ' cairn') + '. Tap where each stone should go, or tap it again to let go.';
  }
  function refreshUI() {
    if (!S) return;
    var m = S.model, v = S.v, open = !S.busy && !m.solved;
    H.ui.benchRefresh({
      stack: true, rune: H.escapeHTML(S.beat.rune(v)), tip: tip(), hint: S.hint, idle: open,
      places: m.h.map(function (cnt, p) { return { label: m.name(p), on: S.from === p }; }), pile: { n: m.spare, on: S.from === PILE }, canPick: open,
      undo: open && m.trail.length > 0, tiles: (v.tiles || []).map(function () { return open; }), untile: open && m.tiles.length > 0,
      sum: m.tiles.length ? H.cairnNum(m.sum()) : '?', sumHow: m.tiles.length > 1 ? m.tiles.map(H.cairnNum).join(' + ') : '', go: open && m.ready()
    });
  }

  B.act = function (what, arg) {
    if (!S) return;
    if (what === 'place') doPick(arg);
    else if (what === 'tile') doTile(arg);
    else if (what === 'unstone') doUndo();
    else if (what === 'untile') doUntile();
    else if (what === 'stack') doCommit();
    else if (what === 'reset') doReset();
    else if (what === 'hint') doHint();
    else if (what === 'leave') { if (!S.finishing) B.leave(false); }
  };

  B.key = function (code) {
    if (!S) return;
    var m = /^(?:Digit|Numpad)(\d)$/.exec(code), t = KEYS.indexOf(code), tiles = S.v.tiles || [];
    if (code === 'KeyP' || (m && +m[1] === 0)) doPick(PILE);                            // the number keys choose a cairn, counted from the left, and 0 or P the spare pile
    else if (m && +m[1] <= S.model.h.length) doPick(+m[1] - 1);
    else if (t >= 0 && t < tiles.length) doTile(tiles[t]);                              // the row of letters under them adds a number to the answer
    else if (code === 'Backspace' || code === 'KeyB') doBack();
    else if (code === 'KeyH') doHint();         // saying that the work is done has no key: a stray press would cost a miss
    else if (code === 'Escape') B.act('leave');
  };

  /* A tap on the picture: on a cairn, anywhere from its plaque to its top stone, or on the spare pile. */
  B.tap = function (cx, cy) {
    if (!S || S.busy || S.model.solved) return;
    var m = S.model, site = S.site, C = H.CAIRNROW, n = m.h.length, best = null, bd = 1e9, p, q, x, y0, y1, half, d;
    function at(v3) { q = H.ui.project(v3); return { x: q.x, y: q.y, ok: q.ok }; }
    half = Math.abs(at(site.at(C.GAP, C.MID, 0.3)).x - at(site.at(0, C.MID, 0.3)).x) / 2;      // half the width of one cairn's place, on the screen
    for (p = 0; p < n; p++) {
      q = at(site.foot(p, tmpA)); x = q.x; y1 = q.y + 22;
      y0 = at(site.top(p, Math.max(m.h[p], 3), 0.35, tmpA)).y;
      d = Math.abs(cx - x);
      if (d <= half && cy >= y0 && cy <= y1 && d < bd) { bd = d; best = p; }
    }
    if (best == null && site.pile) {
      q = at(site.pileAt(0.3, tmpA)); x = q.x; y1 = q.y + 22;
      y0 = at(site.pileTop(Math.max(m.spare, 8), 0.35, tmpA)).y;
      if (Math.abs(cx - x) <= half * 1.5 && cy >= y0 && cy <= y1) best = PILE;
    }
    if (best != null) doPick(best);
  };

  B.session = function () { return S; };      // for tests

  /* Per frame: keep every name and number by its place. A cairn that is changing places carries its name with it. */
  B.update = function () {
    if (!S) return;
    var list = S.tags, site = S.site, sw = S.swap, i, T, p;
    for (i = 0; i < list.length; i++) {
      T = list[i];
      if (T.kind === 'plate') site.foot(T.place, tmpA, sw ? sw.du[T.place] || 0 : 0, sw ? sw.dv[T.place] || 0 : 0);
      else if (T.kind === 'spare') site.pileAt(0.3, tmpA);
      else site.boardAt(tmpA);
      p = H.ui.project(tmpA);
      if (!p.ok) { T.el.style.display = 'none'; continue; }
      T.el.style.display = 'flex';
      T.el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) translate(-50%,' + (T.kind === 'board' ? '-100%' : '-11px') + ')';
    }
  };
})(window);
