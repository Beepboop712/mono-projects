/* Playing a den again.

   Every den's problems are written at five levels of numbers, and a first visit shows only one of them. Once a
   skill den has its scale, Use at its stone plays it again with another level's numbers: first the levels above
   the one it was first solved at, nearest first, then the ones below, nearest first. Once all five are beaten
   the levels come round again in that same order (the level first played comes last), and those not yet gold
   come before those that are.

   A replay is one sitting, and it is kept apart from everything the child has earned. While it lasts, the den
   visit reads and writes a record of the replay's own (replay.record), so the den's scale, the sparks, the dragon
   and the level of the next den are never touched, and nothing about it is saved. Finishing it leaves a mark for
   that level in the saved game under `marks`: gold, silver or bronze by the same rule as scales, the best one
   kept. Leaving early leaves nothing. Either way the den is then set out again exactly as the saved game has it.

   The saved game holds, for each den that has been played again: { levels: [a medal or null for each level],
   last: the level of the replay finished most recently }.

   The first part of this file is plain rules and words, so it can be checked without a browser. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};
  var replay = H.replay = {};
  var RANK = { bronze: 1, silver: 2, gold: 3 };
  var NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
  var WHOLE = { fuse: 'the bridge is whole', forge: 'the bridge is whole', beam: 'the ring is alight', scale: 'the court is whole and its fountain runs', balance: 'the balance is in flower', leap: 'every lantern is alight', sow: 'the field is in flower', stack: 'every cairn has its capstone' };

  function isMedal(m) { return m === 'gold' || m === 'silver' || m === 'bronze'; }
  function isLevel(n) { return typeof n === 'number' && n >= 0 && n < H.LEVELS && Math.floor(n) === n; }
  function blank() { var a = [], i; for (i = 0; i < H.LEVELS; i++) a.push(null); return a; }

  /* How well a den went, for its scale and for a replay's mark alike.
     Gold: no misses and no hints. Silver: a couple of misses or one nudge. Bronze: solved with more help. */
  H.medalFor = function (mistakes, maxHint) {
    return (mistakes === 0 && maxHint === 0) ? 'gold' : ((mistakes <= 2 && maxHint <= 1) ? 'silver' : 'bronze');
  };

  /* A new game has no marks. */
  replay.fresh = function () { return {}; };
  /* Can this den be played again? Only a skill den that has its scale. ds: the den's own record in the saved game. */
  replay.can = function (den, ds) { return !!den && den.kind === 'den' && !!ds && isMedal(ds.medal) && isLevel(ds.level); };
  /* The levels in the order a den's replays take them, given the level it was first played at. */
  replay.order = function (first) {
    var out = [], i;
    for (i = first + 1; i < H.LEVELS; i++) out.push(i);
    for (i = first - 1; i >= 0; i--) out.push(i);
    out.push(first);
    return out;
  };
  /* The best result at each level, or null where a level has not been beaten. The scale counts for the level it was won at.
     rec: this den's marks, if it has any. */
  replay.best = function (ds, rec) {
    var out = blank(), i, m;
    for (i = 0; i < H.LEVELS; i++) {
      m = rec && Array.isArray(rec.levels) && isMedal(rec.levels[i]) ? rec.levels[i] : null;
      if (ds && i === ds.level && isMedal(ds.medal) && (!m || RANK[ds.medal] > RANK[m])) m = ds.medal;
      out[i] = m;
    }
    return out;
  };
  /* The level a replay of this den would use now, or -1 if the den cannot be played again. */
  replay.next = function (den, ds, rec) {
    var order, best, at, i, level;
    if (!replay.can(den, ds)) return -1;
    order = replay.order(ds.level); best = replay.best(ds, rec);
    for (i = 0; i < order.length; i++) if (!best[order[i]]) return order[i];           // a level not beaten yet
    /* Every level is beaten: they take turns, from the one after the level played last. Those not yet gold go first. */
    at = (rec && isLevel(rec.last) ? order.indexOf(rec.last) : -1) + 1;
    for (i = 0; i < order.length; i++) { level = order[(at + i) % order.length]; if (best[level] !== 'gold') return level; }
    return order[at % order.length];
  };
  /* A replay has been finished at this level with this result. Keep the best mark for the level and remember which
     level was played last. marks: the saved game's marks. Returns what happened, for telling the child:
     kind is 'first' (a level not beaten before), 'better' or 'same'; left is how many levels are still not beaten. */
  replay.keep = function (marks, den, ds, level, medal) {
    var rec, before, after;
    if (!marks || !replay.can(den, ds) || !isLevel(level) || !isMedal(medal)) return null;
    rec = marks[den.id];
    before = replay.best(ds, rec)[level];
    if (!rec || !Array.isArray(rec.levels) || rec.levels.length !== H.LEVELS) rec = marks[den.id] = { levels: replay.best(null, rec), last: null };
    if (!isMedal(rec.levels[level]) || RANK[medal] > RANK[rec.levels[level]]) rec.levels[level] = medal;
    rec.last = level;
    after = replay.best(ds, rec);
    return {
      level: level, medal: medal, before: before, best: after[level],
      kind: !before ? 'first' : (RANK[medal] > RANK[before] ? 'better' : 'same'),
      left: after.filter(function (m) { return !m; }).length
    };
  };
  /* Make saved marks safe to use. An older game has none. Marks are kept only for a skill den that has its scale,
     only for levels there are, and only if they name a medal. dens: the saved game's den records. */
  replay.mend = function (raw, dens) {
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    H.DENS.forEach(function (den) {
      var r = raw[den.id], levels, any = false;
      if (!r || typeof r !== 'object' || !replay.can(den, dens && dens[den.id])) return;
      levels = replay.best(null, r);
      levels.forEach(function (m) { if (m) any = true; });
      if (any) out[den.id] = { levels: levels, last: isLevel(r.last) && levels[r.last] ? r.last : null };
    });
    return out;
  };
  /* How far the replays have got: levels beaten (a scale counts for one) out of all there are, and how many marks are kept. */
  replay.count = function (game) {
    var out = { beaten: 0, of: 0, marks: 0 }, dens = (game && game.dens) || {}, marks = (game && game.marks) || {};
    H.DENS.forEach(function (den) {
      if (den.kind !== 'den') return;
      out.of += H.LEVELS;
      if (!replay.can(den, dens[den.id])) return;
      replay.best(dens[den.id], marks[den.id]).forEach(function (m) { if (m) out.beaten++; });
      replay.best(null, marks[den.id]).forEach(function (m) { if (m) out.marks++; });
    });
    return out;
  };

  /* ---------- words ---------- */
  /* What Use offers at the stone of a finished den, or null if it has nothing to offer. */
  replay.label = function (den, ds, rec) {
    var level = replay.next(den, ds, rec), best;
    if (level < 0) return null;
    best = replay.best(ds, rec)[level];
    return 'Play ' + den.name + ' again' + (!best ? ' with new numbers' : (best !== 'gold' ? ' for a better mark' : ''));
  };
  /* Said once in a sitting, the first time the child stands at the stone of a den that can be played again.
     fresh: the level on offer has not been beaten, so its numbers are new. */
  replay.hello = function (den, fresh) {
    return den.name + ' can be played again' + (fresh ? ' with new numbers' : '') + '. Your scales are safe: playing again only adds a mark for that level.';
  };
  /* Added to the den's tools while it is being played again. */
  replay.note = function (level) { return ', again at level ' + (level + 1); };
  /* Said when a replay is finished. res: what replay.keep returned. */
  replay.told = function (name, den, res) {
    var n = res.level + 1;
    if (res.kind === 'better') return 'A better mark! Level ' + n + ' at ' + den.name + ' is ' + res.medal + ' now.';
    if (res.kind === 'same') return 'Solved again! The best for level ' + n + ' at ' + den.name + ' is still ' + res.best + '.';
    return name + ' earned a ' + res.medal + ' mark at ' + den.name + ', for level ' + n + ' numbers! ' +
      (res.left ? (res.left === 1 ? 'One more level is' : NUMBER[res.left] + ' more levels are') + ' still to try here.' : 'Every level here is beaten.');
  };
  /* Said when a replay is left before its end. */
  replay.back = function (den) { return den.name + ' is just as it was: ' + (WHOLE[den.power] || WHOLE.fuse) + '.'; };
  /* A den's five levels read out, for the journal. best: what replay.best returned. */
  replay.said = function (best) {
    return 'Best at each level of numbers: ' + best.map(function (m, i) { return 'level ' + (i + 1) + ' ' + (m || 'not played yet'); }).join(', ');
  };
  /* A line for the journal about all the replays so far, or '' before there are any. */
  replay.sum = function (game) {
    var c = replay.count(game);
    return c.marks ? 'With dens played again, ' + c.beaten + ' of ' + c.of + ' levels of numbers are beaten.' : '';
  };

  /* ---------- everything below needs the world and the page ---------- */
  var now = null;               // the replay in progress: { den, level, rec, result }
  var greeted = null;           // the game whose child has been told, in this sitting, that dens can be played again
  var waited = -1;              // the game's clock when the offer first stood with nobody speaking, or -1
  var HEX = { gold: 0xffd24a, silver: 0xe1e8ee, bronze: 0xcf8a4f };

  function visit(den) { return den.power === 'beam' ? H.beam : (den.power === 'scale' ? H.court : (den.power === 'balance' ? H.weigh : (den.power === 'leap' ? H.leap : (den.power === 'sow' ? H.sow : (den.power === 'stack' ? H.stack : H.puzzle))))); }

  /* The record a den visit reads and writes: the den's own in the saved game, or the replay's while the den is being played again. */
  replay.record = function (den) { return now && now.den === den ? now.rec : H.state.dens[den.id]; };
  /* The level of the replay in progress, or -1. */
  replay.playing = function () { return now ? now.level : -1; };
  replay.session = function () { return now; };      // for tests
  /* What Use offers at this den's stone, or null. The first time in a sitting, the hatchling says what it means,
     once nobody has been speaking for a second, so that it is not cut short by whatever a den just finished has to say. */
  replay.offer = function (den) {
    var st = H.state, label = replay.label(den, st.dens[den.id], st.marks[den.id]);
    if (!label || greeted === st.id) return label;
    if (!H.ui.quiet()) { waited = -1; return label; }
    if (waited < 0 || st.time < waited) waited = st.time;
    if (st.time - waited >= 1) { greeted = st.id; waited = -1; H.ui.say(st.name, replay.hello(den, / with new numbers$/.test(label)), 9); }
    return label;
  };
  /* Use at the stone of a finished den: set it out unsolved with another level's numbers, and begin a visit. */
  replay.start = function (den, side) {
    var st = H.state, level = replay.next(den, st.dens[den.id], st.marks[den.id]);
    if (now || level < 0 || H.mode !== 'play') return false;
    now = { den: den, level: level, rec: { level: level, beatsDone: 0, mistakes: 0, maxHint: 0, medal: null, fills: [] }, result: null };
    H.layDen(den, level, 0, []);
    H.fx.shake(0.25, 0.5);
    if (visit(den).start(den, side)) return true;
    now = null;                                       // the visit could not begin: nothing has changed
    H.showDen(den);
    return false;
  };
  /* The moment a replay's last problem is solved, its mark is kept. The game calls this whenever it saves. */
  replay.bank = function () {
    var r = now, st = H.state;
    if (!r || r.result || r.rec.beatsDone < r.den.beats.length) return;
    r.result = replay.keep(st.marks, r.den, st.dens[r.den.id], r.level, H.medalFor(r.rec.mistakes, r.rec.maxHint));
  };
  /* A den visit is over, however it ended. If it was a replay, the den goes back to how the saved game has it,
     and the child is told what came of it. */
  replay.end = function (den) {
    var r = now, st = H.state, d = H.dragon.pos, res;
    if (!r || r.den !== den) return;
    replay.bank();
    now = null;
    H.showDen(den);
    res = r.result;
    if (!res) { H.ui.say(st.name, replay.back(den), 6); return; }
    H.fx.burst(d.x, d.y, d.z, HEX[res.medal], 28, 2.8, 1.0, 2);
    H.sfx.play('medal');
    H.ui.say(st.name, replay.told(st.name, den, res), 9);
  };
})(typeof window !== 'undefined' ? window : globalThis);
