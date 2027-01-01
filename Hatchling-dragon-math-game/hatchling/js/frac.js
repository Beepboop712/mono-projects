/* Number rules for the three dragon powers that mend bridges: Split and Fuse, Forge and Frost.
   Pure logic: no drawing and no DOM, so it can be tested on its own. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { var t = a % b; a = b; b = t; }
    return a || 1;
  }

  var F = H.F = {
    gcd: gcd,
    lcm: function (a, b) { return a / gcd(a, b) * b; },
    eq: function (n1, d1, n2, d2) { return n1 * d2 === n2 * d1; },
    cmp: function (n1, d1, n2, d2) { var x = n1 * d2 - n2 * d1; return x < 0 ? -1 : (x > 0 ? 1 : 0); },
    reduce: function (n, d) { var g = gcd(n, d); return [n / g, d / g]; },
    isPrime: function (n) {
      if (n < 2) return false;
      for (var i = 2; i * i <= n; i++) if (n % i === 0) return false;
      return true;
    }
  };

  /* A length as a decimal, exactly: decText(3, 10) is "0.3", decText(5, 4) is "1.25", decText(1, 8) is "0.125" and
     decText(4, 2) is "2". There are no zeros at the end. It is null when n/d never ends as a decimal, as 1/3 does not,
     and when n and d are not a count of parts at all. The digits come from long division in whole numbers, so
     nothing is rounded. */
  H.decText = function (n, d) {
    if (!isFinite(n) || !isFinite(d) || n < 0 || d <= 0 || n % 1 || d % 1) return null;
    var g = gcd(n, d), r, s;
    n /= g; d /= g;
    for (r = d; r % 2 === 0;) r /= 2;
    while (r % 5 === 0) r /= 5;
    if (r !== 1) return null;                    // in lowest terms, only twos and fives below the line make a decimal that ends
    s = String(Math.floor(n / d));
    r = n % d;
    if (r) s += '.';
    while (r) { r *= 10; s += Math.floor(r / d); r %= d; }
    return s;
  };

  /* One model serves all three powers. A piece is n equal parts joined end to end.

     Split and Fuse ('frac'): each part is 1/d of a log, so {n: 3, d: 4} is a plank three quarters of a log long.
       Splitting a single part into k always works and gives k parts of 1/(d*k).
       A hole is [a, b]: a/b of a log.

     Forge ('whole'): each part is a row of d gems, so {n: 3, d: 4} is a chain of three rows of 4: twelve gems long.
       Cracking a single row into k gives k rows of d/k gems, and only works when k divides d evenly.
       A hole is [v, opts]: v gems long. opts may ask for rows of one size (seg), or for a chain of
       at least two rows (many). hide only changes how the hole is labelled.

     In all three: a piece fits a hole only when the two lengths are exactly equal.

     Equal lengths count as equal, however they were cut, so a wrong cut can always be mended:
       A plank exactly as long as one part counts as that part. 8/40 is 1/5: it joins fifths,
       and it can be split like a fifth. 5/5 is a whole log again, and can be split like one.
       A chain can be cracked again as one row of all its gems: 4 rows of 3 crack into 3 rows of 4.
     What still needs a cut is refused: a half will not join a quarter until the half is split.

     Frost ('dec'): each part is 1/d of a floe of ice, and lengths are read as decimals (H.decText): {n: 3, d: 10} is 0.3.
       Splitting works as it does for logs, and so does fitting a hole [a, b].
       Any pieces join, because decimals add by place value: a half, a quarter, tenths and hundredths all freeze
       into one piece. Its length is the exact sum, kept as n parts of 1/d where d is the smallest size all its
       pieces can be counted in (their least common multiple): 3/10 and 45/100 join into 75/100, which reads 0.75.
       A joined piece remembers the pieces it was joined from, in the order they lay (parts), and breaking it apart
       gives back exactly those pieces: a wrong join is undone in one move. A piece that was joined from joined
       pieces gives those back, still joined. segs() lists the runs of equal parts of any piece, for drawing it.
       A wrong cut is undone as it is for logs: join the parts again, and the piece can be cut like the one
       part it is as long as. Ten tenths are 1 again, five tenths are 0.5 and can be cut like a half. */
  function PuzzleModel(pieces, gaps, cuts, mode) {
    this.mode = mode === 'whole' ? 'whole' : (mode === 'dec' ? 'dec' : 'frac');
    this.start = pieces.map(function (p) { return [p[0], p[1]]; });
    this.gaps = gaps.map(function (g) { return [g[0], g[1]]; });
    this.cuts = cuts.slice();
    this.nextId = 1;
    this.mistakes = 0;   // pieces placed that did not fit
    this.moves = 0;
    this.reset();
  }

  PuzzleModel.prototype.reset = function () {
    var self = this;
    this.pieces = this.start.map(function (p) { return { id: self.nextId++, n: p[0], d: p[1] }; });
    this.filled = this.gaps.map(function () { return null; });
  };

  PuzzleModel.prototype.get = function (id) {
    for (var i = 0; i < this.pieces.length; i++) if (this.pieces[i].id === id) return this.pieces[i];
    return null;
  };

  PuzzleModel.prototype.indexOf = function (id) {
    for (var i = 0; i < this.pieces.length; i++) if (this.pieces[i].id === id) return i;
    return -1;
  };

  /* Length of a piece or a hole, in logs for fractions and in gems for whole numbers. */
  PuzzleModel.prototype.len = function (p) { return this.mode === 'whole' ? p.n * p.d : p.n / p.d; };
  PuzzleModel.prototype.gapLen = function (g) { return this.mode === 'whole' ? g[0] : g[0] / g[1]; };

  /* The single part a piece stands for when it is cut: 0 if it stands for none.
     Fractions: the denominator of the one part it is exactly as long as (a fused 8/40 gives 5; a fused 3/4 gives 0).
     Whole numbers: all its gems, taken as one row. */
  PuzzleModel.prototype.unitOf = function (p) {
    if (this.mode === 'whole') return p.n * p.d;
    return p.d % p.n === 0 ? p.d / p.n : 0;
  };

  /* Why a split would be refused: '' when it is fine. */
  PuzzleModel.prototype.splitWhy = function (id, k) {
    var p = this.get(id);
    if (!p) return 'missing';
    var u = this.unitOf(p);
    if (!u) return 'joined';
    if (this.cuts.indexOf(k) < 0) return 'cut';
    if (this.mode === 'whole') return u % k === 0 ? '' : 'uneven';
    return u * k <= 144 ? '' : 'tiny';
  };
  PuzzleModel.prototype.canSplit = function (id, k) { return this.splitWhy(id, k) === ''; };

  PuzzleModel.prototype.split = function (id, k) {
    if (!this.canSplit(id, k)) return null;
    var i = this.indexOf(id), p = this.pieces[i], u = this.unitOf(p), parts = [], d = this.mode === 'whole' ? u / k : u * k;
    for (var j = 0; j < k; j++) parts.push({ id: this.nextId++, n: 1, d: d });
    Array.prototype.splice.apply(this.pieces, [i, 1].concat(parts));
    this.moves++;
    return parts;
  };

  /* Can these pieces be joined? Pieces cut the same size always can.
     Split and Fuse also joins pieces cut differently, as long as nothing has to be cut to make them match:
     the pieces of each size must come to a whole number of one shared, bigger part. Eight fortieths are
     one fifth, so they join fifths. A half and a quarter do not join, because the half would have to be cut.
     Frost joins any pieces at all: nothing has to match, and d is the least common multiple of their sizes.
     On success: the plank made is n parts of size d, and mixed says whether different cuts were combined. */
  PuzzleModel.prototype.canFuse = function (ids) {
    if (this.mode === 'dec') ids = ids.filter(function (id, k) { return ids.indexOf(id) === k; });      // ice named twice is still one piece
    if (ids.length < 2) return { ok: false, why: 'few' };
    var count = {}, sizes = [], g = 0, n = 0, i, p, D;
    for (i = 0; i < ids.length; i++) {
      p = this.get(ids[i]);
      if (!p) return { ok: false, why: 'missing' };
      if (!count[p.d]) { count[p.d] = 0; sizes.push(p.d); g = g ? gcd(g, p.d) : p.d; }
      count[p.d] += p.n;
    }
    if (this.mode === 'dec') {
      for (i = 0, D = 1; i < sizes.length; i++) D = F.lcm(D, sizes[i]);
      for (i = 0; i < sizes.length; i++) n += count[sizes[i]] * (D / sizes[i]);
      return { ok: true, n: n, d: D, mixed: sizes.length > 1 };
    }
    if (sizes.length === 1) return { ok: true, n: count[sizes[0]], d: sizes[0], mixed: false };
    if (this.mode === 'whole') return { ok: false, why: 'size' };       // rows of different lengths stay different
    for (D = g; D >= 1; D--) {
      if (g % D) continue;
      for (i = 0, n = 0; i < sizes.length; i++) {
        if ((count[sizes[i]] * D) % sizes[i]) break;
        n += count[sizes[i]] * D / sizes[i];
      }
      if (i === sizes.length) return { ok: true, n: n, d: D, mixed: true };
    }
    return { ok: false, why: 'size' };
  };

  PuzzleModel.prototype.fuse = function (ids) {
    var chk = this.canFuse(ids);
    if (!chk.ok) return null;
    var self = this, first = Infinity, n = chk.n, d = chk.d;
    ids.forEach(function (id) { first = Math.min(first, self.indexOf(id)); });
    var np = { id: this.nextId++, n: n, d: d };
    /* Ice remembers the pieces it was joined from, in the order they lay on the work stone. */
    if (this.mode === 'dec') np.parts = this.pieces.filter(function (p) { return ids.indexOf(p.id) >= 0; }).map(function (p) { return copyOf(p, 0); });
    this.pieces = this.pieces.filter(function (p) { return ids.indexOf(p.id) < 0; });
    this.pieces.splice(Math.min(first, this.pieces.length), 0, np);
    this.moves++;
    return np;
  };

  /* A piece of ice again: as long as p, and joined from what p was joined from. With no id it is a memory of p, kept inside a joined piece. */
  function copyOf(p, id) {
    var q = id ? { id: id, n: p.n, d: p.d } : { n: p.n, d: p.d };
    if (p.parts) q.parts = p.parts;
    return q;
  }

  /* The runs of equal parts a piece is made of, from its left end to its right. Each run is [n, d], read as a
     piece's own n and d are: n parts, each 1/d of a floe. A plank or a chain is one run. A joined piece of ice has
     a run for every piece that went into it, however many joins ago: 0.3 joined to 0.45 is [[3, 10], [45, 100]],
     three tenths and then 45 hundredths. */
  PuzzleModel.prototype.segs = function (p) {
    var out = [];
    (function walk(q) { if (q.parts) q.parts.forEach(walk); else out.push([q.n, q.d]); })(p);
    return out;
  };

  PuzzleModel.prototype.canBreak = function (id) {
    var p = this.get(id);
    return !!p && p.n > 1;
  };

  /* A plank or a chain breaks into its equal parts. A joined piece of ice breaks into the pieces it was joined from. */
  PuzzleModel.prototype.breakApart = function (id) {
    if (!this.canBreak(id)) return null;
    var i = this.indexOf(id), p = this.pieces[i], parts = [], j;
    if (p.parts) for (j = 0; j < p.parts.length; j++) parts.push(copyOf(p.parts[j], this.nextId++));
    else for (j = 0; j < p.n; j++) parts.push({ id: this.nextId++, n: 1, d: p.d });
    Array.prototype.splice.apply(this.pieces, [i, 1].concat(parts));
    this.moves++;
    return parts;
  };

  /* Does this piece seat in this hole? 'fit', or else 'short', 'long', or 'form' (right length, wrong make-up). */
  PuzzleModel.prototype.judge = function (p, g) {
    if (this.mode !== 'whole') {
      var c = F.cmp(p.n, p.d, g[0], g[1]);
      return c === 0 ? 'fit' : (c < 0 ? 'short' : 'long');
    }
    var v = p.n * p.d, o = g[1] || {};
    if (v !== g[0]) return v < g[0] ? 'short' : 'long';
    if (o.seg && p.d !== o.seg) return 'form';
    if (o.many && p.n < 2) return 'form';
    return 'fit';
  };

  /* Try to seat a piece. With no hole named, it goes to any open hole it fits.
     If it fits none, the report is made against the open hole closest to it in length.
     A piece of ice that fits also reports its runs of equal parts (segs), so that it can be seated as it was joined. */
  PuzzleModel.prototype.place = function (id, gapIndex) {
    var p = this.get(id);
    if (!p) return null;
    var open = [], i, g, verdict, res;
    for (i = 0; i < this.gaps.length; i++) if (!this.filled[i]) open.push(i);
    if (!open.length) return null;
    var cand = (gapIndex != null && open.indexOf(gapIndex) >= 0) ? [gapIndex] : open;
    for (i = 0; i < cand.length; i++) {
      if (this.judge(p, this.gaps[cand[i]]) === 'fit') {
        this.filled[cand[i]] = [p.n, p.d];
        this.pieces.splice(this.indexOf(id), 1);
        this.moves++;
        res = { ok: true, gap: cand[i], n: p.n, d: p.d, done: this.filled.every(Boolean) };
        if (this.mode === 'dec') res.segs = this.segs(p);
        return res;
      }
    }
    var best = cand[0], bestDiff = Infinity;
    for (i = 0; i < cand.length; i++) {
      var diff = Math.abs(this.len(p) - this.gapLen(this.gaps[cand[i]]));
      /* Among holes of the right length, prefer the one whose make-up is the complaint. */
      if (diff < bestDiff - 1e-9) { bestDiff = diff; best = cand[i]; }
    }
    g = this.gaps[best];
    verdict = this.judge(p, g);
    this.mistakes++;
    return { ok: false, gap: best, n: p.n, d: p.d, kind: verdict };
  };

  /* The fillings a bridge should hold: those the saved game lists, and one more for any hole of a finished part that it
     does not list, made the plainest way the hole allows. A hole of a finished part is never left open.
     gaps are the bridge's holes ({a, b, opt, beat}), fills are [hole, n, d] as the saved game keeps them. */
  H.wholeFills = function (gaps, beatsDone, fills, forge) {
    var have = {}, out = [];
    (fills || []).forEach(function (f) { if (gaps[f[0]] && !have[f[0]]) { have[f[0]] = true; out.push(f); } });
    gaps.forEach(function (g, i) {
      if (have[i] || g.beat >= beatsDone) return;
      var o = g.opt || {}, k = 2;
      if (!forge) out.push([i, g.a, g.b]);                                  // a plank of a parts, each 1/b of a log
      else if (o.seg) out.push([i, g.a / o.seg, o.seg]);                    // rows of the size the hole asks for
      else if (o.many && g.a >= 2) { while (g.a % k) k++; out.push([i, k, g.a / k]); }      // the fewest equal rows that make a chain
      else out.push([i, 1, g.a]);                                           // one row of all its gems
    });
    return out;
  };

  H.PuzzleModel = PuzzleModel;
})(typeof window !== 'undefined' ? window : globalThis);
