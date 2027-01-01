/* Game state, saving, the rules that tie dens to scales, and the main loop. */
(function (root) {
  'use strict';
  var H = root.H, W = H.W, THREE = root.THREE;
  var SAVE_KEY = 'hatchling.save.v1';          // the one saved game of earlier versions, still read
  var NESTS_KEY = 'hatchling.nests.v1';        // every saved game kept in this browser, one nest for each child
  var $ = function (id) { return document.getElementById(id); };
  var canvas, last = 0, clock = 0, saveT = 0, guideT = 0, lastW = 0, lastH = 0, spireSeen = W.ISLES.map(function () { return false; });
  /* nests: the saved games, [{ id, made, game }]. cur: the nest on screen, which holds no game yet while a first egg waits.
     picked: the player chose who is playing in this visit, so a late answer from the account leaves the screen alone. */
  var savedPrint = '', saveHooks = null, nests = [], cur = null, picked = false;

  /* ---------- state ---------- */
  /* math: the level the player chose, 0 to 4 (shown as 1 to 5). level: the level the next den will use,
     which drifts one above or below the chosen one with how the last den went.
     awake: which Elders have been woken. road: the black roads have risen.
     forge: the hatchling has reached Cinder Isle. beam: it has reached Lantern Wood. scale: it has reached Saffron Sands.
     balance: it has reached Jade Jungle.
     away: where the child was standing when they flew home to the nest, so that they can fly back.
     told: which telling of the rules for earning sparks this game has been given (see shop.js).
     ended: how many Elders were awake when the Gathering (ending.js) was seen, or 0 if it has not been.
     folk: which villagers have been met, and which of their wonders have been heard.
     marks: for each den that has been played again, the best result at each level of numbers (see replay.js).
     id: which game this is, so that two copies of one game can be told from two different games.
     savedAt: when it last changed, which says which of two copies is the newer. */
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function freshState() {
    var dens = {};
    H.DENS.forEach(function (d) { dens[d.id] = { level: null, beatsDone: 0, mistakes: 0, maxHint: 0, medal: null, fills: [] }; });
    return {
      v: 1, id: newId(), name: 'Ember', started: false, math: 1, level: 1, dens: dens, sparks: [], bonus: 0, awake: W.ISLES.map(function () { return false; }), road: false, forge: false, beam: false, scale: false, balance: false,
      time: 0, sound: true, music: true, pos: null, away: null, ended: 0, dunked: false, singed: false, shop: H.shop.fresh(), folk: H.folk.fresh(), marks: H.replay.fresh(), told: H.shop.EARN.rules, savedAt: 0
    };
  }
  function validState(s) { return !!s && s.v === 1 && !!s.dens && Array.isArray(s.sparks); }
  /* A game saved before Cinder Isle existed knew one isle and one Elder. Bring it up to date and keep every scale. */
  function upgrade(s) {
    var fresh = freshState();
    H.DENS.forEach(function (d) { if (!s.dens[d.id]) s.dens[d.id] = fresh.dens[d.id]; });
    if (!Array.isArray(s.awake)) s.awake = [!!s.elderAwake, false];
    delete s.elderAwake;
    while (s.awake.length < W.ISLES.length) s.awake.push(false);          // games saved before the newer isles knew fewer Elders
    if (s.road == null) s.road = !!s.awake[0];
    if (s.forge == null) s.forge = false;
    if (s.beam == null) s.beam = false;
    if (s.scale == null) s.scale = false;
    if (s.balance == null) s.balance = false;
    if (s.music == null) s.music = true;
    if (typeof s.math !== 'number') s.math = 1;                    // games begun before there were levels started at what is now level 2
    s.math = H.clamp(Math.round(s.math), 0, H.LEVELS - 1);
    s.level = H.clamp(typeof s.level === 'number' ? Math.round(s.level) : s.math, 0, H.LEVELS - 1);
    s.shop = H.shop.mend(s.shop);
    s.away = H.shop.mendAway(s.away);                             // where the child flew home from, if they did; older games have none
    s.folk = H.folk.mend(s.folk);                                 // games saved before there were villages
    s.marks = H.replay.mend(s.marks, s.dens);                     // games saved before dens could be played again have no marks
    if (typeof s.bonus !== 'number') s.bonus = 0;
    s.ended = H.ending.mend(s.ended);                             // how many Elders were awake when the Gathering was seen: older games have not seen it
    if (typeof s.told !== 'number') s.told = 1;                   // a game from before wonders and Elders paid: it is told once, on its next visit
    if (typeof s.time !== 'number') s.time = 0;
    if (typeof s.id !== 'string' || !s.id) s.id = newId();        // games saved before there were ids
    if (typeof s.savedAt !== 'number') s.savedAt = 0;
    s.started = !!s.started;
    s.name = cleanName(s.name);
    return s;
  }
  function nestOf(id) { for (var i = 0; i < nests.length; i++) if (nests[i].id === id) return nests[i]; return null; }
  function newNestId() { return 'n' + newId(); }
  /* The nest played most recently. */
  function latest() {
    var best = null;
    nests.forEach(function (n) { if (!best || (n.game.savedAt || 0) > (best.game.savedAt || 0)) best = n; });
    return best;
  }
  function scalesOf(game) { return H.DENS.filter(function (d) { return d.kind === 'den' && game.dens[d.id] && game.dens[d.id].medal; }).length; }
  /* The saved games kept in this browser. A game saved before there were nests becomes the first nest. */
  function readNests() {
    var out = { last: null, nests: [] }, raw, d, s;
    try {
      raw = root.localStorage.getItem(NESTS_KEY); d = raw ? JSON.parse(raw) : null;
      if (d && d.v === 1 && Array.isArray(d.nests)) {
        d.nests.forEach(function (n) {
          if (n && typeof n.id === 'string' && n.id && validState(n.game) && n.game.started) out.nests.push({ id: n.id, made: +n.made || 0, game: upgrade(n.game) });
        });
        out.last = typeof d.last === 'string' ? d.last : null;
        return out;
      }
      raw = root.localStorage.getItem(SAVE_KEY); s = raw ? JSON.parse(raw) : null;
      if (validState(s) && s.started) { out.nests.push({ id: 'save', made: 0, game: upgrade(s) }); out.last = 'save'; }
    } catch (e) { /* nothing kept here */ }
    return out;
  }
  function writeNests() {
    try { root.localStorage.setItem(NESTS_KEY, JSON.stringify({ v: 1, last: cur, nests: nests })); } catch (e) { /* this browser keeps nothing; the account may */ }
  }
  function storeWorks() {
    try { root.localStorage.setItem(SAVE_KEY + '.try', '1'); root.localStorage.removeItem(SAVE_KEY + '.try'); return true; }
    catch (e) { return false; }
  }
  /* What to show first: the nest played last in this browser.
     hot: the game handed over when a new version of the page replaced the one being played. It is the newest there is. */
  function loadAll(hot) {
    var d = readNests(), g = hot && (hot.game || hot), id = (hot && typeof hot.nest === 'string' && hot.nest) || 'save', n;
    nests = d.nests;
    if (validState(g) && g.started) {
      g = upgrade(g);
      n = nestOf(id);
      if (n) n.game = g; else nests.push({ id: id, made: +hot.made || 0, game: g });
      cur = id;
      return g;
    }
    n = nestOf(d.last) || latest();
    cur = n ? n.id : newNestId();
    return n ? n.game : freshState();
  }
  /* Saving happens by itself: in this browser straight away, and with the player's Claude account where that
     is allowed (cloud.js). An egg that has not hatched is not saved, so it cannot replace a game that has been played. */
  H.save = function () {
    var st = H.state, p = H.player, print, n;
    if (!st || !st.started) return;
    H.replay.bank();                                              // a den played again to its end: its mark is kept from this moment
    if (p && H.mode === 'play') st.pos = { x: Math.round(p.safe.x * 10) / 10, z: Math.round(p.safe.z * 10) / 10 };
    print = H.cloud.print(st);
    if (print !== savedPrint) { savedPrint = print; st.savedAt = Date.now(); }
    n = nestOf(cur);
    if (n) n.game = st; else nests.push({ id: cur, made: Date.now(), game: st });        // a new egg has hatched: its nest is kept from now on
    writeNests();
    H.cloud.note();
  };
  /* What the title screen and the journal say about saving. kept: a new egg is waiting in a nest that still holds a saved game. */
  H.saveWords = function () {
    var st = H.state, kept = !st.started && !!nestOf(cur), w = H.cloud.words(st.started, H.canStore, kept);
    w.kept = kept;
    return w;
  };
  /* For the title screen's "Who is playing?": every saved hatchling, oldest nest first, and whether a new egg is on offer. */
  H.nestList = function () {
    var list = nests.slice().sort(function (a, b) { return (a.made - b.made) || (a.id < b.id ? -1 : 1); }).map(function (n) {
      return { id: n.id, name: n.game.name, scales: scalesOf(n.game), on: n.id === cur };
    });
    return { list: list, egg: nests.length < H.cloud.NESTS || !nestOf(cur), eggOn: !nestOf(cur) };
  };
  function cleanName(s) { return String(s || '').replace(/[^A-Za-z0-9 '\-]/g, '').trim().slice(0, 12) || 'Ember'; }

  /* Scales earned: one for each den, five to an isle. */
  H.scalesOn = function (isle) {
    return H.densOn(isle, 'den').filter(function (d) { return H.state.dens[d.id].medal; }).length;
  };
  H.scales = function () { return W.ISLES.reduce(function (n, I) { return n + H.scalesOn(I.id); }, 0); };
  /* Sparks: every one ever earned, and how many are left to spend at the traders' stalls. */
  H.sparksEarned = function () { return H.shop.earned(H.state); };
  H.sparkCount = function () { return Math.max(0, H.sparksEarned() - H.state.shop.spent); };

  /* The den in progress, whichever power it uses: a bridge to mend, a lantern ring to light, a tile court to lay, or a balance to weigh. */
  function inDen() { return H.puzzle.active || H.beam.active || H.court.active || H.weigh.active; }
  function denNow() { return H.beam.active ? H.beam : (H.court.active ? H.court : (H.weigh.active ? H.weigh : H.puzzle)); }
  function leaveDen() { if (inDen()) denNow().leave(false); }
  H.denAct = function (what, arg) { if (inDen()) denNow().act(what, arg); };

  /* Dens that have not been visited yet take their holes, or their lanterns, from the level the next den will use. */
  function relayBridges() {
    var st = H.state;
    H.DENS.forEach(function (den) {
      var site = den.ring || den.court || den.balance || den.bridge;
      if (st.dens[den.id].level == null && site.level !== st.level) site.setLevel(st.level);
    });
  }
  /* The player picks a math level, at the start or later in the journal. Dens already begun keep their numbers. */
  H.setMathLevel = function (i) {
    var st = H.state;
    st.math = st.level = H.clamp(Math.round(i), 0, H.LEVELS - 1);
    relayBridges();
    H.ui.renderLevels();
    H.save();
  };

  /* Everything that follows from the state: stamina, the hatchling's size and back plates. */
  function derived() {
    var st = H.state, a = H.scalesOn(0), b = H.scalesOn(1), c = H.scalesOn(2), d = H.scalesOn(3), e = H.scalesOn(4), p = H.player;
    p.staminaMax = 100 + 20 * (a + b + c + d + e) + 40 * st.awake.filter(Boolean).length;
    H.dragon.setSize(0.9 + 0.08 * a + 0.04 * (b + c + d) + 0.02 * e + (st.awake[0] ? 0.35 : 0) + (st.awake[1] ? 0.2 : 0) + (st.awake[2] ? 0.2 : 0) + (st.awake[3] ? 0.2 : 0) + (st.awake[4] ? 0.1 : 0));
    H.dragon.setPlates(H.DENS.filter(function (d) { return d.kind === 'den'; }).map(function (d) { return st.dens[d.id].medal; }));
    H.dragon.setGrown(H.ending.seen(st));
  }
  /* For the ending: show again what follows from the saved game. */
  H.refreshState = function () { derived(); H.ui.setObjective(objectiveText()); };
  function showSparks() {
    var st = H.state;
    H.sparks.forEach(function (s) { s.taken = st.sparks.indexOf(s.id) >= 0; s.mesh.visible = !s.taken && (!s.road || st.road); });
  }
  /* Set one den out in the world: at one level of numbers, with so many of its problems solved and, on a bridge,
     these planks or chains in its holes. */
  H.layDen = function (den, level, beats, fills) {
    if (den.ring) { den.ring.setLevel(level); den.ring.setDone(beats); return; }
    if (den.court) { den.court.level = level; den.court.setDone(beats); return; }
    if (den.balance) { den.balance.level = level; den.balance.setDone(beats); return; }
    den.bridge.setLevel(level);
    var all = H.wholeFills(den.bridge.gaps, beats, fills, den.power === 'forge');      // no hole of a finished part stays open
    all.forEach(function (f) { den.bridge.fill(den.bridge.gaps[f[0]], f[1], f[2]); });
    return all;
  };
  /* Set a den out as the saved game has it. A den not yet visited shows what it would hold today. */
  H.showDen = function (den) {
    var st = H.state, ds = st.dens[den.id];
    var all = H.layDen(den, ds.level == null ? st.level : ds.level, ds.beatsDone, ds.fills);
    if (all && all.length !== (ds.fills || []).length) ds.fills = all;      // a plank the record had lost is written back
  };
  function applyState() {
    var st = H.state;
    H.isleNow = W.isleOf(H.player.x);
    H.DENS.forEach(function (den) { H.showDen(den); });
    H.elders.forEach(function (e, i) { e.set(st.awake[i] ? 1 : 0); });
    H.roads.forEach(function (r) { r.set(st.road ? 1 : 0); });
    showSparks();
    derived();
    H.wear.apply();
    H.folk.apply();
    H.player.stamina = H.player.staminaMax;
    H.refreshDens();
    H.ui.renderScales();
    H.ui.setObjective(objectiveText());
  }

  function objectiveText() {
    var st = H.state, i = H.isleNow, n = H.scalesOn(i);
    if (st.awake.every(Boolean)) {
      return H.ending.due(st) ? 'The Elders are gathering at your nest. Fly home from your journal.' : 'The isles are yours. Ride ' + st.name + ' anywhere from your journal.';
    }
    if (st.awake[i]) {
      /* Name the nearest isle each way that still has an Elder asleep. */
      var here = W.ISLES[i].cx, left = W.ISLES.filter(function (I) { return !st.awake[I.id]; }).sort(function (p, q) { return Math.abs(p.cx - here) - Math.abs(q.cx - here); });
      var west = left.filter(function (I) { return I.cx < here; })[0], east = left.filter(function (I) { return I.cx > here; })[0];
      if (west && east) return 'Roads lead east to ' + east.name + ', west to ' + west.name;
      return 'Follow the black road ' + (west ? 'west to ' + west.name : 'east to ' + east.name);
    }
    if (i === 0) {
      if (n >= 4) return 'Wake the Elder: cross from the lagoon rim to the spire';
      if (n === 0) return 'Follow the blue light to a dragon den';
      return n + ' of 5 scales. Find the next den';
    }
    if (i === 1) {
      if (n >= 4) return 'Wake the Forge Elder on the crater spire';
      if (n === 0) return 'Follow the blue light to a crystal den';
      return n + ' of 5 scales on Cinder Isle. Find the next den';
    }
    if (i === 4) {
      if (n >= 4) return 'Weigh the pods of the Great Balance to wake the Elder of the Jungle';
      if (n === 0) return 'Follow the blue light to a balance';
      return n + ' of 5 scales in Jade Jungle. Find the next balance';
    }
    if (i === 3) {
      if (n >= 4) return 'Lay the Great Court to wake the Elder of the Sands';
      if (n === 0) return 'Follow the blue light to a tile court';
      return n + ' of 5 scales in Saffron Sands. Find the next court';
    }
    if (n >= 4) return 'Light the Great Ring to wake the Elder of the Wood';
    if (n === 0) return 'Follow the blue light to a lantern ring';
    return n + ' of 5 scales in Lantern Wood. Find the next ring';
  }

  /* The next thing to do on an isle: its first unsolved den, or its Elder once the hatchling is strong enough. */
  function nextDen(isle) {
    var st = H.state, list = H.densOn(isle), i;
    if (st.awake[isle]) return null;
    if (H.scalesOn(isle) < 4) {
      for (i = 0; i < list.length; i++) if (list[i].kind === 'den' && !st.dens[list[i].id].medal) return list[i];
    }
    return list[list.length - 1];
  }

  /* The isles stand in a row from west to east, joined by the black roads. */
  var ROW = W.ISLES.slice().sort(function (p, q) { return p.cx - q.cx; }).map(function (I) { return I.id; });
  /* What the hatchling can smell: the next den on this isle. With nothing left here, the way along a black road
     towards the nearest isle that still has dens. */
  function updateGuide() {
    var st = H.state, p = H.player, here = H.isleNow, den = nextDen(here), best = null, bd = Infinity, goal = -1, gd = Infinity, R = null, next, step, from, to;
    if (H.ending.due(st)) { H.guideTarget = here === 0 ? { x: H.egg.x, y: H.egg.y + 1.2, z: H.egg.z } : null; return; }      // every Elder is awake: the way is home
    if (!den) {
      W.ISLES.forEach(function (I) {             // the nearest isle with something left to do
        var d = Math.abs(I.cx - p.x);
        if (I.id !== here && nextDen(I.id) && d < gd) { gd = d; goal = I.id; }
      });
      if (!st.road || goal < 0) { H.guideTarget = null; return; }
      next = ROW[ROW.indexOf(here) + (W.ISLES[goal].cx > W.ISLES[here].cx ? 1 : -1)];       // the isle next along the row, that way
      W.ROADS.forEach(function (r) { if ((r.isle === next && r.from === here) || (r.isle === here && r.from === next)) R = r; });
      if (!R) { H.guideTarget = null; return; }
      /* The end to step on at, the end to step off at, and which way that is along x. */
      from = Math.abs(R.ax - W.ISLES[here].cx) < Math.abs(R.bx - W.ISLES[here].cx) ? R.ax : R.bx; to = from === R.ax ? R.bx : R.ax; step = to > from ? 1 : -1;
      H.guideTarget = { x: (p.x - from) * step > -4 ? to + 1.5 * step : from - 1.5 * step, y: R.y, z: R.az };      // already on the road: aim for its far end
      return;
    }
    den.stones.forEach(function (s) { var d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; } });
    H.guideTarget = best;
  }

  /* The child has crossed from one isle to the other. */
  function setIsle(i) {
    H.isleNow = i;
    H.ui.renderScales();
    H.ui.setObjective(objectiveText());
    updateGuide();
  }
  /* First steps on a new isle: another of the hatchling's breaths wakes. */
  function arrive(isle) {
    var st = H.state, name = st.name, d = H.dragon.pos;
    if (isle === 1) st.forge = true; else if (isle === 2) st.beam = true; else if (isle === 3) st.scale = true; else st.balance = true;
    H.fx.burst(d.x, d.y, d.z, 0xfff3d6, 30, 3, 1.0, 1);
    H.fx.burst(d.x, d.y, d.z, [0, 0xff8a2a, 0xc8ff9a, 0xffd27a, 0xb0ffd0][isle], 24, 2.2, 1.2, 1);
    H.sfx.play('sight'); H.sfx.play('chirp');
    if (isle === 4) H.ui.say(name, 'Jade Jungle! ' + name + ' lands on one end of a fallen branch, and with a puff of its breath both ends hang level. Its Balance breath is awake. Blue lights mark the balances.', 11);
    else if (isle === 3) H.ui.say(name, 'Saffron Sands! ' + name + ' puffs at a pebble, and it swells to twice its size. Another puff and it is small again. Its Scale breath is awake. Blue lights mark the tile courts.', 11);
    else if (isle === 1) H.ui.say(name, 'Cinder Isle! ' + name + ' breathes in the heat and sneezes a white-hot spark. Its Forge breath is awake. Blue lights mark the crystal dens.', 10);
    else H.ui.say(name, 'Lantern Wood! ' + name + ' blinks in the green dusk, and a thin beam of light slips out with its breath. Its Beam breath is awake. Blue lights mark the lantern rings.', 11);
    H.save();
  }

  H.setMode = function (m) {
    H.mode = m;
    document.body.classList.toggle('in-den', m === 'puzzle');
    document.body.classList.toggle('in-shop', m === 'shop');
    document.body.classList.toggle('in-talk', m === 'talk');
    H.ui.modeChanged(m);
  };

  /* ---------- what happens as the child walks about ---------- */
  function interactions(dt) {
    var p = H.player, st = H.state, ui = H.ui, best = null, bd = 3.7, label = null, action = null, again, i, s, d;
    /* Every Elder is awake and the child has come home: the Gathering begins. */
    if (H.ending.due(st) && p.onGround && !p.frozen && H.isleNow === 0 && Math.hypot(p.x - H.egg.x, p.z - H.egg.z) < 13) { ui.prompt(null); H.ending.start(false); return; }
    for (i = 0; i < H.stones.length; i++) {
      s = H.stones[i]; d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < bd && Math.abs(p.y - s.y) < 3) { bd = d; best = s; }
    }
    if (best && p.onGround && !p.frozen) {
      var den = best.den, ds = st.dens[den.id];
      var ring = den.power === 'beam', court = den.power === 'scale', bal = den.power === 'balance';
      if (!ds.medal && ds.beatsDone >= den.beats.length) H.denComplete(den);        // finished but never rewarded
      else if (den.kind === 'elder') {
        var who = ['Elder', 'Forge Elder', 'Elder of the Wood', 'Elder of the Sands', 'Elder of the Jungle'][den.isle], have = H.scalesOn(den.isle);
        if (!ds.medal && have < 4) {
          label = 'Read the ' + who + '\'s stone';
          action = function () {
            ui.say('Stone', 'The ' + who + ' sleeps deeply. A hatchling with 4 scales' + ['', ' from Cinder Isle', ' from Lantern Wood', ' from Saffron Sands', ' from Jade Jungle'][den.isle] + ' could wake it. ' + st.name + ' has ' + have + '.', 7);
          };
        } else if (!ds.medal) {
          label = ring ? 'Light the Great Ring' : (court ? 'Lay the Great Court' : (bal ? 'Weigh the pods of the Great Balance' : 'Mend the ' + who + '\'s causeway'));
          action = function () { if (ring) H.beam.start(den); else if (court) H.court.start(den); else if (bal) H.weigh.start(den); else H.puzzle.start(den, 0); };
        }
      } else if (!ds.medal) {
        if (ring) label = (ds.beatsDone > 0 ? 'Go on lighting ' : 'Light the lanterns of ') + den.name;
        else if (court) label = (ds.beatsDone > 0 ? 'Go on laying the tiles of ' : 'Lay the tiles of ') + den.name;
        else if (bal) label = (ds.beatsDone > 0 ? 'Go on weighing at ' : 'Weigh the pods at ') + den.name;
        else label = (ds.beatsDone > 0 ? 'Go on mending ' : 'Wake the den at ') + den.name;
        action = function () { if (ring) H.beam.start(den); else if (court) H.court.start(den); else if (bal) H.weigh.start(den); else H.puzzle.start(den, best.side); };
      } else if ((again = H.replay.offer(den))) {                    // a finished den can be played again, with another level's numbers
        label = again;
        action = function () { H.replay.start(den, best.side); };
      }
    }
    /* A trader's stall: the trader calls out the first time the child comes close (closer than the nest,
       where a new game begins), and Use opens the shop. */
    for (i = 0; i < H.stalls.length; i++) {
      s = H.stalls[i]; d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < 6.5 && !s.hailed && !p.frozen && Math.abs(p.y - s.y) < 3 && ui.quiet()) { s.hailed = true; ui.say('Trader', 'Sparks for wares! Come and look: there is something here for you, for your dragon and for your nest.', 6); }
      if (!action && d < 4.4 && Math.abs(p.y - s.y) < 2.5 && p.onGround && !p.frozen) {
        label = 'Browse the trader\'s stall';
        action = (function (stall) { return function () { H.shop.openAt(stall); }; })(s);
      }
    }
    /* The nest: once something has been bought for it, Use sets things out or packs them away. */
    if (!action && p.onGround && !p.frozen && H.nest.canArrange()) {
      label = 'Arrange the nest';
      action = function () { H.shop.openAt(null, 'nest'); };
    }
    /* A villager within reach: Use begins a talk, unless a den stone is nearer still. */
    var folk = H.folk.near();
    if (folk && p.onGround && !p.frozen && (!action || folk.d < bd)) {
      label = 'Talk to ' + folk.who.def.name;
      action = function () { H.folk.talk(folk.who); };
    }
    ui.prompt(label);
    if (action && H.input.actPressed) { H.sfx.init(); action(); return; }

    for (i = 0; i < H.signs.length; i++) {
      s = H.signs[i]; d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < 4.5 && Math.abs(p.y - s.y) < 3) { if (!s.near) { s.near = true; ui.say('Sign', typeof s.text === 'function' ? s.text() : s.text, 10); } }      // near enough to be read from the middle of the path it stands beside
      else if (d > 7) s.near = false;
    }

    for (i = 0; i < H.sparks.length; i++) {
      s = H.sparks[i];
      if (s.taken || (s.road && !st.road)) continue;
      if (Math.abs(p.x - s.x) < 1.4 && Math.abs(p.z - s.z) < 1.4 && Math.abs(p.y + 0.9 - s.y) < 2.4 && Math.hypot(p.x - s.x, p.z - s.z) < 1.4) {
        s.taken = true; s.mesh.visible = false; st.sparks.push(s.id);
        saveT = Math.max(saveT, 7);                                  // keep it: save within a second
        H.wear.onSpark(s);
        H.fx.burst(s.x, s.y, s.z, 0xffc83d, 14, 2.4, 0.6, 2);
        H.sfx.play('spark');
      }
    }

    /* Which isle the child is on changes two metres past the middle of a strait, so it does not flicker there. */
    var now = H.isleNow, over = W.isleOf(p.x), I;
    if (over !== now && Math.abs(p.x - W.splitNear(p.x)) > 2) now = over;
    I = W.ISLES[now];
    if (now !== H.isleNow) setIsle(now);
    if (now !== 0 && ![true, st.forge, st.beam, st.scale, st.balance][now] && p.onGround && !p.bridge && W.isleDist(p.x, p.z) < 103) arrive(now);
    if (!spireSeen[now] && !st.awake[now] && p.onGround && p.y > W.RIM_H - 1 && Math.hypot(p.x - I.cx, p.z - I.cz) < 8.5) {
      spireSeen[now] = true;
      ui.say(st.name, ['The Elder Dragon, fast asleep. ', 'The Forge Elder, fast asleep on warm stone. ', 'The Elder of the Wood, fast asleep under the leaves. ', 'The Elder of the Sands, fast asleep in the last of the sun. ', 'The Elder of the Jungle, fast asleep among the orchids. '][now] + st.name + ' creeps past on tiptoe.', 6);
    }

    guideT -= dt;
    if (guideT <= 0) { guideT = 0.3; updateGuide(); }
  }

  /* ---------- finishing a den ---------- */
  H.denComplete = function (den) {
    var st = H.state, ds = st.dens[den.id], name = st.name;
    if (ds.medal) return;
    var medal = H.medalFor(ds.mistakes, ds.maxHint);              // gold, silver or bronze: the rule is in replay.js, which uses it for marks too
    ds.medal = medal;
    st.bonus += medal === 'gold' ? 10 : (medal === 'silver' ? 6 : 3);
    /* The next den's numbers follow from this one: stretch after gold, gentler after bronze. */
    if (medal === 'gold') st.level = Math.min(H.LEVELS - 1, st.math + 1, st.level + 1);
    else if (medal === 'bronze') st.level = Math.max(0, st.math - 1, st.level - 1);
    relayBridges();
    derived();
    H.refreshDens();
    H.ui.renderScales();
    var d = H.dragon.pos;
    H.fx.burst(d.x, d.y, d.z, medal === 'gold' ? 0xffd24a : (medal === 'silver' ? 0xe1e8ee : 0xcf8a4f), 40, 3.2, 1.1, 2);
    H.sfx.play('medal');
    H.music.flourish();
    if (den.kind === 'elder') { H.save(); startFinale(den); return; }
    H.ui.say(name, name + ' earned a ' + medal + ' scale! ' + (den.power === 'beam' ? 'The ring is alight' : (den.power === 'scale' ? 'The court is whole and its fountain runs' : (den.power === 'balance' ? 'The pods have opened and the balance is in flower' : 'The bridge is whole'))) + ', and you can both climb for longer now.', 7);
    H.ui.setObjective(objectiveText());
    if (H.scalesOn(den.isle) === 4 && !st.awake[den.isle]) {
      H.wait(7.4, function () {
        if (H.mode !== 'play') return;
        H.ui.say(name, ['Four scales! ' + name + ' feels strong enough to wake the Elder. Head for the lagoon rim.',
          'Four scales from Cinder Isle! ' + name + ' feels strong enough to wake the Forge Elder. Head for the crater rim.',
          'Four scales from Lantern Wood! ' + name + ' feels strong enough to wake the Elder of the Wood. Climb Heart Hill to the Great Ring.',
          'Four scales from Saffron Sands! ' + name + ' feels strong enough to wake the Elder of the Sands. Climb the Sun Stair to the Great Court.',
          'Four scales from Jade Jungle! ' + name + ' feels strong enough to wake the Elder of the Jungle. Climb Canopy Hill to the Great Balance.'][den.isle], 8);
      });
    }
    updateGuide();
    H.save();
  };

  /* The black roads rise out of the sea, both at once. show = turn the camera to watch the eastern one. */
  function raiseRoad(show) {
    var st = H.state, R = W.ROAD;
    if (st.road) return;
    st.road = true;
    if (show) H.cam.setOverride(new THREE.Vector3(R.ax - 14, 15, 21), new THREE.Vector3(R.ax + 46, 1, R.az), 1.6);
    H.sfx.play('rumble'); H.fx.shake(0.35, 3.8);
    H.tween(3.8, function (k) { H.roads.forEach(function (r) { r.set(Math.min(k, 0.999)); }); }, function () {
      H.roads.forEach(function (r) { r.set(1); });
      showSparks();
      H.sfx.play('thunk');
      H.ui.setObjective(objectiveText());
      updateGuide();
      H.save();
    }, H.ease.out);
    for (var i = 0; i < 9; i++) {
      (function (n) { H.wait(0.3 + n * 0.36, function () { H.fx.splash(R.ax + 6 + n * 10.5, R.az + (n % 2 ? 1.6 : -1.6)); if (n % 3 === 0) H.sfx.play('splash'); }); })(i);
    }
  }

  function startFinale(den) {
    var st = H.state, name = st.name, isle = den.isle, I = W.ISLES[isle], elder = H.elders[isle], dx = -I.s, dz = I.c, needRoad = isle === 0 && !st.road;
    /* A point along the Elder's causeway (out from the spire) and across it. */
    function at(along, across, y) { return new THREE.Vector3(I.cx + dx * along + dz * across, y, I.cz + dz * along - dx * across); }
    H.setMode('cutscene');
    H.player.frozen = true;
    H.cam.setOverride(at(27, 9, W.RIM_H + 8), at(1.5, 0, W.RIM_H + 2.6), 1.6);
    H.ui.say(name, (isle === 2 ? 'The Great Ring is alight.' : (isle === 3 ? 'The Great Court is whole.' : (isle === 4 ? 'The Great Balance is in flower.' : 'The causeway is whole.'))) + ' Something huge is stirring.', 4);
    H.wait(1.9, function () {
      H.sfx.play('roar'); H.fx.shake(0.5, 2.4);
      H.tween(3.2, function (k) { elder.set(k); }, null, H.ease.inOut);
      for (var i = 0; i < 5; i++) {
        (function (n) { H.wait(n * 0.5, function () { H.fx.burst(I.cx, W.RIM_H + 3, I.cz, n % 2 ? [0x8ffff0, 0xffb060, 0xc8ff9a, 0xffe08a, 0xf0a8ff][isle] : 0xffd24a, 50, 6, 1.4, 1); }); })(i);
      }
    });
    H.wait(5.6, function () {
      st.awake[isle] = true;
      derived();
      H.refreshDens();
      H.music.flourish();
      var gift = ', and ' + H.shop.EARN.elder + ' sparks are yours to spend.';                 // every Elder gives the same
      H.sfx.play('coin');
      if (isle === 1) H.ui.say('Forge Elder', 'Well forged, small flames. Every row is true. Cinder Isle is yours to roam' + gift, 9);
      else if (isle === 2) H.ui.say('Elder of the Wood', 'Well aimed, bright ones. Every lantern burns. Lantern Wood is yours to roam' + gift, 9);
      else if (isle === 3) H.ui.say('Elder of the Sands', 'Well measured, small ones. Every pattern kept its mix. Saffron Sands is yours to roam' + gift, 9);
      else if (isle === 4) H.ui.say('Elder of the Jungle', 'Well weighed, small ones. What you took from one pan, you took from the other. Jade Jungle is yours to roam' + gift, 9);
      else if (needRoad) H.ui.say('Elder', 'Well cut, little ones. Every plank fits. Take my gifts: ' + H.shop.EARN.elder + ' sparks, black roads across the sea, and a new breath waiting on every isle they reach.', 9);
      else H.ui.say('Elder', 'Well cut, little ones. Every plank fits. The island is yours to roam' + gift, 9);
      H.ui.setObjective(objectiveText());
      H.save();
    });
    if (needRoad) {
      H.wait(10.6, function () { raiseRoad(true); });
      H.wait(13.2, function () { H.ui.say(name, 'Roads of black stone, rising out of the sea! This one leads east to Cinder Isle. Another leads west to Lantern Wood, and on to Saffron Sands and Jade Jungle.', 8); });
      H.wait(17.6, function () { H.ui.openFinale(isle); });
    } else H.wait(10, function () { H.ui.openFinale(isle); });
  }
  H.endFinale = function () {
    H.cam.clearOverride(1.4);
    H.player.frozen = false;
    H.setMode('play');
    H.ui.setObjective(objectiveText());
    H.save();
    if (H.ending.due(H.state)) {
      H.wait(1.8, function () { if (H.mode === 'play' && H.ending.due(H.state)) H.ui.say(H.state.name, 'Listen. The Elders are calling you home. Open your journal and fly to the nest.', 9); });
    }
  };

  /* For grown-ups reviewing the game (buttons in the journal): raise the roads and stand on another isle's beach. */
  H.travelTo = function (isle) {
    var st = H.state, a = W.toWorld(isle, 0, 97.5), inland = isle === 1 ? Math.PI / 2 : -Math.PI / 2;
    leaveDen();
    H.folk.close();
    if (H.mode !== 'play') return;
    st.road = true;
    H.roads.forEach(function (r) { r.set(1); });
    showSparks();
    H.player.frozen = true;
    H.ui.fade(true);
    H.wait(0.35, function () {
      H.placePlayer(a.x, a.z, inland);
      H.dragon.pos.set(a.x, H.player.y + 1.6, a.z);
      H.cam.yaw = -inland; H.cam.pitch = 0.3;
      H.ui.fade(false);
      if (H.mode === 'play') H.player.frozen = false;
      H.save();
    });
  };

  /* ---------- starting, continuing, starting over ---------- */
  function begin(isNew) {
    var st = H.state, p = H.player, name = st.name;
    H.sfx.init();
    if (isNew) { st.math = st.level = H.ui.levelPick; relayBridges(); }
    st.started = true;
    H.ui.renderLevels();
    $('title').hidden = true; $('hud').hidden = false;
    H.ui.setName(name); H.ui.renderScales(); H.ui.setObjective(objectiveText());
    H.setMode('play');
    p.frozen = true;
    H.cam.clearOverride(2.6);
    if (isNew) {
      var e = H.egg;
      H.wait(1.9, function () {
        H.sfx.play('crack');
        H.tween(1.1, function (k) { e.whole.rotation.z = Math.sin(k * 30) * 0.16; });
      });
      H.wait(3.1, function () {
        e.whole.visible = false; e.shell.visible = true;
        H.fx.burst(e.x, e.y + 0.7, e.z, 0xfff3d6, 30, 3, 0.9, 6);
        H.dragon.pos.set(e.x, e.y + 0.8, e.z);
        H.dragon.show(true);
        H.tween(0.6, function (k) { H.dragon.group.scale.setScalar(Math.max(0.01, H.dragon.size * k)); }, null, H.ease.back);
        H.sfx.play('chirp');
        H.ui.say(name, 'Cheep! ' + name + ' is out of the egg, and already sniffing the air.', 5);
      });
      H.wait(4.4, function () { if (H.mode === 'play') p.frozen = false; });
      H.wait(8.8, function () {
        if (H.mode === 'play' && H.scales() === 0) H.ui.say(name, 'Blue lights mark the dragon dens. ' + name + ' can smell the nearest one: follow the diamond.', 9);
      });
    } else {
      H.egg.whole.visible = false; H.egg.shell.visible = true;
      H.dragon.pos.set(p.x + 0.8, p.y + 1.6, p.z);
      H.dragon.show(true);
      H.wait(2.2, function () { if (H.mode === 'play') p.frozen = false; });
      if (st.road && !st.forge) H.ui.say(name, 'Welcome back. A road of black stone has risen in the east. It leads to Cinder Isle, where ' + name + ' can try a new breath: Forge.', 9);
      else if (st.road && !st.beam) H.ui.say(name, 'Welcome back. A second road of black stone has risen in the west. It leads to Lantern Wood, where ' + name + ' can try a new breath: Beam.', 9);
      else if (st.road && !st.scale) H.ui.say(name, 'Welcome back. A third road leads on from the far shore of Lantern Wood to Saffron Sands, where ' + name + ' can try a new breath: Scale.', 9);
      else if (st.road && !st.balance) H.ui.say(name, 'Welcome back. A fourth road leads on from the far shore of Saffron Sands to Jade Jungle, where ' + name + ' can try a new breath: Balance.', 9);
      else if (H.ending.due(st)) H.ui.say(name, 'Welcome back. Every Elder is awake, and they are gathering at your nest. Open your journal and fly home.', 9);
      else H.ui.say(name, 'Welcome back. ' + name + ' is glad to see you.', 5);
      /* A game from before wonders and Elders paid finds its purse heavier. It is told why, once. */
      if (st.told < H.shop.EARN.rules) {
        var more = H.shop.gifts(st);
        if (more > 0) H.wait(9.6, function () {
          if (H.mode !== 'play' || H.state !== st) return;                         // busy just now: it is told on the next visit
          st.told = H.shop.EARN.rules;
          H.ui.say('Good news', 'Wonders and Elders pay now: ' + H.shop.EARN.wonder + ' sparks for every wonder a villager has told you, and ' + H.shop.EARN.elder + ' for every Elder you have woken. That makes ' + more + ' more sparks for ' + name + ' to spend.', 11);
          H.save();
        });
        else st.told = H.shop.EARN.rules;                                          // nothing gained yet, so nothing to tell
      }
    }
    H.save();
  }

  function showTitle() {
    var st = H.state;
    $('dragon-name').value = st.name;
    $('btn-start').textContent = st.started ? 'Continue' : 'Hatch';
    $('title-levels').hidden = st.started;                 // the level is chosen when a new egg is hatched; later, in the journal
    H.ui.levelPick = st.math;
    H.ui.renderLevels();
    H.ui.renderSave();
    $('hud').hidden = true; $('title').hidden = false; $('finale').hidden = true;
    H.egg.whole.visible = !st.started; H.egg.shell.visible = st.started;
    H.dragon.show(false);
    if (H.cam.tw) H.cam.tw.dead = true;
    H.cam.k = 1;
    H.setMode('title');
  }

  /* Put a whole game in place and show the title screen: a new egg, or a saved game. */
  function settle(state) {
    leaveDen();
    H.shop.close();
    H.folk.close();
    H.ending.stop();
    H.ui.closeJournal(); H.ui.closeDream();
    H.state = state;
    savedPrint = H.cloud.print(state);
    H.sfx.on = state.sound !== false;                              // each game remembers its own sound and music switches
    H.music.setOn(state.music !== false);
    H.ui.syncAudio();
    var pos = state.started && state.pos;
    H.placePlayer(pos ? pos.x : W.START.x, pos ? pos.z : W.START.z, Math.PI);
    applyState();
    H.player.frozen = true;
    H.cam.yaw = 0; H.cam.pitch = 0.36;
    spireSeen = W.ISLES.map(function () { return false; });
    H.ui.hush();
    showTitle();
  }
  /* Start over: a new egg in the same nest. The game played so far stays saved until the new egg hatches,
     so a slip of the finger loses nothing. */
  H.startOver = function () {
    var egg = freshState();
    egg.name = H.state.name;                                      // the same child: the same name, and the sound and music switches as they were
    egg.sound = H.sfx.on; egg.music = H.music.on;
    leaveDen();
    H.save(); H.cloud.flush();                                    // the game played so far is kept as it stands
    picked = true;
    settle(egg);
  };
  /* The title screen's "Who is playing?": show a saved hatchling, or a new egg in a nest of its own ('new'). */
  H.pickNest = function (id) {
    var n = id === 'new' ? null : nestOf(id);
    if (H.mode !== 'title' || (id !== 'new' && !n)) return;
    if (n ? (n.id === cur && H.state === n.game) : !nestOf(cur)) return;      // already on screen
    if (!n && nests.length >= H.cloud.NESTS) return;              // every nest is taken
    picked = true;
    cur = n ? n.id : newNestId();
    settle(n ? n.game : freshState());
    writeNests();                                                 // this browser remembers who played last
  };
  /* Remove the saved game on screen for good, and show the one played most recently, or a new egg. */
  H.removeNest = function () {
    var id = cur, n;
    leaveDen();
    H.shop.close();
    nests = nests.filter(function (x) { return x.id !== id; });
    H.cloud.remove(id);
    n = latest();
    picked = true;
    cur = n ? n.id : newNestId();
    settle(n ? n.game : freshState());
    writeNests();
  };
  /* The account has said which games it holds: bring this browser's nests in line with it (see cloud.merge). */
  function applyPlan(plan) {
    var onTitle = H.mode === 'title', shown = H.state, show = null, n;
    plan.fork.forEach(function (f) {                              // one nest, two games: this browser's game moves to a nest of its own
      n = nestOf(f.id);
      if (!n) return;
      n.id = f.to; n.made = Date.now();
      if (cur === f.id) cur = f.to;                               // what is on screen stays on screen
    });
    plan.adopt.forEach(function (r) {
      var g = upgrade(r.game);
      n = nestOf(r.id);
      if (!n) { nests.push({ id: r.id, made: r.made || 0, game: g }); return; }
      if (n.game === shown && !onTitle) return;                   // never swap the game out from under a child who is playing
      if (n.game === shown) show = g;                             // a newer copy of the game on the title screen
      n.game = g; n.made = r.made || n.made;
    });
    plan.drop.forEach(function (id) {                             // removed on purpose on another device
      n = nestOf(id);
      if (!n || (n.game === shown && !onTitle)) return;
      nests = nests.filter(function (x) { return x !== n; });
      if (cur === id) cur = null;
    });
    if (onTitle && (cur === null || (!picked && !nestOf(cur) && nests.length))) {
      n = latest();                                               // no game was known here: show the one played most recently
      cur = n ? n.id : newNestId();
      show = n ? n.game : freshState();
    }
    if (cur === null) cur = newNestId();
    writeNests();
    if (show) settle(show);
  }

  /* ---------- the loop ---------- */
  function resize() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === lastW && h === lastH || !w || !h) return;
    lastW = w; lastH = h;
    /* The picture is drawn at about 380 lines and scaled up smoothly, which gives the soft look of the 64-bit consoles. */
    var px = Math.max(1, Math.min(4, Math.round(Math.min(w, h) / 370)));
    H.aspect = w / h;
    H.setRenderSize(Math.max(64, Math.round(w / px)), Math.max(64, Math.round(h / px)));
    H.camera.aspect = w / h;
    H.camera.updateProjectionMatrix();
    if (inDen()) denNow().onResize();
    H.shop.onResize();
  }

  /* One step of the game. quiet = advance without drawing. */
  function tick(dt, quiet) {
    clock += dt;
    resize();
    H.readInput();
    if (H.mode === 'play') interactions(dt);
    H.updatePlayer(dt);
    H.updateDragon(dt, clock);
    H.wear.update(dt, clock);
    H.nest.update(dt, clock);
    H.ending.update(dt, clock);
    H.folk.update(dt);
    H.updateTweens(dt);
    H.updateCamera(dt, clock);
    H.worldUpdate(dt, clock);
    H.fx.update(dt);
    if (!quiet) H.render();
    H.puzzle.update(dt, clock);
    H.beam.update(dt, clock);
    H.court.update(dt, clock);
    H.weigh.update(dt, clock);
    H.ui.frame(dt);
    H.music.frame();
    if (H.mode === 'play' && H.state.started) {
      H.state.time += dt; saveT += dt;
      if (saveT > 8) { saveT = 0; H.save(); }
    }
    H.endInput();
  }

  /* On a slow device, take several small steps per drawn frame so the game keeps real time. */
  function frame(now) {
    root.requestAnimationFrame(frame);
    var real = Math.min(0.2, Math.max(0.001, (now - last) / 1000));
    last = now;
    while (real > 0.05) { tick(0.05, true); real -= 0.05; }
    tick(real);
  }

  /* For testing from the console: run the game forward without waiting for the screen. */
  H.debug = {
    step: function (n, dt) { for (var i = 1; i < n; i++) tick(dt || 1 / 60, true); tick(dt || 1 / 60); },
    /* Look for the saved games again, with a stand-in for the page's host. */
    saveWith: function (platform) { H.cloud.begin(platform, saveHooks); },
    nests: function () { return { cur: cur, nests: nests }; }
  };

  function fail(msg) {
    var el = $('title-error');
    el.textContent = msg; el.hidden = false;
    $('btn-start').disabled = true;
  }

  function boot(hot) {
    canvas = $('view');
    if (!THREE || !H.initWorld || !H.ui || !H.music || !H.wear || !H.nest || !H.ending || !H.replay || !H.cloud || !H.beam || !H.court || !H.weigh || !H.folk) { fail('The 3D engine did not load. Check your connection, then reload the page.'); return; }
    try { H.initWorld(canvas); }
    catch (e) { fail('This browser could not start 3D graphics. Try a recent version of Chrome, Edge, Safari or Firefox.'); return; }
    H.reducedMotion = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    H.initActors();
    H.wear.init();
    H.nest.init();
    H.folk.init();
    H.initInput(canvas);
    H.ui.init();
    H.canStore = storeWorks();
    H.state = loadAll(hot);
    savedPrint = H.cloud.print(H.state);
    H.sfx.on = H.state.sound !== false;
    H.music.setOn(H.state.music !== false);
    H.ui.syncAudio();
    if (H.state.started && H.state.pos) H.placePlayer(H.state.pos.x, H.state.pos.z, Math.PI);
    applyState();
    showTitle();

    $('start-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (H.mode !== 'title' || H.cloud.waiting()) return;
      var isNew = !H.state.started;
      H.state.name = cleanName($('dragon-name').value);
      $('dragon-name').blur();
      begin(isNew);
    });
    $('btn-fresh').addEventListener('click', H.startOver);
    /* Changed your mind about the new egg: the saved game is still in its nest. */
    $('btn-back').addEventListener('click', function () { if (!H.state.started) H.pickNest(cur); });

    H.onKey = function (code) {
      if (H.mode === 'puzzle') denNow().key(code);
      else if (H.mode === 'play' && code === 'KeyJ') H.ui.openJournal();
      else if (H.mode === 'shop' && code === 'Escape') H.shop.close();
      else if (H.mode === 'talk') H.folk.key(code);
    };
    H.onTap = function (x, y) { if (H.mode === 'puzzle') denNow().tap(x, y); };

    /* Keep progress when a new version of this page is published while someone is playing. */
    if (root.claude && root.claude.hot && root.claude.hot.snapshot) {
      root.claude.hot.snapshot(function () { H.save(); return JSON.parse(JSON.stringify({ nest: cur, made: (nestOf(cur) || {}).made || 0, game: H.state })); });
    }
    /* Saved games: look for the ones kept with the player's account. Until it answers, the title screen holds its button. */
    saveHooks = {
      nests: function () { return nests; },
      find: nestOf,
      active: function () { var n = nestOf(cur); return n && n.game === H.state ? n : null; },
      valid: validState,
      playing: function () { return H.mode !== 'title' && H.state.started ? cur : null; },
      makeId: newNestId,
      apply: applyPlan,
      changed: function () { H.ui.renderSave(); }
    };
    H.cloud.begin(root.claude, saveHooks);
    function putAway() { H.save(); H.cloud.flush(); }
    root.addEventListener('pagehide', putAway);
    document.addEventListener('visibilitychange', function () { if (document.hidden) putAway(); });
    last = root.performance.now();
    root.requestAnimationFrame(frame);
  }

  /* Start once. If the host promised saved state but never delivers it, start anyway from the browser's own save. */
  var booted = false;
  function bootOnce(hot) { if (booted) return; booted = true; boot(hot); }
  if (root.claude && root.claude.hot && root.claude.hot.ready) {
    root.claude.hot.ready(bootOnce);
    root.setTimeout(function () { bootOnce(null); }, 1500);
  } else bootOnce((root.claude && root.claude.hot && root.claude.hot.data) || null);
})(window);
