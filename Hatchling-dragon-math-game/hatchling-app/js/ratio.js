/* The rules of a tile court, for the Scale power. Nothing here needs a browser.

   A court is a stone floor with two beds of tiles. On the slab lies a pattern: so many sky tiles and so many
   sun tiles. The hatchling's breath grows the pattern or shrinks it, and whatever it does to one colour it does
   to the other, so the mix stays the same: 2 sky for every 3 sun is still 2 for every 3 when it is 8 and 12.
   When the pattern is the right size, the child lays it in the court. Growing and shrinking are free.
   Laying tiles that do not fit is a miss.

   A variant is {
     pat    the pattern on the slab to begin with: [sky tiles, sun tiles]
     ops    the changes on offer: 3 makes three times as many of each, -2 shares each by two.
            A share that does not come out whole is refused, and so is a pattern too big for the slab.
            Neither is a miss.
     goal   what the court has room for: { sky: n }, { sun: n } (that many of one colour, and whatever
            goes with them), or { all: n } (that many tiles in all)
     sort   true where the tiles lie with all the sky tiles first, as on a hundred floor. Otherwise they lie
            copy by copy of the smallest pattern, so the mix can be seen repeating.
     says   what is said once the tiles are laid: 'mix' (the same mix, bigger or smaller), 'each' (so many for each one),
            'pct' (so many in every hundred), 'in' (a percent as a small pattern), 'of' (a percent of a number),
            'whole' (a number is such a percent of what?)
     words  true at math level 1, where nothing is said of percent
     ask, hint1  (optional) words of this variant's own, in place of the beat's
   } */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};

  var RATIO = H.RATIO = { CAP: 100, COLS: 10 };       // the slab holds a hundred tiles, in rows of ten

  H.gcd = function (a, b) { while (b) { var t = a % b; a = b; b = t; } return a; };
  /* The smallest pattern with the same mix, and how many copies of it make this one: [sky, sun, copies]. */
  H.ratioUnit = function (a, b) { var g = H.gcd(a, b) || 1; return [a / g, b / g, g]; };
  /* The tiles of a pattern in the order they are laid. Each is { c: 0 for sky or 1 for sun, k: which copy it belongs to }. */
  H.ratioCells = function (a, b, sort) {
    var out = [], u = H.ratioUnit(a, b), k, n;
    if (sort) {
      for (n = 0; n < a; n++) out.push({ c: 0, k: 0 });
      for (n = 0; n < b; n++) out.push({ c: 1, k: 0 });
      return out;
    }
    for (k = 0; k < u[2]; k++) {
      for (n = 0; n < u[0]; n++) out.push({ c: 0, k: k });
      for (n = 0; n < u[1]; n++) out.push({ c: 1, k: k });
    }
    return out;
  };
  /* A change as it is written on its button, and as it is said. */
  H.opText = function (op) { return (op > 0 ? '×' : '÷') + Math.abs(op); };
  H.opWords = function (op) { return op > 0 ? 'Make ' + op + ' times as many of each' : 'Share each by ' + (-op); };
  /* What a goal asks about, and how many. */
  H.ratioGoal = function (goal) {
    return goal.all != null ? { what: 'all', need: goal.all } : (goal.sky != null ? { what: 'sky', need: goal.sky } : { what: 'sun', need: goal.sun });
  };
  /* So many tiles, in words: "1 sky tile", "6 sun tiles", "20 tiles". */
  H.tilesText = function (n, what) { return n + (what === 'sky' ? ' sky' : (what === 'sun' ? ' sun' : '')) + (n === 1 ? ' tile' : ' tiles'); };

  function RatioModel(v) {
    this.v = v; this.a = v.pat[0]; this.b = v.pat[1];
    this.trail = [];             // the changes made so far, in order
    this.mistakes = 0; this.laid = false;
  }
  /* Can this change be made now? If not, why: 'uneven' (a share would not come out whole), 'full' (too many for the slab). */
  RatioModel.prototype.can = function (op) {
    var n = Math.abs(op);
    if (this.laid) return { ok: false, why: 'laid' };
    if (this.v.ops.indexOf(op) < 0 || n < 2) return { ok: false, why: 'none' };
    if (op < 0) return this.a % n === 0 && this.b % n === 0 ? { ok: true } : { ok: false, why: 'uneven', n: n };
    return (this.a + this.b) * n <= RATIO.CAP ? { ok: true } : { ok: false, why: 'full', n: n };
  };
  RatioModel.prototype.apply = function (op) {
    var res = this.can(op), n = Math.abs(op);
    if (!res.ok) return res;
    this.trail.push(op);
    if (op > 0) { this.a *= n; this.b *= n; } else { this.a /= n; this.b /= n; }
    return res;
  };
  RatioModel.prototype.undo = function () {
    var op, n;
    if (this.laid || !this.trail.length) return false;
    op = this.trail.pop(); n = Math.abs(op);
    if (op > 0) { this.a /= n; this.b /= n; } else { this.a *= n; this.b *= n; }
    return true;
  };
  RatioModel.prototype.reset = function () { this.a = this.v.pat[0]; this.b = this.v.pat[1]; this.trail = []; this.laid = false; };
  /* How many of what the court counts are on the slab now. */
  RatioModel.prototype.have = function () {
    var g = H.ratioGoal(this.v.goal);
    return g.what === 'all' ? this.a + this.b : (g.what === 'sky' ? this.a : this.b);
  };
  RatioModel.prototype.fits = function () { return this.have() === H.ratioGoal(this.v.goal).need; };
  /* Lay the tiles. A pattern of the wrong size is a miss, and says whether it had too many or too few. */
  RatioModel.prototype.lay = function () {
    var g = H.ratioGoal(this.v.goal), have = this.have();
    if (this.laid) return { ok: false, why: 'laid' };
    if (have === g.need) { this.laid = true; return { ok: true, what: g.what }; }
    this.mistakes++;
    return { ok: false, why: have > g.need ? 'more' : 'fewer', what: g.what, have: have, need: g.need };
  };
  /* Everything done so far as one change: [times, shared by], in lowest terms. */
  RatioModel.prototype.factor = function () {
    var up = 1, down = 1, g;
    this.trail.forEach(function (op) { if (op > 0) up *= op; else down *= -op; });
    g = H.gcd(up, down);
    return [up / g, down / g];
  };
  H.RatioModel = RatioModel;

  /* The shortest run of changes that makes a variant's pattern fit its court, or null if there is none. */
  H.ratioSolve = function (v) {
    var goal = H.ratioGoal(v.goal), seen = {}, queue = [{ a: v.pat[0], b: v.pat[1], path: [] }], cur, i, op, n, a, b, key;
    function fits(a, b) { return (goal.what === 'all' ? a + b : (goal.what === 'sky' ? a : b)) === goal.need; }
    seen[v.pat[0] + ':' + v.pat[1]] = true;
    while (queue.length) {
      cur = queue.shift();
      if (fits(cur.a, cur.b)) return cur.path;
      if (cur.path.length >= 8) continue;
      for (i = 0; i < v.ops.length; i++) {
        op = v.ops[i]; n = Math.abs(op);
        if (op < 0) { if (cur.a % n || cur.b % n) continue; a = cur.a / n; b = cur.b / n; }
        else { a = cur.a * n; b = cur.b * n; if (a + b > RATIO.CAP) continue; }
        key = a + ':' + b;
        if (seen[key]) continue;
        seen[key] = true;
        queue.push({ a: a, b: b, path: cur.path.concat(op) });
      }
    }
    return null;
  };

  /* ---------- words ---------- */
  /* The mix of a pattern: "For every 2 sky tiles there are 3 sun tiles." */
  H.ratioMix = function (a, b) {
    return 'For every ' + (a === 1 ? 'sky tile' : a + ' sky tiles') + ' there ' + (b === 1 ? 'is 1 sun tile' : 'are ' + b + ' sun tiles') + '.';
  };
  /* What the court has room for. */
  H.ratioRoom = function (goal) {
    var g = H.ratioGoal(goal);
    if (g.what === 'all') return 'The court has room for ' + H.tilesText(g.need) + ' in all.';
    return 'The court has room for ' + H.tilesText(g.need, g.what) + ', and the ' + (g.what === 'sky' ? 'sun' : 'sky') + ' tiles that go with ' + (g.need === 1 ? 'it.' : 'them.');
  };
  /* What is said when a pattern of a sky and b sun tiles has been laid. */
  H.ratioAfter = function (v, a, b) {
    var all = a + b, u = H.ratioUnit(a, b), start = v.pat[0] + v.pat[1], pct, said = v.says || 'mix';
    if (said === 'each') {
      if (a === 1) return 'For each sky tile, ' + H.tilesText(b, 'sun') + '.';
      if (b === 1) return 'For each sun tile, ' + H.tilesText(a, 'sky') + '.';
      return 'This is the smallest the pattern can be: ' + H.tilesText(a, 'sky') + ' for every ' + H.tilesText(b, 'sun') + '.';
    }
    if (said === 'pct') {
      if (v.words) return b + ' of every ' + all + ' tiles are sun tiles.' + (a === b ? ' That is one half.' : '');
      return b + ' of every 100 tiles are sun tiles: that is ' + b + ' percent.';
    }
    if (said === 'in') {            // a percent, said as a small pattern
      pct = Math.round(v.pat[1] * 100 / start);
      return pct + ' percent is ' + b + ' in every ' + all + '.';
    }
    if (said === 'of') {            // a percent of a number
      pct = Math.round(v.pat[1] * 100 / start);
      if (v.words) return b + ' of the ' + all + ' tiles are sun tiles: ' + (u[0] === u[1] ? 'one half' : u[1] + ' in every ' + (u[0] + u[1])) + ', as before.';
      return b + ' of the ' + all + ' tiles are sun tiles: ' + pct + ' percent of ' + all + ' is ' + b + '.';
    }
    if (said === 'whole') {         // a number is such a percent of what?
      pct = Math.round(v.pat[1] * 100 / start);
      if (v.words) return H.tilesText(b, 'sun') + ' out of ' + all + ': ' + (u[0] === u[1] ? 'one half' : u[1] + ' in every ' + (u[0] + u[1])) + ', as before.';
      return H.tilesText(b, 'sun') + ' out of ' + all + ': ' + b + ' is ' + pct + ' percent of ' + all + '.';
    }
    return H.tilesText(a, 'sky') + ' and ' + H.tilesText(b, 'sun') + ': still ' + u[0] + ' for every ' + u[1] + '.';
  };
  /* What is said when a change is refused, or when the tiles do not fit. */
  H.ratioRefused = function (res, a, b) {
    if (res.why === 'uneven') return a + ' and ' + b + ' cannot both be shared by ' + res.n + '. Nothing changes.';
    if (res.why === 'full') return 'The slab holds a hundred tiles at most. Nothing changes.';
    return '';
  };
  H.ratioMiss = function (res) {
    var kind = res.what === 'all' ? ' tiles in all' : (res.what === 'sky' ? ' sky tiles' : ' sun tiles');
    return (res.why === 'more' ? 'Too many. ' : 'Too few. ') + 'The pattern has ' + res.have + kind + ', and the court has room for ' + res.need + '.';
  };
})(typeof window !== 'undefined' ? window : globalThis);
