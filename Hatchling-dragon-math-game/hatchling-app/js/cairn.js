/* The rules of a row of cairns, for the Stack power. Nothing here needs a browser.

   A cairn is a stack of flat stones with a name plate at its foot, and a row of cairns is a bar graph made of
   stones. The hatchling's breath lifts one stone at a time. Depending on the problem it lifts a stone from one cairn
   onto another, takes a stone from the spare pile or puts one back, or makes two cairns change places. Where a
   number is asked for, the child adds it up from number tiles. When the work looks right the child says so, and
   only then is it checked.

   A variant is {
     names   the name on each cairn's plate, from left to right as they begin: ['Larks', 'Wrens', 'Plovers']
     h       how many stones each cairn has to begin with: [4, 0, 6]
     each    (optional) how many one stone stands for: 2, 5, 10 and so on. Left out, a stone stands for 1.
     unit    (optional) what the stones count, as a word for more than one: 'sheep', 'birds', 'peats'
     moves   what may be done to the stones: 'lift' (a stone from one cairn onto another), 'pile' (a stone from the
             spare pile onto a cairn, or from a cairn back onto the pile), 'swap' (two cairns change places).
             [] where the cairns are only read.
     spare   (with 'pile') how many stones lie on the spare pile to begin with
     fixed   (optional) the cairns that are finished and whose stones stay: [0, 1, 2], as numbers into names
     goal    what is checked when the child says the work is done:
             'graph'   every cairn says what the tally says for it
             'level'   every cairn is the same height
             'number'  the tiles add up to the number asked for
     tally   (goal 'graph') what each cairn must come to say, in the order of names: [8, 4, 12]. It is written up on
             the tally board. A cairn says its stones times each, so these cairns need 4, 2 and 6 stones at each 2.
     hide    (optional, goal 'graph') the cairns whose line of the tally is not written up: [3]. The board shows a
             question mark there, and the child works the number out from the clue.
     clue    (with hide) what the hidden number is worked out from:
             { all: 18 }           all the cairns together say 18
             { mean: 6 }           the mean of all the cairns, the hidden one too, is 6
             { meanOf: [0, 1, 2] } the hidden cairn stands as tall as the mean of these cairns
     find    (goal 'number') what is asked. Every answer is in what the stones stand for, not in stones.
             { what: 'sum', of: [0, 2] }        what these cairns say together. Left out, of is every cairn.
             { what: 'more', a: [0], b: [2] }   how many more the cairns of a say than the cairns of b
             { what: 'most' } { what: 'least' } what the tallest cairn says, or the shortest
             { what: 'mean' }                   the fair share: what every cairn would say if they were level
             { what: 'median' }                 what the middle cairn says when they stand in order. With an even
                                                number of cairns, halfway between the two middle ones.
             { what: 'range' }                  how much more the tallest says than the shortest
             The answer is worked out from the cairns as they begin, so the moves on offer must not be able to change
             it: 'lift' goes only with a mean, 'swap' with anything, and 'pile' with no number at all.
     tiles   (goal 'number') the numbers the child adds up: [1, 2, 5, 10]. 0.5 is a half.
     words   true at math levels 1 to 3, where the mean is called a fair share, the median the middle one, and
             nothing is said of the range
     tail    (optional) a sentence added to what is said once the problem is done
     ask, hint1  (optional) words of this variant's own, in place of the beat's
   }

   A place is where a cairn stands now, counted from 0 at the left. Every move and every answer speaks of places.
   The model keeps h (the stones in each place), who (which cairn stands in each place, as a number into names),
   spare (the stones on the pile), tiles (the number tiles added so far), trail (what has been done to the stones),
   mistakes, and solved, which turns true when the problem is done.

   What is free. Every move the variant offers, as often as wanted: lifting, taking from the pile, putting back,
   swapping, adding a tile. A move lifts one stone, or several at once where the view lets a child do that. Each
   is undone by its opposite (lift the stone back, swap again, take the tile back), and undo() puts back the last
   thing done to the stones, whole. reset() sets the cairns out as they began. Neither touches the count of
   misses. A number can be named without touching the stones at all: they are there to think with.

   What is refused. A refused move changes nothing and is not a miss. can() and apply() say why:
     'none'   the move is not on offer here, or there is no such cairn
     'same'   a cairn cannot give a stone to itself or change places with itself
     'empty'  the cairn has too few stones to lift (have, n)
     'full'   the cairn would stand taller than H.CAIRN.MAX stones (have, n)
     'bare'   the spare pile has too few stones (have, n)
     'fixed'  the cairn is finished and its stones stay
     'big'    the tiles would add up to more than H.CAIRN.SUM
     'done'   the problem is done
   commit() is refused, with 'blank', when a number is asked for and no tile has been added.

   What is a miss. Only commit() can miss. Each miss adds 1 to mistakes, leaves the cairns and the tiles as they
   are, so the child can mend the work and say so again, and says why:
     goal 'graph'    'short' or 'tall': the leftmost cairn that is wrong (i, name), its stones (have), what it says
                     (says), what the tally says (tally, or null where that line is hidden), every wrong place (wrong),
                     and what the cairns say in all (all). The hidden cairn is named only when the others are right.
     goal 'level'    'uneven': the places of the tallest cairn and the shortest (tall, short), their names
                     (tallName, shortName) and their stones (top, low)
     goal 'number'   'stones'    the answer was counted in stones, not in what the stones stand for
                     'total'     a mean was asked for, and this is how many there are in all
                     'unsorted'  a median was asked for, and this is the middle cairn as they stand, out of order
                     'between'   an even row: this is one of the two middle cairns (lo, hi), not halfway between
                     'top'       a range was asked for, and this is what the tallest cairn says
                     'low' or 'high'  anything else. For a mean the answer also says how many cairns there are (n),
                                 what they say in all (all), and what they would say in all at this guess (would).

   What dragon sight shows. H.cairnSight(v) says which, and model.sight() gives the numbers and the words.
     'heights'  each plate shows how many stones its cairn has now (stones, never what they stand for: the
                counting in twos or fives is left to the child). For graphs built or set right from a tally, and
                for everything read off a graph: sums, how many more, the most, the least, the median and the range.
     'total'    one number for the whole row: how many stones the cairns hold now. For levelling, for the mean,
                and for one cairn built from a clue beside finished cairns (where the clue is the mean of the
                others, the number is for those others alone). It is the first half of the sum, never the answer.

   Notes for whoever builds the 3D view and the bench.
     To draw: up to H.CAIRN.ROW cairns in a row, each up to H.CAIRN.MAX flat stones, with a plate at its foot that
       shows names[model.who[place]] and, with dragon sight, a number. The spare pile where moves has 'pile'. The
       tally board for goal 'graph': each name and its number, with a question mark for the lines in hide. Where each is
       more than 1, a key stone that says "1 stone = 5". A fixed cairn should look finished (mossy, or capped).
       The view never needs model.built(): it would give the graph away.
     Buttons: tap a cairn and then another to lift a stone across (apply('lift', from, to)), or to swap the two
       where moves has 'swap' (apply('swap', a, b)). No variant offers both, so the two taps always mean one thing.
       Tap the pile and then a cairn to take a stone (apply('take', i)), a cairn and then the pile to put one
       back (apply('back', i)). A drag, or a held tap, may move several stones as one move: apply('lift', from,
       to, n), apply('take', i, n), apply('back', i, n). Put back calls undo(), and Start again reset().
       Where tiles is set: one tile for each number (apply('tile', n)), the sum so far (sum(), written with
       H.cairnNum), and a way to take the last tile back (untile()). One commit button, worded by H.cairnGo(v) and lit
       when ready() is true, calls commit(). Give it no key: a stray press would cost a miss.
     To say: H.cairnTip(model) under the den's name, H.cairnRefused(res) after a refusal, H.cairnMiss(res, v) after
       a miss, H.cairnAfter(v) once solved is true. After a 'graph' miss, mark the plates of res.wrong. After
       'uneven', mark res.tall and res.short. A miss moves nothing: the child mends the work where it stands.
     Hints: the beat's hint1 first, then dragon sight (model.sight(): write plates on the name plates, or total
       beside the row, say text, and keep the numbers up to date as stones move), then the worked example:
       ((v.words && den.dreamsWords) || den.dreams)[beat]. Its pictures are set out in moor.js.
     A den that is finished stands as H.cairnEnd(v) gives it: built, level, or in order. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};

  /* The most stones on one cairn, the most cairns in a row, and the biggest number the tiles add up to. */
  var CAIRN = H.CAIRN = { MAX: 12, ROW: 6, SUM: 999 };

  function per(v) { return v.each || 1; }
  function add(list) { return list.reduce(function (s, n) { return s + n; }, 0); }
  function every(v) { return v.h.map(function (x, i) { return i; }); }
  function pick(v, list) { return add((list || every(v)).map(function (i) { return v.h[i]; })); }
  function sorted(list) { return list.slice().sort(function (a, b) { return a - b; }); }
  /* The middle of a list as it stands: its middle number, or halfway between its two middle numbers. */
  function middle(list) {
    var n = list.length;
    return n % 2 ? list[(n - 1) / 2] : (list[n / 2 - 1] + list[n / 2]) / 2;
  }

  /* A number as it is written: 7, or 4½ where it ends in a half. */
  H.cairnNum = function (n) {
    var w = Math.floor(n);
    return n === w ? String(n) : (w ? String(w) : '') + '½';
  };
  /* How many stones each cairn must have for its graph to match the tally. */
  H.cairnWant = function (v) { return v.tally.map(function (t) { return t / per(v); }); };
  /* The number a variant asks for, worked out from the cairns as they begin. The moves that may be offered beside
     a question never change it: see find, at the top of this file. */
  H.cairnAnswer = function (v) {
    var f = v.find, e = per(v), s = sorted(v.h), n = s.length;
    if (f.what === 'sum') return pick(v, f.of) * e;
    if (f.what === 'more') return (pick(v, f.a) - pick(v, f.b)) * e;
    if (f.what === 'most') return s[n - 1] * e;
    if (f.what === 'least') return s[0] * e;
    if (f.what === 'range') return (s[n - 1] - s[0]) * e;
    if (f.what === 'mean') return add(s) * e / n;
    if (f.what === 'median') return middle(s) * e;
    return NaN;
  };
  /* What dragon sight shows: 'heights' (a number on every plate) or 'total' (one number for the whole row). */
  H.cairnSight = function (v) {
    if (v.goal === 'level' || (v.goal === 'number' && v.find.what === 'mean')) return 'total';
    /* A cairn built from a clue beside finished cairns: the total is the sum to start from. Where every cairn is
       still to be set right, the plates are more use, and the hidden line is worked out from the tally board. */
    return v.goal === 'graph' && v.clue && v.fixed ? 'total' : 'heights';
  };
  /* The words on the commit button. */
  H.cairnGo = function (v) { return v.goal === 'graph' ? 'That is the graph' : (v.goal === 'level' ? 'They are level' : 'That is my answer'); };
  /* How the row stands when its problem is done, for a den that is finished: { h, who, spare }.
     A graph is built, a fair share that comes out whole is level, and cairns that could be swapped stand in order. */
  H.cairnEnd = function (v) {
    var h = v.h.slice(), who = every(v), spare = v.spare || 0, n = h.length, all = add(h), moves = v.moves || [];
    if (v.goal === 'graph') { h = H.cairnWant(v); spare += all - add(h); }
    else if (v.goal === 'level' || (v.find.what === 'mean' && moves.indexOf('lift') >= 0 && all % n === 0)) h = h.map(function () { return all / n; });
    else if (moves.indexOf('swap') >= 0) {
      who.sort(function (a, b) { return v.h[a] - v.h[b] || a - b; });
      h = who.map(function (i) { return v.h[i]; });
    }
    return { h: h, who: who, spare: spare };
  };

  function CairnModel(v) { this.v = v; this.mistakes = 0; this.reset(); }
  /* Set the cairns out as they began, and take every tile back. The misses stay. */
  CairnModel.prototype.reset = function () {
    this.h = this.v.h.slice();        // the stones on the cairn in each place, from left to right
    this.who = every(this.v);         // which cairn stands in each place: a number into names
    this.spare = this.v.spare || 0;   // the stones on the spare pile
    this.tiles = [];                  // the number tiles added so far
    this.trail = [];                  // what has been done to the stones, in order: [kind, a, b, how many stones]
    this.solved = false;
  };
  CairnModel.prototype.name = function (place) { return this.v.names[this.who[place]]; };
  /* What the cairn in a place says: its stones times what one stone stands for. */
  CairnModel.prototype.says = function (place) { return this.h[place] * per(this.v); };
  /* How many stones the cairns hold between them. */
  CairnModel.prototype.stones = function () { return add(this.h); };
  /* What the tiles add up to so far. */
  CairnModel.prototype.sum = function () { return add(this.tiles); };
  CairnModel.prototype.level = function () { var h = this.h; return h.every(function (x) { return x === h[0]; }); };
  CairnModel.prototype.sorted = function () { var h = this.h; return h.every(function (x, i) { return i === 0 || h[i - 1] <= x; }); };
  /* Does every cairn match the tally? For the checks only: a view that showed it would give the graph away. */
  CairnModel.prototype.built = function () {
    var want = this.v.tally ? H.cairnWant(this.v) : null, me = this;
    return !!want && this.h.every(function (x, k) { return x === want[me.who[k]]; });
  };
  /* Can the commit button be pressed? A number needs at least one tile. */
  CairnModel.prototype.ready = function () { return !this.solved && (this.v.goal !== 'number' || this.tiles.length > 0); };

  /* Can this be done now? If not, why: the list is at the top of this file.
       can('lift', from, to, n)   n stones from the cairn in one place onto the cairn in another
       can('take', place, n)      n stones from the spare pile onto a cairn
       can('back', place, n)      n stones from a cairn back onto the pile
       can('swap', a, b)          the cairns in two places change places
       can('tile', number)        a number tile is added to the answer
     n is 1 where it is left out. Stones move all together or not at all. */
  CairnModel.prototype.can = function (kind, a, b, n) {
    var v = this.v, me = this, moves = v.moves || [], pile = kind === 'take' || kind === 'back', to;
    function place(k) { return k === Math.floor(k) && k >= 0 && k < me.h.length; }
    function no(why, k, have) {
      var res = { ok: false, why: why };
      if (k != null) { res.i = k; res.name = me.name(k); }
      if (have != null) { res.have = have; res.n = n; }
      return res;
    }
    function stays(k) { return (v.fixed || []).indexOf(me.who[k]) >= 0; }
    if (this.solved) return no('done');
    if (kind === 'tile') {
      if (v.goal !== 'number' || (v.tiles || []).indexOf(a) < 0) return no('none');
      return this.sum() + a > CAIRN.SUM ? no('big') : { ok: true };
    }
    if (['lift', 'take', 'back', 'swap'].indexOf(kind) < 0 || moves.indexOf(pile ? 'pile' : kind) < 0 || !place(a)) return no('none');
    if (kind === 'lift' || kind === 'swap') {
      if (!place(b)) return no('none');
      if (a === b) return no('same', a);
    }
    if (kind === 'swap') return { ok: true };
    if (pile) n = b;
    if (n == null) n = 1;
    if (n !== Math.floor(n) || n < 1) return no('none');
    if (stays(a)) return no('fixed', a);
    if (kind === 'lift' && stays(b)) return no('fixed', b);
    if (kind === 'take' && this.spare < n) return no('bare', null, this.spare);
    if (kind !== 'take' && this.h[a] < n) return no('empty', a, this.h[a]);
    to = kind === 'lift' ? b : (kind === 'take' ? a : -1);
    if (to >= 0 && this.h[to] + n > CAIRN.MAX) return no('full', to, this.h[to]);
    return { ok: true, n: n };
  };
  CairnModel.prototype.apply = function (kind, a, b, n) {
    var res = this.can(kind, a, b, n), t;
    if (!res.ok) return res;
    if (kind === 'tile') { this.tiles.push(a); return res; }
    n = res.n;
    if (kind === 'lift') { this.h[a] -= n; this.h[b] += n; }
    else if (kind === 'take') { this.spare -= n; this.h[a] += n; }
    else if (kind === 'back') { this.h[a] -= n; this.spare += n; }
    else {
      t = this.h[a]; this.h[a] = this.h[b]; this.h[b] = t;
      t = this.who[a]; this.who[a] = this.who[b]; this.who[b] = t;
    }
    this.trail.push(kind === 'swap' ? [kind, a, b, 0] : [kind, a, kind === 'lift' ? b : null, n]);
    return res;
  };
  /* Put back the last thing done to the stones, however many stones it moved. */
  CairnModel.prototype.undo = function () {
    var was, kind, a, b, n, t;
    if (this.solved || !this.trail.length) return false;
    was = this.trail.pop(); kind = was[0]; a = was[1]; b = was[2]; n = was[3];
    if (kind === 'lift') { this.h[b] -= n; this.h[a] += n; }
    else if (kind === 'take') { this.h[a] -= n; this.spare += n; }
    else if (kind === 'back') { this.spare -= n; this.h[a] += n; }
    else {
      t = this.h[a]; this.h[a] = this.h[b]; this.h[b] = t;
      t = this.who[a]; this.who[a] = this.who[b]; this.who[b] = t;
    }
    return true;
  };
  /* Take the last number tile back. */
  CairnModel.prototype.untile = function () {
    if (this.solved || !this.tiles.length) return false;
    this.tiles.pop();
    return true;
  };

  /* The child says the work is done. Right, and the problem is solved. Wrong is a miss, and says why.
     Nothing is moved or taken back by a miss, so the work can be mended from where it stands. */
  CairnModel.prototype.commit = function () {
    var v = this.v, me = this, e = per(v), h = this.h, hid = v.hide || [], want, wrong, k, c, res, g, ans, what, s, n, mid, lo, hi;
    if (this.solved) return { ok: false, why: 'done' };
    if (v.goal === 'graph') {
      want = H.cairnWant(v); wrong = [];
      h.forEach(function (x, p) { if (x !== want[me.who[p]]) wrong.push(p); });
      if (!wrong.length) { this.solved = true; return { ok: true }; }
      this.mistakes++;
      /* A cairn whose line of the tally can be read is named first. The hidden one is named only when the rest
         are right, so that what the cairns say in all is wrong by exactly what the hidden one is out. */
      k = wrong.filter(function (p) { return hid.indexOf(me.who[p]) < 0; })[0];
      if (k == null) k = wrong[0];
      c = this.who[k];
      return {
        ok: false, why: h[k] < want[c] ? 'short' : 'tall', i: k, name: this.name(k), have: h[k], says: h[k] * e,
        tally: hid.indexOf(c) >= 0 ? null : v.tally[c], wrong: wrong, all: this.stones() * e
      };
    }
    if (v.goal === 'level') {
      if (this.level()) { this.solved = true; return { ok: true, each: h[0] }; }
      this.mistakes++;
      res = { ok: false, why: 'uneven', tall: 0, short: 0 };
      h.forEach(function (x, p) { if (x > h[res.tall]) res.tall = p; if (x < h[res.short]) res.short = p; });
      res.top = h[res.tall]; res.low = h[res.short];
      res.tallName = this.name(res.tall); res.shortName = this.name(res.short);
      return res;
    }
    if (!this.tiles.length) return { ok: false, why: 'blank' };            // nothing has been named yet: not a miss
    g = this.sum(); ans = H.cairnAnswer(v); what = v.find.what; s = sorted(h); n = h.length;
    if (g === ans) { this.solved = true; return { ok: true, guess: g }; }
    this.mistakes++;
    res = { ok: false, why: g < ans ? 'low' : 'high', guess: g };
    if (e > 1 && g * e === ans) res.why = 'stones';
    else if (what === 'mean') {
      res.n = n; res.all = add(h) * e; res.would = g * n;
      if (g === res.all) res.why = 'total';
    } else if (what === 'median') {
      mid = middle(h) * e; lo = s[Math.ceil(n / 2) - 1] * e; hi = s[Math.floor(n / 2)] * e;
      if (!this.sorted() && g === mid) res.why = 'unsorted';
      else if (lo !== hi && (g === lo || g === hi)) { res.why = 'between'; res.lo = lo; res.hi = hi; }
    } else if (what === 'range' && g === s[n - 1] * e) res.why = 'top';
    return res;
  };

  /* What dragon sight shows now: { show, plates, total, text }. plates are the stones on the cairn in each place,
     and total is how many stones the cairns hold between them. The view shows the one that show names. */
  CairnModel.prototype.sight = function () {
    var v = this.v, me = this, e = per(v), n = this.h.length, all = this.stones(), show = H.cairnSight(v), what = v.find && v.find.what, text;
    var key = e > 1 ? ' Every stone stands for ' + e + '.' : '';
    if (show === 'total' && v.clue && v.clue.meanOf) {
      /* a cairn as tall as the mean of the others: the number is for those others, and the new cairn is left out */
      n = v.clue.meanOf.length;
      all = add(this.h.filter(function (x, p) { return v.clue.meanOf.indexOf(me.who[p]) >= 0; }));
      text = 'The other cairns hold ' + stonesText(all) + ' between them, and there are ' + n + ' of them.' + key + ' Share those out equally in your head.';
    } else if (show === 'total') {
      text = (v.goal === 'graph' ? 'So far the cairns hold ' : 'The cairns hold ') + stonesText(all) + ' between them, and there are ' + n + ' cairns.' + key;
      if (v.goal === 'level') text += ' A fair share gives every cairn the same.';
      else if (v.goal === 'number') text += ' Share them out equally, in your head or with the stones.';
      else if (v.clue.all != null) text += ' Set that against what they should say in all.';
      else text += ' Work out what ' + n + ' cairns must say in all for that mean.';
    } else {
      text = 'Each plate shows how many stones its cairn has.' + key;
      if (v.goal === 'graph') text += ' Set every cairn against its line of the tally.' + (v.clue ? ' The hidden line is what is left of the number in all.' : '');
      else if (what === 'median') text += ' In order, the numbers climb like steps. Count in from both ends to the middle.';
      else if (what === 'range' || what === 'most' || what === 'least') text += ' Look for the biggest number and the smallest.';
      else text += ' Pick out the cairns that are asked about.';
    }
    return { show: show, plates: this.h.slice(), total: all, text: text };
  };
  H.CairnModel = CairnModel;

  /* ---------- words ---------- */
  function num(n) { return H.cairnNum(n); }
  function unit(v) { return v.unit ? ' ' + v.unit : ''; }
  function stonesText(n) { return n === 1 ? '1 stone' : (n ? n : 'no') + ' stones'; }
  /* "Larks, Wrens and Plovers", and "4, 2 and 5" */
  function andList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function listText(list) { return andList(list.map(num)); }
  function plus(list) { return list.join(' + '); }

  /* A line for under the den's name: what can be done now. */
  H.cairnTip = function (m) {
    var v = m.v, moves = v.moves || [], lift = moves.indexOf('lift') >= 0, pile = moves.indexOf('pile') >= 0;
    if (m.solved) return v.goal === 'graph' ? 'The graph is built.' : (v.goal === 'level' ? 'The cairns are level.' : 'That is the number.');
    if (v.goal === 'graph') return (lift ? 'Take stones from the spare pile, or lift them across.' : 'Take stones from the spare pile, or put them back.') + ' Say so when the graph is right.';
    if (v.goal === 'level') return 'Lift stones from tall cairns onto short ones. Say so when they are level.';
    if (m.tiles.length) return 'Your answer so far is ' + H.cairnNum(m.sum()) + '. Say so when it is right, or take a number back.';
    if (moves.indexOf('swap') >= 0) return 'Tap two cairns to make them change places. Then add up your answer.';
    if (lift) return 'Lift stones across to try it out. Then add up your answer.';
    return pile ? 'Add up your answer.' : 'These cairns stay as they are. Add up your answer.';
  };

  /* What is said when a move is refused. A move that is not on offer, or one made when the problem is done, has no words:
     the view does not offer those. */
  H.cairnRefused = function (res) {
    if (res.why === 'same') return 'That is the same cairn. Choose two different cairns. Nothing changes.';
    if (res.why === 'empty') return res.have ? 'The ' + res.name + ' cairn has only ' + stonesText(res.have) + ', so ' + res.n + ' cannot be lifted. Nothing changes.' : 'The ' + res.name + ' cairn has no stone to lift. Nothing changes.';
    if (res.why === 'full') {
      return res.have == null || res.have >= CAIRN.MAX ? 'The ' + res.name + ' cairn has ' + CAIRN.MAX + ' stones, and that is as tall as a cairn can stand. Nothing changes.'
        : 'That would make the ' + res.name + ' cairn taller than ' + CAIRN.MAX + ' stones, and no cairn can stand so tall. Nothing changes.';
    }
    if (res.why === 'bare') return res.have ? 'The spare pile has only ' + stonesText(res.have) + ' left, so ' + res.n + ' cannot be taken. Nothing changes.' : 'The spare pile is empty. Nothing changes.';
    if (res.why === 'fixed') return 'The ' + res.name + ' cairn is finished, and its stones stay where they are. Nothing changes.';
    if (res.why === 'big') return 'No answer here is as big as that. Take a number back first.';
    if (res.why === 'blank') return 'Add up your answer with the number tiles first.';
    return '';
  };

  /* What is said after a miss: what is wrong, in a way that can be mended. */
  H.cairnMiss = function (res, v) {
    var e = per(v), g = res.guess != null ? num(res.guess) : '', what = v.find && v.find.what, share = v.words ? 'fair share' : 'mean', way, n;
    if (res.why === 'short' || res.why === 'tall') {
      way = ' The ' + res.name + ' cairn is too ' + res.why + '.';
      if (res.tally != null) {
        return 'The ' + res.name + ' cairn has ' + stonesText(res.have) + (e > 1 && res.have ? '. Each stands for ' + e + ', so it says ' + res.says : '') + ', and the tally says ' + res.tally + '.' + way;
      }
      if (v.clue.all != null) return 'The cairns say ' + res.all + ' in all, and there should be ' + v.clue.all + '.' + way;
      if (v.clue.mean != null) {
        n = v.h.length;
        return 'The cairns say ' + res.all + ' in all. For a mean of ' + num(v.clue.mean) + ' on ' + n + ' cairns that is too ' + (res.why === 'short' ? 'few' : 'many') + '.' + way;
      }
      return 'The ' + res.name + ' cairn has ' + stonesText(res.have) + '. The mean of the other cairns is ' + (res.why === 'short' ? 'more' : 'less') + ' than that.';
    }
    if (res.why === 'uneven') {
      return 'The ' + res.tallName + ' cairn has ' + stonesText(res.top) + ' and the ' + res.shortName + ' cairn has ' + (res.low ? stonesText(res.low) : 'none') + '. They are not level yet.';
    }
    if (res.why === 'stones') return g + ' is how many stones there are. Each stone stands for ' + e + unit(v) + '.';
    if (res.why === 'total') return g + ' is how many there are in all. Share them out between the ' + res.n + ' cairns.';
    if (res.why === 'unsorted') {
      return g + (v.h.length % 2 ? ' is the middle cairn as they stand' : ' is halfway between the two middle cairns as they stand') + ', but the cairns are not in order. Put them in order first.';
    }
    if (res.why === 'between') return 'There are two middle cairns, and they say ' + num(res.lo) + ' and ' + num(res.hi) + '. The answer lies halfway between them.';
    if (res.why === 'top') return g + ' is what the tallest cairn says. How much more is that than the shortest?';
    way = res.why === 'low' ? 'more' : 'less';
    if (what === 'mean') {
      return 'If every cairn said ' + g + ', there would be ' + num(res.would) + ' in all, and there are ' + res.all + '. The ' + share + ' is ' + way + ' than ' + g + '.';
    }
    if (what === 'most') return 'Not ' + g + '. The tallest cairn says ' + way + ' than that.';
    if (what === 'least') return 'Not ' + g + '. The shortest cairn says ' + way + ' than that.';
    if (what === 'median') return 'Not ' + g + '. With the cairns in order, the middle of the row says ' + way + ' than that.';
    if (what === 'range') return 'Not ' + g + '. From the shortest cairn up to the tallest is ' + way + ' than that.';
    if (what === 'more') return 'Not ' + g + '. Set the two counts side by side: the gap between them is ' + way + ' than that.';
    if (v.find.of && v.find.of.length === 1) return 'Not ' + g + '. Count again: the ' + v.names[v.find.of[0]] + ' cairn says ' + way + ' than that.';
    return 'Not ' + g + '. Count again: together they say ' + way + ' than that.';
  };

  /* What is said once the problem is done: the answer, and how it is reached from the cairns as they began. */
  H.cairnAfter = function (v) {
    var e = per(v), h = v.h, n = h.length, all = add(h) * e, f = v.find, s = sorted(h), out, i, c, want, rest, a, b, lo, hi, m;
    var says = function (x) { return x * e; };
    if (v.goal === 'graph') {
      want = H.cairnWant(v);
      if (!v.clue) {
        out = e > 1 ? 'The graph matches the tally. Each stone stands for ' + e + ', so the ' + v.names[0] + ' cairn\'s ' + stonesText(want[0]) + ' say ' + v.tally[0] + '.'
          : 'The graph matches the tally: ' + listText(v.tally) + '.';
      } else {
        c = v.hide[0]; rest = add(v.tally) - v.tally[c];
        if (v.clue.all != null) out = 'The other cairns say ' + rest + ', and ' + v.clue.all + ' − ' + rest + ' = ' + v.tally[c] + '.';
        else if (v.clue.mean != null) out = 'A mean of ' + num(v.clue.mean) + ' on ' + n + ' cairns makes ' + n + ' × ' + num(v.clue.mean) + ' = ' + add(v.tally) + ' in all. The others say ' + rest + ', and ' + add(v.tally) + ' − ' + rest + ' = ' + v.tally[c] + '.';
        else out = 'The other cairns say ' + rest + ' in all, and ' + rest + ' ÷ ' + v.clue.meanOf.length + ' = ' + v.tally[c] + '. That is their mean.';
        out += ' The ' + v.names[c] + ' cairn says ' + v.tally[c] + (e > 1 ? ', with ' + stonesText(want[c]) : '') + '.';
      }
    } else if (v.goal === 'level') {
      out = 'Every cairn has ' + stonesText(all / n) + '. ' + all + ' stones shared between ' + n + ' cairns is ' + (all / n) + ' each: a fair share.';
    } else if (f.what === 'sum') {
      a = f.of || every(v); b = pick(v, a);
      if (a.length === 1) {
        out = 'The ' + v.names[a[0]] + ' cairn ' + (e > 1 ? 'has ' + stonesText(b) + ', and each stands for ' + e + ': it says ' : 'says ') + says(b) + unit(v) + '.';
      } else {
        out = (a.length < n ? andList(a.map(function (k) { return v.names[k]; })) + ': ' : '') + plus(a.map(function (k) { return h[k]; })) + ' = ' + b +
          (e > 1 ? ' stones, and ' + b + ' × ' + e + ' = ' + says(b) : '') + unit(v) + (a.length === n ? ' in all.' : '.');
      }
    } else if (f.what === 'more') {
      a = f.a.map(function (k) { return says(h[k]); }); b = f.b.map(function (k) { return says(h[k]); });
      out = (a.length > 1 ? plus(a) + ' = ' + add(a) + '. ' : '') + (b.length > 1 ? plus(b) + ' = ' + add(b) + '. ' : '') +
        add(a) + ' − ' + add(b) + ' = ' + (add(a) - add(b)) + ': that is ' + (add(a) - add(b)) + ' more' + unit(v) + '.';
    } else if (f.what === 'most' || f.what === 'least') {
      i = h.indexOf(f.what === 'most' ? s[n - 1] : s[0]);
      out = 'The ' + v.names[i] + ' cairn is the ' + (f.what === 'most' ? 'tallest' : 'shortest') + (e > 1 ? ', with ' + stonesText(h[i]) + '. Each stands for ' + e + ', so it says ' + says(h[i]) : ': it says ' + h[i]) + unit(v) + '.';
    } else if (f.what === 'mean') {
      m = num(all / n);
      out = 'The cairns say ' + all + ' in all, and ' + all + ' ÷ ' + n + ' = ' + m + '. ' + (v.words ? 'A fair share is ' + m + ' each.' : 'The mean is ' + m + '.');
    } else if (f.what === 'median') {
      lo = says(s[Math.ceil(n / 2) - 1]); hi = says(s[Math.floor(n / 2)]);
      out = 'In order: ' + s.map(says).join(', ') + '. ' + (n % 2 ? 'The middle one is ' + lo + (v.words ? '.' : ': the median.')
        : 'The two middle ones are ' + lo + ' and ' + hi + ', and halfway between them is ' + num((lo + hi) / 2) + (v.words ? '.' : ': the median.'));
    } else {
      out = 'The tallest says ' + says(s[n - 1]) + ' and the shortest ' + says(s[0]) + '. ' + says(s[n - 1]) + ' − ' + says(s[0]) + ' = ' + says(s[n - 1] - s[0]) + (v.words ? ' more' + unit(v) + '.' : unit(v) + ': the range.');
    }
    return out + (v.tail ? ' ' + v.tail : '');
  };
})(typeof window !== 'undefined' ? window : globalThis);
