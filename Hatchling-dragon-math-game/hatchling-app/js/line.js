/* The rules of a pier, for the Leap power. Nothing here needs a browser.

   A pier is a number line to walk on. It crosses a long pool (world.js), so whatever leaves it lands in the water.
   Its deck has a mark for every step, and a post stands at every round number.
   The hatchling stands on one mark, and lanterns hang at others. On the bench lie jump tiles: +10 goes ten forward,
   −1 goes one back. The child chooses tiles, and the leap is their sum. At the word, the hatchling leaps that far
   along the pier. If it lands on a dark lantern, the lantern lights and the hatchling stays there: the next leap
   begins from that mark. If it lands anywhere else, that is a miss, and the hatchling comes back.

   A variant is {
     at      the mark the hatchling stands on to begin with
     lamps   the marks where lanterns hang. They may be lit in any order.
     tiles   the jumps on offer, such as [10, 1, -1, -10]
     ends    the first mark of the pier and the last: [30, 70]. A pier begins and ends at a post.
     post    a post stands at every multiple of this
     step    (optional) how far apart the marks are: 1 unless it says 10, 100, 0.1 or 0.01. Every number of a
             variant is a whole count of steps, so wherever a leap lands there is a mark.
     cap     (optional) the most tiles one leap may hold. Without it a leap holds LINE.ROOM: all the bench has room for.
     blank   (optional) true where no post says its number: only the hatchling's mark and the lanterns do
     near    (optional) true where only the lantern nearest to the hatchling will light. Landing on another is a miss.
     trip    (optional) the journey that ended where the hatchling stands, part by part: [25], or [30, -4]. The one
             lantern hangs where that journey began, and its number stays hidden until it is lit.
     ask, hint1  (optional) words of this variant's own, in place of the beat's
   }

   Free: putting a tile on the bench, taking the last one back, taking them all back, and starting the pier again
   (which keeps the count of misses). Tiles may be chosen in any order, and while the sum is being made it may
   wander past the lantern or off the pier.

   Refused, and never counted: a tile that is not on offer; a tile more than the leap may hold; a leap with no
   tiles, or with tiles that add up to nothing; a leap that would land in the water, past either end of the pier;
   a leap onto a lantern that is already alight; and anything at all once the pier is done.

   A miss, counted in `mistakes`: a leap that lands on the pier, but not on a dark lantern that will light. It says
   why: it fell 'short' of the lantern, it went 'past' it, it went 'away' from it, or it landed on a lantern too
   'far' to light because another is nearer. After a miss the hatchling stands where it stood before and the tiles
   are still on the bench, so the child mends the leap with a tile more or a tile fewer. Nothing is started again.

   Dragon sight shows numbers on marks. It never says how far the leap is: on most piers that is the answer.
   It lights stepping stones on a way to the nearest dark lantern, each with its number, and leaves the hops
   between them for the child to count. The way is the plain one: jumps that all go towards the lantern, big
   ones first. Where a leap will not hold that many tiles, it is the way with the fewest tiles, past the lantern
   and back to it. Where a journey is to be undone, it is that journey walked backwards, its last part first.
   Where the nearest of two lanterns is asked for, one mark is lit and no more: the mark halfway between them.
   The number of a lantern is never written by dragon sight, so a hidden one stays hidden.

   Notes for whoever builds the view and the bench.
   To be drawn, all of it from lineMarks(v, m):
     the deck, with a mark (a plank, a notch) for each entry. They are evenly spaced, and x runs from 0 to 1
       along the pier: lineX(v, n) gives the same for any number. A pier has between 11 marks and LINE.MARKS,
       so the same deck is drawn at very different scales.
     a post at each mark that has one, and the text of each mark that has any, on a board or a tag
     the hatchling, on the mark that is `here`
     a lantern over each mark that has a `lamp`, dark or alight as m.lit says. Its text is its number, or a
       question mark while that is hidden. Where the nearest is asked for, the other lantern never lights.
     the leap, as an arc from res.from to res.to. After a miss the hatchling lands, the mark it landed on shows
       its number (res.to) while the words are said, and then the hatchling leaps back.
     dragon sight: the marks of lineSight(v, m) in gold, with their numbers. Its hops may be drawn as arcs.
       It is asked for again after every lantern, because it follows the hatchling.
   On the bench:
     a button for each of v.tiles, in that order. lineJump(t) is written on it, and a screen reader is told
       'Add a jump of ' + lineJumpWords(t). It calls add(t).
     a button that takes the last tile back: undo(). clear() takes them all back, if a way to do that is wanted.
     the running total of the leap: lineJump(m.total()), or a question mark while the bench is empty
     Leap: leap(). It should have no key of its own, because a stray press would cost a miss.
     the two buttons every den has: start again, which is reset(), and ask the hatchling
     lineTip(m) is the line under the den's name, and beat.rune(v, m) is the number sentence beside it.
       Where v.cap is set the child should be able to see how many tiles a leap holds: m.room() more will fit.
   What to say. Every answer from add and leap has ok, and an answer that is a miss has miss as well:
     ok       a tile went down, or a lantern lit. While others are still dark: lineLit(res). After the last
              one, when m.done is true: lineAfter(v, m).
     miss     lineMiss(res). It says where the leap landed and which way the lantern lies, never how far.
              Where the nearest lantern is asked for it does not say which way either: that is the answer.
     neither  it was refused: lineRefused(res). Nothing moves, and nothing is counted.
   The third hint is a worked example: three pictures of another pier, set out at the top of strand.js and drawn
   from the same lineMarks.
   Never show where the leap as it stands would land before it is made. Working that out is the sum.

   How these notes were settled (leap.js for the visit, world.js for the pier, ui.js for the bench and the example):
   the whole pier is always in view and always the same length, so its planks are broad where the marks are few and
   narrow where they are many, and every fifth and tenth plank is longer, as on a ruler. A leap is made tile by tile,
   in the order the tiles were chosen, so that each jump is seen to land; if a jump on the way would come down off the
   pier, the leap is made in one. Dragon sight draws its hops as arcs. Numbers are tags written over the picture: the
   posts' are thinned to every second, fifth or tenth where the screen is too narrow for them all. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};

  /* The most tiles the bench holds for one leap, and the most marks a pier can carry. */
  var LINE = H.LINE = { ROOM: 12, MARKS: 121 };
  var MINUS = '−';                     // the minus sign, as it is written on tiles and marks

  /* No number on a pier has more than two decimal places. Every sum is done in whole hundredths, so that it comes out exact. */
  function T(n) { return Math.round(n * 100); }
  function N(t) { return t / 100 || 0; }
  /* Two numbers of a pier added, exactly. */
  H.lineAdd = function (a, b) { return N(T(a) + T(b)); };

  /* A number as it is written on a pier: "3,000", "−12", "2.5". */
  H.lineNum = function (n) {
    var t = T(n), a = Math.abs(t), part = a % 100, whole = String((a - part) / 100).replace(/\B(?=(\d{3})+$)/g, ',');
    return (t < 0 ? MINUS : '') + whole + (part ? '.' + (part < 10 ? '0' : '') + String(part).replace(/0$/, '') : '');
  };
  var num = H.lineNum;
  /* A jump as it is written, on a tile or as the total of a leap: "+10", "−0.1". And as it is said: "10 forward", "0.1 back". */
  H.lineJump = function (n) { return (T(n) > 0 ? '+' : '') + num(n); };
  H.lineJumpWords = function (n) { return num(Math.abs(n)) + (n < 0 ? ' back' : ' forward'); };
  /* What a size of jump, or of the gap between two posts, is called: "ten", "hundredth". many: "tens", "hundredths". */
  var UNITS = { 100000: 'thousand', 10000: 'hundred', 1000: 'ten', 100: 'one', 10: 'tenth', 1: 'hundredth' };
  H.lineUnit = function (n, many) { var u = UNITS[Math.abs(T(n))]; return u ? u + (many ? 's' : '') : ''; };
  /* One leap as a number sentence: "36 + 23 = 59", "73 − 32 = 41". */
  H.lineEq = function (from, to) {
    var d = T(to) - T(from);
    return num(from) + (d < 0 ? ' ' + MINUS + ' ' : ' + ') + num(N(Math.abs(d))) + ' = ' + num(to);
  };
  /* The marks that a run of jumps touches one after another, beginning from a mark. */
  H.lineStones = function (from, hops) { var t = T(from); return hops.map(function (h) { t += T(h); return N(t); }); };

  /* How many tiles one leap may hold on this pier. */
  H.lineRoom = function (v) { return v.cap > 0 ? Math.min(v.cap, LINE.ROOM) : LINE.ROOM; };
  /* Which lanterns are to be lit: all of them, or with `near` only the one nearest to where the hatchling begins. */
  H.lineWanted = function (v) {
    var best = -1, gap = 0, i, g;
    if (!v.near) return v.lamps.map(function () { return true; });
    for (i = 0; i < v.lamps.length; i++) {
      g = Math.abs(T(v.lamps[i]) - T(v.at));
      if (best < 0 || g < gap) { best = i; gap = g; }
    }
    return v.lamps.map(function (l, k) { return k === best; });
  };
  /* The dark lantern, of those that are to be lit, nearest to a mark: its place in v.lamps, or -1 when none is left. */
  function nextLamp(v, at, lit) {
    var want = H.lineWanted(v), best = -1, gap = 0, i, g;
    for (i = 0; i < v.lamps.length; i++) {
      if (!want[i] || lit[i]) continue;
      g = Math.abs(T(v.lamps[i]) - T(at));
      if (best < 0 || g < gap) { best = i; gap = g; }
    }
    return best;
  }

  function LineModel(v) { this.v = v; this.want = H.lineWanted(v); this.mistakes = 0; this.reset(); }
  LineModel.prototype.reset = function () {
    this.at = this.v.at;                          // the mark the hatchling stands on
    this.lit = this.v.lamps.map(function () { return false; });
    this.plan = [];                               // the tiles on the bench, in the order they were chosen
    this.trail = [];                              // the leaps that lit a lantern, in order: { from, to, tiles }
    this.done = false;
  };
  /* How many lanterns are still to be lit, how many more tiles the leap will hold, and the leap as it stands. */
  LineModel.prototype.left = function () {
    var n = 0, i;
    for (i = 0; i < this.lit.length; i++) if (this.want[i] && !this.lit[i]) n++;
    return n;
  };
  LineModel.prototype.room = function () { return H.lineRoom(this.v) - this.plan.length; };
  LineModel.prototype.total = function () {
    var s = 0, i;
    for (i = 0; i < this.plan.length; i++) s += T(this.plan[i]);
    return N(s);
  };
  /* Can this tile go on the bench? If not, why: 'done' (the pier is finished), 'none' (no such tile is on offer),
     'cap' (the leap holds all the tiles it may: cap says how many that is). */
  LineModel.prototype.can = function (t) {
    if (this.done) return { ok: false, why: 'done' };
    if (this.v.tiles.indexOf(t) < 0) return { ok: false, why: 'none' };
    if (this.room() <= 0) return { ok: false, why: 'cap', cap: H.lineRoom(this.v) };
    return { ok: true };
  };
  LineModel.prototype.add = function (t) {
    var res = this.can(t);
    if (res.ok) this.plan.push(t);
    return res;
  };
  /* Take the last tile back, or all of them. False when the bench is empty, as it always is once the pier is done. */
  LineModel.prototype.undo = function () {
    if (!this.plan.length) return false;
    this.plan.pop();
    return true;
  };
  LineModel.prototype.clear = function () {
    if (!this.plan.length) return false;
    this.plan = [];
    return true;
  };
  /* Can the leap as it stands be made? If not, why: 'done', 'empty' (no tiles), 'still' (the tiles add up to nothing),
     'off' (it would land past an end of the pier: end says which mark that is), 'lit' (it would land on lantern i, which is alight). */
  LineModel.prototype.canLeap = function () {
    var v = this.v, d = T(this.total()), to = T(this.at) + d, i;
    if (this.done) return { ok: false, why: 'done' };
    if (!this.plan.length) return { ok: false, why: 'empty' };
    if (!d) return { ok: false, why: 'still' };
    if (to < T(v.ends[0])) return { ok: false, why: 'off', end: v.ends[0] };
    if (to > T(v.ends[1])) return { ok: false, why: 'off', end: v.ends[1] };
    for (i = 0; i < v.lamps.length; i++) if (this.lit[i] && T(v.lamps[i]) === to) return { ok: false, why: 'lit', i: i };
    return { ok: true };
  };
  /* Make the leap.
     { ok: true, i, from, to, leap, tiles, left } lights lantern i. The hatchling stands on its mark now, the tiles
     are spent, and the next leap begins there. left: how many lanterns are still to be lit.
     A leap that cannot be made is refused as canLeap says: nothing moves and nothing is counted.
     Any other leap is a miss, and says so: { ok: false, miss: true, why, ... }. It is counted, the hatchling comes
     back to `from`, and the tiles stay on the bench.
       why   'short'  it landed before it reached the lantern
             'past'   it went over the lantern and landed beyond it
             'away'   it went the other way: no dark lantern hangs on that side
             'far'    it landed on lantern i, which will not light because another is nearer
       from, to, leap  the mark it leapt from, the mark it landed on, and the leap that was made
       i     the lantern the miss is measured against: of the dark lanterns that lie the way the leap went, the one
             nearest to where it landed. Where none lies that way, the nearest dark lantern.
       off   how far from that lantern it landed (not given for 'far')
       near  true where the nearest lantern is asked for. There, which way a lantern lies is not for the telling. */
  LineModel.prototype.leap = function () {
    var v = this.v, res = this.canLeap(), from, d, to, hit = -1, best = -1, any = -1, i, g, gap = 0, anyGap = 0, lamp;
    if (!res.ok) return res;
    from = T(this.at); d = T(this.total()); to = from + d;
    for (i = 0; i < v.lamps.length; i++) if (T(v.lamps[i]) === to) hit = i;
    if (hit >= 0 && this.want[hit]) {
      res = { ok: true, i: hit, from: N(from), to: N(to), leap: N(d), tiles: this.plan };
      this.lit[hit] = true; this.at = N(to);
      this.trail.push({ from: res.from, to: res.to, tiles: this.plan });
      this.plan = [];
      res.left = this.left();
      this.done = res.left === 0;
      return res;
    }
    this.mistakes++;
    res = { ok: false, miss: true, why: 'far', i: hit, from: N(from), to: N(to), leap: N(d) };
    if (v.near) res.near = true;
    if (hit >= 0) return res;
    for (i = 0; i < v.lamps.length; i++) {
      if (this.lit[i]) continue;
      lamp = T(v.lamps[i]); g = Math.abs(lamp - to);
      if (any < 0 || g < anyGap) { any = i; anyGap = g; }
      if ((lamp - from) * d > 0 && (best < 0 || g < gap)) { best = i; gap = g; }
    }
    if (best < 0) { res.i = any; res.off = N(anyGap); res.why = 'away'; }
    else { res.i = best; res.off = N(gap); res.why = Math.abs(d) < Math.abs(T(v.lamps[best]) - from) ? 'short' : 'past'; }
    return res;
  };
  H.LineModel = LineModel;

  /* The fewest of some tiles that add up to `want` hundredths, in `most` tiles or fewer, big jumps first. Null if no such sum is there. */
  function fewest(tiles, want, most) {
    var seen = {}, row = [{ s: 0, up: null, t: 0 }], next, n, i, j, s, node, out;
    if (!want) return null;
    seen[0] = true;
    for (n = 0; n < most && row.length; n++) {
      next = [];
      for (i = 0; i < row.length; i++) {
        for (j = 0; j < tiles.length; j++) {
          s = row[i].s + T(tiles[j]);
          if (seen[s]) continue;
          seen[s] = true;
          node = { s: s, up: row[i], t: tiles[j] };
          if (s !== want) { next.push(node); continue; }
          for (out = []; node.up; node = node.up) out.push(node.t);
          /* Of two jumps the same size, the one that goes the way of the leap comes first. */
          return out.sort(function (a, b) { return Math.abs(b) - Math.abs(a) || (want < 0 ? a - b : b - a); });
        }
      }
      row = next;
    }
    return null;
  }
  /* The fewest tiles that add up to a leap of d on this pier, big jumps first, or null where no leap the bench
     can hold makes it. */
  H.lineTiles = function (v, d) { return fewest(v.tiles, T(d), H.lineRoom(v)); };
  /* The plain way to make a leap of d: jumps that all go the way of the leap, big ones first, as counting on or
     counting back would take them. Where the leap will not hold that many tiles, the fewest tiles of any kind. */
  H.lineWay = function (v, d) {
    var want = T(d), most = H.lineRoom(v);
    return fewest(v.tiles.filter(function (t) { return t * want > 0; }), want, most) || fewest(v.tiles, want, most);
  };

  /* A way to finish a pier with the fewest tiles: the leaps to make, in order, each { to, tiles }. Null if there is none.
     from: the pier as it stands ({ at, lit }), where that is not how the variant began. */
  H.lineSolve = function (v, from) {
    var want = H.lineWanted(v), lit = from ? from.lit : [], todo = [], best = null, i;
    for (i = 0; i < v.lamps.length; i++) if (want[i] && !lit[i]) todo.push(v.lamps[i]);
    (function go(at, rest, path, count) {
      var k, tiles;
      if (!rest.length) { if (!best || count < best.count) best = { count: count, path: path }; return; }
      for (k = 0; k < rest.length; k++) {
        tiles = H.lineTiles(v, N(T(rest[k]) - T(at)));
        if (tiles) go(rest[k], rest.slice(0, k).concat(rest.slice(k + 1)), path.concat([{ to: rest[k], tiles: tiles }]), count + tiles.length);
      }
    })(from ? from.at : v.at, todo, [], 0);
    return best ? best.path : null;
  };

  /* How far along its pier a number lies: 0 at the first mark, 1 at the last. */
  H.lineX = function (v, n) { return (T(n) - T(v.ends[0])) / (T(v.ends[1]) - T(v.ends[0])); };
  /* Every mark of a pier, for drawing it. m: the pier as it stands (a LineModel, or { at, lit }). Without it, as it began.
     Each mark is { n, x, post, text, lamp, here }:
       n     its number
       x     how far along the pier it lies, from 0 at the first mark to 1 at the last
       post  true where a post stands
       text  what is written at it: its number, a question mark for a lantern whose number is hidden, or nothing.
             Posts say their numbers unless the pier is blank. A lantern's mark, the mark the hatchling stands on
             and the mark where it began always do.
       lamp  which lantern hangs here (its place in v.lamps), or -1
       here  true where the hatchling stands */
  H.lineMarks = function (v, m) {
    var lo = T(v.ends[0]), hi = T(v.ends[1]), step = T(v.step || 1), post = T(v.post), at = T(m ? m.at : v.at), lit = m ? m.lit : [];
    var out = [], t, i, lamp, text;
    for (t = lo; t <= hi; t += step) {
      lamp = -1;
      for (i = 0; i < v.lamps.length; i++) if (T(v.lamps[i]) === t) lamp = i;
      if (lamp >= 0) text = v.trip && !lit[lamp] ? '?' : num(N(t));
      else text = t === at || t === T(v.at) || (t % post === 0 && !v.blank) ? num(N(t)) : '';
      out.push({ n: N(t), x: H.lineX(v, N(t)), post: t % post === 0, text: text, lamp: lamp, here: t === at });
    }
    return out;
  };

  /* What dragon sight shows on a pier as it stands: { marks, hops, to, half, text }.
       marks  the marks that show their numbers in gold
       hops   the jumps that lead from the hatchling over those marks to the lantern, in order. None where half is set.
       to     the lantern they lead to (its place in v.lamps), or -1
       half   the mark halfway between the two lanterns, where the nearest of them is asked for. Otherwise null.
       text   what is said of it, after 'Dragon sight!' */
  H.lineSight = function (v, m) {
    var at = m ? m.at : v.at, lit = m ? m.lit : [], lo = null, up = null, hops = null, back = null, i, l, mid, to, way, marks, both, text;
    if (v.near) {
      for (i = 0; i < v.lamps.length; i++) {
        l = v.lamps[i];
        if (T(l) < T(at) && (lo === null || T(l) > T(lo))) lo = l;
        if (T(l) > T(at) && (up === null || T(l) < T(up))) up = l;
      }
      mid = lo === null || up === null ? 1 : T(lo) + T(up);
      if (mid % 2 === 0 && (mid / 2 - T(v.ends[0])) % T(v.step || 1) === 0) {
        mid = N(mid / 2);
        return { marks: [mid], hops: [], to: -1, half: mid, text: 'The mark halfway between ' + num(lo) + ' and ' + num(up) + ' shows its number: ' + num(mid) +
          '. Marks below ' + num(mid) + ' are nearer to ' + num(lo) + '. Marks above it are nearer to ' + num(up) + '.' };
      }
    }
    to = nextLamp(v, at, lit);
    if (to < 0) return { marks: [], hops: [], to: -1, half: null, text: '' };
    if (v.trip && T(at) === T(v.at)) {          // a journey is walked backwards: its last part is undone first
      back = [];
      for (i = v.trip.length - 1; i >= 0 && back; i--) { way = H.lineWay(v, -v.trip[i]); back = way ? back.concat(way) : null; }
      if (back && (back.length > H.lineRoom(v) || T(H.lineStones(at, back).pop()) !== T(v.lamps[to]))) back = null;
    }
    hops = back || H.lineWay(v, N(T(v.lamps[to]) - T(at)));
    if (!hops) return { marks: [], hops: [], to: to, half: null, text: '' };
    /* The stones between: on the pier, and never a lantern's own mark, which says what it has to say already. */
    marks = H.lineStones(at, hops).filter(function (n) {
      return T(n) >= T(v.ends[0]) && T(n) <= T(v.ends[1]) && !v.lamps.some(function (lamp) { return T(lamp) === T(n); });
    });
    both = hops.some(function (h) { return h > 0; }) && hops.some(function (h) { return h < 0; });
    if (!marks.length) text = 'The lantern is a single jump away. Which tile makes it?';
    else if (back) text = 'Golden numbers show the journey walked backwards, hop by hop' + (v.trip.length > 1 ? ', with its last part undone first' : '') + '. Count the hops of each size.';
    else if (both) text = 'Golden numbers show a way to the lantern in few hops: past it in big hops, then back to it in small ones. Count the hops of each size.';
    else text = 'Golden numbers show the marks on a way to the lantern, hop by hop. Count how many hops there are of each size.';
    return { marks: marks, hops: hops, to: to, half: null, text: text };
  };

  /* ---------- words ---------- */
  /* A pier as a number sentence, with a question mark where the answer goes: "36 + ? = 59", "37 is nearest to ?",
     "? + 25 = 61". m: the pier as it stands. Without it, as it began. Once a pier is done there is nothing left to ask. */
  H.lineRune = function (v, m) {
    var at = m ? m.at : v.at, done = !!(m && m.done), to, last;
    if (v.trip) {
      return (done ? num(v.lamps[0]) : '?') + v.trip.map(function (leg) { return (leg < 0 ? ' ' + MINUS + ' ' : ' + ') + num(Math.abs(leg)); }).join('') + ' = ' + num(v.at);
    }
    if (v.near) return num(v.at) + ' is nearest to ' + (done ? num(at) : '?');
    to = nextLamp(v, at, m ? m.lit : []);
    if (to >= 0) return num(at) + (T(v.lamps[to]) < T(at) ? ' ' + MINUS + ' ' : ' + ') + '? = ' + num(v.lamps[to]);
    last = m && m.trail && m.trail[m.trail.length - 1];
    return last ? H.lineEq(last.from, last.to) : '';
  };
  /* The line under the den's name: what the bench holds, and what can be done next. */
  H.lineTip = function (m) {
    var v = m.v, n = m.plan.length, room = m.room(), most = H.lineRoom(v);
    if (m.done) return m.want.filter(Boolean).length === 1 ? 'The lantern is alight.' : 'Every lantern is alight.';
    if (!n) return 'Choose jump tiles. The leap is their sum.' + (v.cap ? ' One leap holds ' + (most === 1 ? '1 tile' : most + ' tiles') + ' at most here.' : '');
    return (T(m.total()) ? 'The leap is ' + H.lineJump(m.total()) + ' so far.' : 'The tiles add up to nothing so far.') +
      (!v.cap && room ? '' : (room ? ' Room for ' + (room === 1 ? '1 more tile.' : room + ' more tiles.') : ' No more tiles fit.'));
  };
  /* What is said when a tile or a leap is refused. */
  H.lineRefused = function (res) {
    if (res.why === 'cap') return 'One leap holds ' + (res.cap === 1 ? '1 tile' : res.cap + ' tiles') + ' at most here. Take a tile back first.';
    if (res.why === 'empty') return 'Choose some jump tiles first.';
    if (res.why === 'still') return 'Those tiles add up to nothing, so the leap would go nowhere. Nothing changes.';
    if (res.why === 'off') return 'That leap would land in the water, past the end of the pier. Nothing changes.';
    if (res.why === 'lit') return 'That lantern is already alight. Nothing changes.';
    return '';
  };
  /* What is said after a miss: where the leap landed and which way the lantern lies, but never how far.
     Where the nearest lantern is asked for, which way it lies is the answer, so that is not said either. */
  H.lineMiss = function (res) {
    var lands = 'A leap of ' + H.lineJump(res.leap) + ' from ' + num(res.from) + ' lands on ' + num(res.to) + '. ';
    if (res.why === 'far') return 'From ' + num(res.from) + ' to ' + num(res.to) + ' is ' + num(Math.abs(res.leap)) + '. That lantern will not light, because the other one is nearer.';
    if (res.near) return lands + 'No lantern hangs on that mark. Leap all the way to the nearest one.';
    if (res.why === 'away') return lands + 'The lantern hangs the other way.';
    if (res.why === 'past') return lands + 'That is past the lantern.';
    return lands + 'The lantern hangs further ' + (res.leap < 0 ? 'back.' : 'on.');
  };
  /* What is said when a lantern lights and others are still dark. */
  H.lineLit = function (res) {
    return 'Alight! ' + H.lineEq(res.from, res.to) + '.' + (res.left ? (res.left === 1 ? ' One more lantern.' : ' ' + res.left + ' more lanterns.') : '');
  };
  /* The tiles of a leap counted by size, biggest first: "2 tens and 3 ones". */
  function counted(tiles) {
    var sizes = [], count = {}, parts;
    tiles.forEach(function (t) { var a = Math.abs(T(t)); if (!count[a]) { count[a] = 0; sizes.push(a); } count[a]++; });
    parts = sizes.sort(function (a, b) { return b - a; }).map(function (a) { return count[a] + ' ' + (H.lineUnit(N(a), count[a] !== 1) || 'of ' + num(N(a))); });
    return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts.join('');
  }
  /* What is said when the last lantern is lit: the leaps as number sentences, and what they show.
     With a trip, where the journey began. With near, how far each lantern was. With a cap, the leap past and the
     step back as one sum. On a blank pier, how far apart the two marks are. And for one plain leap whose jumps
     all went the same way, how many jumps of each size it took. */
  H.lineAfter = function (v, m) {
    var tr = m.trail, last = tr[tr.length - 1], other = -1, gap = 0, fwd = 0, back = 0, i, g, d, unit, up;
    if (!last) return '';
    if (v.trip) return H.lineRune(v, m) + '. The journey began at ' + num(v.lamps[0]) + '.';
    d = T(last.to) - T(last.from); up = d > 0;
    if (v.near) {
      for (i = 0; i < v.lamps.length; i++) {
        g = Math.abs(T(v.lamps[i]) - T(v.at));
        if (T(v.lamps[i]) !== T(last.to) && (other < 0 || g < gap)) { other = i; gap = g; }
      }
      if (other < 0) return H.lineEq(last.from, last.to) + '.';
      unit = H.lineUnit(N(T(v.lamps[other]) - T(last.to)));
      return num(v.at) + ' is ' + num(N(Math.abs(d))) + ' from ' + num(last.to) + ' and ' + num(N(gap)) + ' from ' + num(v.lamps[other]) + '. ' +
        (unit ? 'To the nearest ' + (unit === 'one' ? 'whole number' : unit) + ', ' + num(v.at) + ' is ' + num(last.to) + '.' : num(last.to) + ' is the nearest.');
    }
    last.tiles.forEach(function (t) { if (t > 0) fwd += T(t); else back -= T(t); });
    if (v.cap && fwd && back) {
      return num(last.from) + (up ? ' + ' + num(N(fwd)) + ' ' + MINUS + ' ' + num(N(back)) : ' ' + MINUS + ' ' + num(N(back)) + ' + ' + num(N(fwd))) + ' = ' + num(last.to) +
        '. So ' + H.lineEq(last.from, last.to) + '.';
    }
    if (v.blank && tr.length === 1) return num(last.from) + ' and ' + num(last.to) + ' are ' + num(N(Math.abs(d))) + ' apart: ' + H.lineEq(last.from, last.to) + '.';
    if (tr.length === 1 && !(fwd && back)) return H.lineEq(last.from, last.to) + ': ' + counted(last.tiles) + (up ? ' on.' : ' back.');
    return tr.map(function (l) { return H.lineEq(l.from, l.to); }).join('. Then ') + '.';
  };
})(typeof window !== 'undefined' ? window : globalThis);
