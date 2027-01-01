/* The rules of a plot to sow, for the Sow power. Nothing here needs a browser.

   A field is a walled patch of square beds, so many across and so many up. A post stands at one corner of
   whatever is to be sown, and from that post the child sets out a rectangle by adding up its two sides from
   number tiles: how far across, and how far up. Until it is sown the rectangle is only an outline, and
   changing it costs nothing. Sowing it is what counts. If the outline is what the problem asks for, the
   hatchling's breath turns it green. If it is not, that is a miss, and the answer says why in a way a child
   can act on: too wide, too tall, the right beds but the wrong fence.

   A problem asks in one of two ways.
   A plot is marked in the field, and the outline must cover it exactly. A plot with a bend in it cannot be
   covered by one rectangle: it is sown in two or three, one after another, and after each the post moves to
   the lowest corner of what is left (the one furthest left, where two are as low). The child chooses the cut:
   any way of cutting the plot into three rectangles or fewer is right.
   Or nothing is marked, and the plot is asked for by its measure: how many beds it holds (its area), how long
   the fence round it is (its perimeter), or both.

   Every length is counted in beds: the fence along one bed is 1 long, and half a bed is 0.5. All lengths are
   whole numbers or halves, which add and multiply without rounding, so sums are compared exactly.
   A place in the field is [x, y]: beds across and beds up from the field's bottom left corner.

   A variant is {
     field   [across, up]: how big the walled field is. Never more than 12 by 12.
     tiles   the numbers on offer for adding up a side. Both sides are added up from the same numbers.
     grid    true where the bed lines are drawn (math level 1), so that beds can be counted. Elsewhere only
             dragon sight draws them.
     Where a plot is marked:
     plot    the rectangles that make it up, each [x, y, across, up], the lowest first: one for a plain plot,
             two or three for a plot with a bend. They say what the plot is, not how it must be cut.
     show    which sides of the plot carry their length, as places in the list that H.plotSides gives. The
             other sides are left to be counted, or worked out.
     hide    true where the plot is not drawn at all, because the den's words say what it is
     tri     true where the plot has three corners: the half of its rectangle that keeps the post, cut off by
             a straight line from the end of one side to the end of the other
     take    [x, y, across, up]: a pond that lies inside the plot. Such a plot is sown whole first, pond and
             all, and then the pond is taken away again with a rectangle of its own, set out from the pond's corner.
     Where nothing is marked (the post stands in the field's bottom left corner):
     area    how many beds the plot must hold
     fence   how long the fence round it must be
     most    true where the plot must hold the most beds of any that the fence goes round, the tiles can make
             and the wall leaves room for
     rule    how the two sides must stand to each other: 'square', { longer: 2 } (one side is 2 beds longer
             than the other) or { times: 3 } (one side is 3 times the other). Either side may be the long one.
     set     { w: 6 } or { h: 4 }: one side is laid out already, and is not the child's to change
     tri     true where the plot has three corners, and so holds half the beds of its rectangle. Never with a fence.
     hush    'area' or 'fence': that number is not written up in the field or said after a miss, because
             working it out is the problem
     ask, hint1, dream  (optional) words and a worked example of this variant's own, in place of the beat's and the den's
     Anything else in a variant (ref, old) is there for the den's words. The rules never read it.
   }

   What is free: adding a number to a side, taking the last number back off a side, clearing both sides, and
   starting the whole problem again. None of them is counted, and none of them can lose the child anything.
   What is refused, with nothing changed and nothing counted: a number that is not on offer, a change to a side
   that is laid out, a side longer than 12 beds, sowing before both sides are set, and anything at all once
   the problem is done.
   What is a miss: sowing an outline that is not what is asked for. A miss is counted, sows nothing, and leaves
   the outline as it was set, so that it can be mended a number at a time. The reasons are listed at sow().
   A rectangle that has been sown stays sown: only rectangles that can still be followed to the end are accepted,
   so nothing sown ever has to be taken back.

   Dragon sight (the second hint) draws the bed lines over the whole field, and numbers the beds along both
   sides of the outline as it changes, and along the sides of a marked plot: 1, 2, 3 and so on, bed by bed.
   That is all it does. It does not say how many beds the outline holds, or how long its fence is: with the
   lines drawn, both can be counted, and the counting is left to the child. For a plot with three corners it
   also draws the whole rectangle round it, so that the half can be seen for what it is. H.plotSight has
   the words.

   For whoever builds the field and its bench:
   - Draw the wall round v.field, and the post at m.at. The post moves when a piece of a bent plot is sown,
     and to the pond's corner when a plot with a pond has been sown whole.
   - Draw the bed lines where v.grid is true, or once dragon sight has been asked for. With a half bed on
     offer among the tiles, a line every half bed is worth drawing more faintly.
   - Draw a marked plot from H.plotSides(v): its sides in order round the plot, each { a, b, len, way, text }:
     from place a to place b, and the number to write on it, or '' where the number is left out. With v.hide
     nothing is drawn. Draw v.take as a pond inside the plot, with its own two lengths written on it.
   - Draw a side that is laid out (v.set) from the post as a rope with its length on it. m.fixed says which.
   - Draw the outline from m.at: m.w across and m.h up. While one of them is 0, draw the other as a line.
     With v.tri, draw the outline cut from corner to corner, keeping the half by the post. An outline may
     run over the wall, over beds that are sown, or outside a marked plot: draw it all the same, and do not
     colour it by whether it is right. It is the sowing that finds out. A side can be 12 beds long even in
     a field of 6, so leave room beyond the wall, or stop drawing the outline a bed or two past it.
   - Draw m.sown in green: each is { x, y, w, h, take }. One with take is the pond, bare again. With v.tri,
     green only the half by the post. m.beds() is how many beds are green so far.
   - Write H.plotSign(v) on a sign in the field: the beds and the fence asked for. It leaves out a number
     that is hushed.
   - The bench has a row of tiles for across and a row for up, both from v.tiles (H.plotNum writes ½), and
     beside each row a button that takes its last number back: m.add('w', 5), m.undo('w'), m.add('h', 2),
     m.undo('h'). H.plotSum(m.sum.w) writes how a side was added up. Grey out the row of a side that is
     laid out (it has no sum: write its length, m.w or m.h), and any tile for which m.can(side, tile) is
     not ok.
   - One button sows: m.sow(). It reads Sow, or Take away while m.taking is true. Give it no key of its
     own, for a stray press would cost a miss. Enable it when m.ready().
   - Start again is m.reset(): it takes back everything sown in this problem, and keeps the misses.
   - After m.sow(): if res.ok and res.done, say H.plotAfter(m). If res.ok and more is to come, say
     H.plotPiece(res). If res.miss, say H.plotMiss(res), and leave the outline exactly as it was set.
     Otherwise it was refused: say H.plotRefused(res). The same goes for a refused m.add().
   - H.plotTip(m) is a line for under the den's name.
   - The third hint is a worked example: a variant's own (v.dream) if it has one, or else the den's for that
     beat. Its pictures are small fields, set out at F() in downs.js. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};

  /* The longest a side can be, in beds, and the most rectangles a plot with a bend may be sown in. */
  var PLOT = H.PLOT = { MAX: 12, RECTS: 3 };
  var G = PLOT.MAX * 2;                    // the same length in half beds: ground is kept as rows of half beds

  /* ---------- numbers and tiles ---------- */
  /* A length or a count as it is written: 12, 2½, ½. */
  H.plotNum = function (n) {
    var whole = Math.floor(n), part = n - whole, sign = part === 0.5 ? '½' : (part === 0.25 ? '¼' : (part === 0.75 ? '¾' : ''));
    if (!part) return String(whole);
    return sign ? (whole ? String(whole) : '') + sign : String(Math.round(n * 1000) / 1000);
  };
  /* So many beds, in words: "1 bed", "12 beds", "2½ beds", "half a bed". */
  H.plotBeds = function (n) { return n === 1 ? '1 bed' : (n === 0.5 ? 'half a bed' : H.plotNum(n) + ' beds'); };
  function rows(n) { return n === 1 ? '1 row' : H.plotNum(n) + ' rows'; }
  function list(parts) { return parts.length < 2 ? parts.join('') : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1]; }
  function half(n) { return Math.round(n * 2); }

  /* The fewest tiles that add up to a length, biggest first, or null if no sum of them does. */
  H.plotTiles = function (tiles, len) {
    var n = half(len), best = [[]], t, i, k;
    if (!(len > 0) || n !== len * 2) return null;
    for (t = 1; t <= n; t++) {
      best[t] = null;
      for (i = 0; i < tiles.length; i++) {
        k = t - half(tiles[i]);
        if (tiles[i] > 0 && k >= 0 && best[k] && (!best[t] || best[k].length + 1 < best[t].length)) best[t] = best[k].concat(tiles[i]);
      }
    }
    return best[n] ? best[n].slice().sort(function (a, b) { return b - a; }) : null;
  };
  /* Every length the tiles can add up to, no longer than a side may be. */
  H.plotReach = function (tiles) {
    var out = [], n;
    for (n = 1; n <= G; n++) if (H.plotTiles(tiles, n / 2)) out.push(n / 2);
    return out;
  };
  /* How a side was added up, for the bench: "5 + 2 = 7", "5", or nothing yet. */
  H.plotSum = function (added) {
    var sum = added.reduce(function (s, t) { return s + t; }, 0);
    return added.length > 1 ? added.map(H.plotNum).join(' + ') + ' = ' + H.plotNum(sum) : (added.length ? H.plotNum(sum) : '');
  };

  /* ---------- ground, as rows of half beds ---------- */
  function bits(x, w) { return ((1 << w) - 1) << x; }           // w half beds in a row, from x: never more than 24 in all
  function ground(rects) {
    var R = [], i, j, r, x, m;
    for (j = 0; j < G; j++) R.push(0);
    for (i = 0; i < rects.length; i++) {
      r = rects[i]; x = half(r[0]); m = bits(x, Math.min(half(r[2]), G - x));
      for (j = half(r[1]); j < half(r[1]) + half(r[3]) && j < G; j++) R[j] |= m;
    }
    return R;
  }
  /* Is every half bed of a rectangle part of this ground? Is any? */
  function holds(R, x, y, w, h) {
    var m, j;
    if (x < 0 || y < 0 || x + w > G || y + h > G) return false;
    m = bits(x, w);
    for (j = y; j < y + h; j++) if ((R[j] & m) !== m) return false;
    return true;
  }
  function meets(R, x, y, w, h) {
    var m, j;
    w = Math.min(w, G - x); h = Math.min(h, G - y);
    if (w <= 0 || h <= 0) return false;
    m = bits(x, w);
    for (j = y; j < y + h; j++) if (R[j] & m) return true;
    return false;
  }
  /* The ground that is left when a rectangle is taken out of it. */
  function less(R, x, y, w, h) {
    var out = R.slice(), m = bits(x, w), j;
    for (j = y; j < y + h; j++) out[j] &= ~m;
    return out;
  }
  function bare(R) { for (var j = 0; j < G; j++) if (R[j]) return false; return true; }
  /* The lowest half bed of some ground, and of those as low, the one furthest left. */
  function corner(R) {
    var j, x;
    for (j = 0; j < G; j++) if (R[j]) { for (x = 0; !(R[j] >> x & 1); x++) { /* look further right */ } return [x, j]; }
    return null;
  }
  /* Is this ground one rectangle? */
  function oneBlock(R) {
    var j = 0, m, run;
    while (j < G && !R[j]) j++;
    if (j === G) return false;
    m = R[j]; run = m / (m & -m);
    if (run & (run + 1)) return false;                          // its lowest row has a gap in it
    while (j < G && R[j] === m) j++;
    while (j < G && !R[j]) j++;
    return j === G;
  }
  /* How far across and up a single rectangle of ground goes, in beds. */
  function sizeOf(R) {
    var c = corner(R), w = 0, h = 0;
    while (R[c[1]] >> (c[0] + w) & 1) w++;
    while (c[1] + h < G && R[c[1] + h] === R[c[1]]) h++;
    return [w / 2, h / 2];
  }
  /* The fewest rectangles this ground can be cut into, or cap + 1 if it would take more than cap.
     Whatever the cut, the lowest and leftmost half bed is the corner of one of its rectangles, so every such rectangle is tried. */
  function fewest(R, cap) {
    var c, x, y, w, h, m, best, n;
    if (bare(R)) return 0;
    if (cap < 1) return cap + 1;
    if (oneBlock(R)) return 1;
    if (cap < 2) return cap + 1;
    c = corner(R); x = c[0]; y = c[1]; best = cap + 1;
    for (w = 1; x + w <= G && (R[y] >> (x + w - 1) & 1); w++) {
      m = bits(x, w);
      for (h = 1; y + h <= G && (R[y + h - 1] & m) === m; h++) {
        n = 1 + fewest(less(R, x, y, w, h), best - 2);
        if (n < best) { best = n; if (best === 2) return 2; }
      }
    }
    return best;
  }
  /* The fewest rectangles a marked plot can be cut into, or one more than is allowed if it cannot be done. */
  H.plotFewest = function (rects) { return fewest(ground(rects), PLOT.RECTS); };
  /* How many beds some rectangles hold between them. */
  H.plotArea = function (rects) { return rects.reduce(function (s, r) { return s + r[2] * r[3]; }, 0); };

  /* The sides of a plot made of rectangles, in order round it: from its lowest left corner to the right, and so
     on round with the plot always on the left. Each is { a, b, len, way }: from place a to place b, so many beds,
     going 'right', 'up', 'left' or 'down'. */
  H.plotOutline = function (rects) {
    var R = ground(rects), c = corner(R), sides = [], px, py, ax, ay, dx = 1, dy = 0, t, guard = 0, ahead, beside, turn;
    function at(x, y) { return x >= 0 && y >= 0 && x < G && y < G && (R[y] >> x & 1) === 1; }
    if (!c) return sides;
    px = ax = c[0]; py = ay = c[1];
    do {
      px += dx; py += dy;
      /* ahead: the half bed on the left of the way ahead. beside: the one on its right. */
      if (dx === 1) { ahead = at(px, py); beside = at(px, py - 1); }
      else if (dy === 1) { ahead = at(px - 1, py); beside = at(px, py); }
      else if (dx === -1) { ahead = at(px - 1, py - 1); beside = at(px - 1, py); }
      else { ahead = at(px, py - 1); beside = at(px - 1, py - 1); }
      turn = beside ? -1 : (ahead ? 0 : 1);                     // -1 turns right round an inside corner, 1 turns left
      if (turn) {
        sides.push({ a: [ax / 2, ay / 2], b: [px / 2, py / 2], len: (Math.abs(px - ax) + Math.abs(py - ay)) / 2, way: dx === 1 ? 'right' : (dy === 1 ? 'up' : (dx === -1 ? 'left' : 'down')) });
        ax = px; ay = py; t = dx;
        if (turn < 0) { dx = dy; dy = -t; } else { dx = -dy; dy = t; }
      }
    } while ((px !== c[0] || py !== c[1]) && ++guard < 8 * G * G);
    return sides;
  };
  /* The sides of a variant's marked plot, each with the number to write on it: text is '' where the number is
     left out. A plot with three corners has three sides: along the bottom, the slanting one (way 'slant', never
     numbered), and down the side to the post. Nothing is given for a plot that is not drawn. */
  H.plotSides = function (v) {
    var show = v.show || [], sides, r;
    if (!v.plot || v.hide) return [];
    if (v.tri) {
      r = v.plot[0];
      sides = [{ a: [r[0], r[1]], b: [r[0] + r[2], r[1]], len: r[2], way: 'right' },
        { a: [r[0] + r[2], r[1]], b: [r[0], r[1] + r[3]], len: 0, way: 'slant' },
        { a: [r[0], r[1] + r[3]], b: [r[0], r[1]], len: r[3], way: 'down' }];
    } else sides = H.plotOutline(v.plot);
    sides.forEach(function (s, i) { s.text = s.len && show.indexOf(i) >= 0 ? H.plotNum(s.len) : ''; });
    return sides;
  };

  /* ---------- what is asked ---------- */
  /* Do two sides keep a rule? */
  function keeps(rule, w, h) {
    if (rule === 'square') return w === h;
    if (rule && rule.longer != null) return Math.abs(w - h) === rule.longer;
    if (rule && rule.times != null) return Math.max(w, h) === rule.times * Math.min(w, h);
    return true;
  }
  H.plotKeeps = keeps;
  /* The most beds a plot can hold while it keeps everything else a variant asks: the fence, the rule, a side that
     is laid out, sides the tiles can make, and the wall. */
  H.plotBest = function (v) {
    var reach = H.plotReach(v.tiles), set = v.set || {}, ws = set.w != null ? [set.w] : reach, hs = set.h != null ? [set.h] : reach, best = 0, i, j, w, h;
    for (i = 0; i < ws.length; i++) for (j = 0; j < hs.length; j++) {
      w = ws[i]; h = hs[j];
      if (w > v.field[0] || h > v.field[1]) continue;
      if (v.fence != null && 2 * (w + h) !== v.fence) continue;
      if (!keeps(v.rule, w, h)) continue;
      best = Math.max(best, v.tri ? w * h / 2 : w * h);
    }
    return best;
  };
  /* What the sign in the field says: the beds and the fence asked for, but not a number the child is to work out. */
  H.plotSign = function (v) {
    var out = [];
    if (v.area != null && v.hush !== 'area') out.push(H.plotBeds(v.area));
    if (v.fence != null && v.hush !== 'fence') out.push('fence ' + H.plotNum(v.fence));
    if (v.most) out.push('the most beds');
    return out.join(', ');
  };

  /* ---------- one problem ---------- */
  function miss(why, more) {
    var res = { ok: false, why: why }, k;
    if (more) for (k in more) res[k] = more[k];
    return res;
  }
  /* An outline against the rectangle it should match. what: the 'plot', the 'whole' of a plot with a pond, or the 'pond'. */
  function fit(w, h, tw, th, what) {
    var across = w > tw ? 'wide' : (w < tw ? 'narrow' : ''), up = h > th ? 'tall' : (h < th ? 'short' : '');
    return across || up ? miss(across || up, { also: across && up ? up : '', what: what }) : { ok: true };
  }
  /* Both sides back to nothing, but for one that is laid out. */
  function lay(m) {
    var set = m.v.set || {};
    m.sum = { w: [], h: [] };
    m.w = set.w || 0; m.h = set.h || 0;
  }
  /* What would come of sowing the rectangle w across and h up from the place (x, y)? Nothing is changed. */
  function judge(m, x, y, w, h) {
    var v = m.v, over = (x + w > v.field[0] ? 1 : 0) + (y + h > v.field[1] ? 2 : 0), X, Y, Wd, Ht, rest, spare, was, beds, fence, bedsOk, fenceOk;
    if (over) return miss('wall', { over: ['', 'across', 'up', 'both'][over] });
    if (!v.plot) {
      beds = v.tri ? w * h / 2 : w * h; fence = 2 * (w + h);
      bedsOk = v.area != null && beds === v.area; fenceOk = v.fence != null && fence === v.fence;
      if (v.area != null && !bedsOk) return miss('beds', { dir: beds > v.area ? 'many' : 'few', beds: beds, need: v.area, fenceOk: fenceOk, set: m.fixed, hush: v.hush === 'area' });
      if (v.fence != null && !fenceOk) return miss('fence', { dir: fence > v.fence ? 'long' : 'short', fence: fence, need: v.fence, bedsOk: bedsOk, set: m.fixed, hush: v.hush === 'fence' });
      if (!keeps(v.rule, w, h)) return miss('rule', { rule: v.rule, bedsOk: bedsOk, fenceOk: fenceOk });
      if (v.most && beds < H.plotBest(v)) return miss('more', { beds: beds });
      return { ok: true };
    }
    if (v.take) return m.taking ? fit(w, h, v.take[2], v.take[3], 'pond') : fit(w, h, v.plot[0][2], v.plot[0][3], 'whole');
    if (v.plot.length === 1) return fit(w, h, v.plot[0][2], v.plot[0][3], 'plot');
    /* A plot with a bend: this rectangle must lie on ground still to be sown, and leave no more than can be finished. */
    X = half(x); Y = half(y); Wd = half(w); Ht = half(h);
    if (meets(ground(m.sown.map(function (r) { return [r.x, r.y, r.w, r.h]; })), X, Y, Wd, Ht)) return miss('sown');
    if (!holds(m.rest, X, Y, Wd, Ht)) return miss(!holds(m.rest, X, Y, Wd, 1) ? 'wide' : (!holds(m.rest, X, Y, 1, Ht) ? 'tall' : 'out'), { also: '', what: 'plot' });
    rest = less(m.rest, X, Y, Wd, Ht);
    if (bare(rest)) return { ok: true };
    spare = PLOT.RECTS - m.sown.length - 1;
    if (spare < 1 && oneBlock(m.rest)) { was = sizeOf(m.rest); return fit(w, h, was[0], was[1], 'plot'); }      // the last rectangle there can be: it must cover all that is left
    return fewest(rest, spare) > spare ? miss('small', { most: PLOT.RECTS }) : { ok: true };
  }

  function PlotModel(v) { this.v = v; this.mistakes = 0; this.done = false; this.reset(); }
  /* Start the problem again: nothing is sown, and no side is set but one that is laid out. The misses are kept. */
  PlotModel.prototype.reset = function () {
    var v = this.v, c;
    if (this.done) return false;
    this.sown = [];                // the rectangles sown so far: { x, y, w, h, take }
    this.taking = false;           // true while the next rectangle is the pond, to be taken away
    this.rest = v.plot ? ground(v.plot) : null;      // the ground of a marked plot that is still to be sown
    c = this.rest ? corner(this.rest) : null;
    this.at = c ? [c[0] / 2, c[1] / 2] : [0, 0];     // where the post stands
    this.fixed = v.set ? (v.set.w != null ? 'w' : 'h') : '';       // the side that is laid out, if one is
    lay(this);                     // w, h: the sides of the outline. sum.w, sum.h: the numbers each was added up from
    return true;
  };
  /* Can this number be added to this side ('w' for across, 'h' for up)? If not, why: 'done', 'none' (no such
     number or side), 'fixed' (the side is laid out), 'long' (the side would be longer than any field). */
  PlotModel.prototype.can = function (side, tile) {
    var len;
    if (this.done) return { ok: false, why: 'done' };
    if ((side !== 'w' && side !== 'h') || this.v.tiles.indexOf(tile) < 0) return { ok: false, why: 'none' };
    if (this.fixed === side) return { ok: false, why: 'fixed', side: side };
    len = this[side] + tile;
    if (len > PLOT.MAX) return { ok: false, why: 'long', side: side, max: PLOT.MAX };
    return { ok: true, side: side, len: len };
  };
  PlotModel.prototype.add = function (side, tile) {
    var res = this.can(side, tile);
    if (!res.ok) return res;
    this.sum[side].push(tile); this[side] = res.len;
    return res;
  };
  /* Take the last number back off a side. */
  PlotModel.prototype.undo = function (side) {
    var added = this.sum[side];
    if (this.done || !added || !added.length) return false;
    added.pop();
    this[side] = added.reduce(function (s, t) { return s + t; }, 0);
    return true;
  };
  /* Take every number back off both sides. */
  PlotModel.prototype.clear = function () {
    if (this.done || !(this.sum.w.length || this.sum.h.length)) return false;
    lay(this);
    return true;
  };
  /* Are both sides set, so that the outline can be sown? */
  PlotModel.prototype.ready = function () { return !this.done && this.w > 0 && this.h > 0; };
  /* How many beds are green so far. */
  PlotModel.prototype.beds = function () {
    var tri = this.v.tri;
    return this.sown.reduce(function (s, r) { return s + (r.take ? -1 : 1) * r.w * r.h / (tri ? 2 : 1); }, 0);
  };
  /* Sow the outline as it stands.
     { ok: true, done, rect } sows it. done says whether the problem is finished. If it is not, the sides are empty
     again and the post has moved. whole: true where a plot with a pond has just been sown whole.
     { ok: false, why: 'done' } or { ok: false, why: 'unset', side } refuses: nothing is counted.
     Anything else is a miss ({ ok: false, miss: true, why, w, h }), and is counted. The reasons:
       'wall'    it runs over the wall. over: 'across', 'up' or 'both'
       'sown'    it lies over beds that are sown already
       'wide', 'narrow', 'tall', 'short'   it does not match what it should cover. also: the second thing wrong with
                 it ('tall' or 'short'), if both sides are out. what: 'plot', or the 'whole' or the 'pond' of a plot with a pond
       'out'     it lies partly outside a plot with a bend, though its bottom row and its left side do not
       'small'   it is a piece of a plot with a bend, but leaves more than the rectangles still allowed can cover
       'beds'    it holds the wrong number of beds. dir: 'many' or 'few'. beds: what it holds. need: what is asked.
                 fenceOk: true where a fence is asked for too and is right
       'fence'   its fence is the wrong length. dir: 'long' or 'short'. fence, need. bedsOk: true where the beds are
                 asked for too and are right, which is the right area with the wrong fence
       'rule'    its beds and fence are right, but its sides do not keep the rule
       'more'    its fence is right, but another plot with that fence holds more beds */
  PlotModel.prototype.sow = function () {
    var v = this.v, w = this.w, h = this.h, x = this.at[0], y = this.at[1], res, c;
    if (this.done) return { ok: false, why: 'done' };
    if (!(w > 0 && h > 0)) return { ok: false, why: 'unset', side: w > 0 ? 'h' : (h > 0 ? 'w' : 'both') };
    res = judge(this, x, y, w, h);
    res.w = w; res.h = h;
    if (!res.ok) { res.miss = true; this.mistakes++; return res; }
    res.rect = { x: x, y: y, w: w, h: h, take: this.taking };
    this.sown.push(res.rect);
    if (v.plot && v.take && !this.taking) { this.taking = true; this.at = [v.take[0], v.take[1]]; res.whole = true; }
    else if (v.plot && !v.take && v.plot.length > 1) {
      this.rest = less(this.rest, half(x), half(y), half(w), half(h));
      c = corner(this.rest);
      if (c) this.at = [c[0] / 2, c[1] / 2]; else this.done = true;
    } else this.done = true;
    res.done = this.done;
    if (!this.done) lay(this);
    return res;
  };
  H.PlotModel = PlotModel;

  /* One way to sow a variant with no miss: the rectangles in order, each { w, h, tw, th }: how far across and up it
     goes, and the fewest tiles that add up to each (null for a side that is laid out). Null if there is no way.
     It is how a finished field is shown with its plot sown, and how a field can be played through its own buttons.
     Of the rectangles that can be sown from where the post stands, a plot with a bend takes the biggest. */
  H.plotSolve = function (v) {
    var reach = H.plotReach(v.tiles), steps = [], guard = 0, m, best, ws, hs, i, j, t;
    function sownSoFar() {                 // the problem begun afresh, with the rectangles found so far sown again
      var mm = new PlotModel(v);
      steps.forEach(function (s) { mm.w = s.w; mm.h = s.h; mm.sow(); });
      return mm;
    }
    m = sownSoFar();
    while (!m.done && guard++ <= PLOT.RECTS) {
      best = null;
      ws = m.fixed === 'w' ? [m.w] : reach; hs = m.fixed === 'h' ? [m.h] : reach;
      for (i = 0; i < ws.length; i++) for (j = 0; j < hs.length; j++) {
        if (best && ws[i] * hs[j] <= best.w * best.h) continue;
        t = sownSoFar(); t.w = ws[i]; t.h = hs[j];
        if (t.sow().ok) best = { w: ws[i], h: hs[j] };
      }
      if (!best) return null;
      best.tw = m.fixed === 'w' ? null : H.plotTiles(v.tiles, best.w);
      best.th = m.fixed === 'h' ? null : H.plotTiles(v.tiles, best.h);
      steps.push(best);
      m = sownSoFar();
    }
    return m.done ? steps : null;
  };

  /* ---------- words ---------- */
  /* What is said when a move is refused. */
  H.plotRefused = function (res) {
    if (res.why === 'fixed') return 'That side is laid out already. How far ' + (res.side === 'w' ? 'across' : 'up') + ' the plot goes is not yours to change. Nothing changes.';
    if (res.why === 'long') return 'No field on the Downs is longer than ' + res.max + ' beds. Nothing changes.';
    if (res.why === 'unset') return res.side === 'both' ? 'Add up how far across and how far up first.' : 'Add up how far ' + (res.side === 'w' ? 'across' : 'up') + ' first.';
    return '';
  };
  /* What is said after a miss. */
  H.plotMiss = function (res) {
    var n = H.plotNum, many, lead, tail, turn;
    function reach(why) {
      return why === 'wide' ? 'does not go as far across as ' + n(res.w) : (why === 'narrow' ? 'goes further across than ' + n(res.w) :
        (why === 'tall' ? 'does not go as far up as ' + n(res.h) : 'goes further up than ' + n(res.h)));
    }
    /* Which way to change a plot with one side laid out. */
    function mend(less) { return res.set === 'w' ? (less ? ' Make the plot shorter.' : ' Make the plot taller.') : (res.set === 'h' ? (less ? ' Make the plot narrower.' : ' Make the plot wider.') : ''); }
    if (res.why === 'wall') {
      return 'That runs over the wall ' + (res.over === 'across' ? 'on the right' : (res.over === 'up' ? 'at the top' : 'on the right and at the top')) +
        '. Every bed must lie inside the field: make it ' + (res.over === 'across' ? 'narrower.' : (res.over === 'up' ? 'shorter.' : 'smaller.'));
    }
    if (res.why === 'sown') return 'That lies over beds that are sown already. No bed is sown twice: make it narrower, or shorter.';
    if (res.why === 'out') return 'Part of that lies outside the plot, where the plot bends. Make it narrower, or shorter.';
    if (res.why === 'small') return 'That piece is too small. The plot must be sown in ' + res.most + ' rectangles at most, so each one must reach as far as it can.';
    if (res.why === 'beds') {
      many = res.dir === 'many';
      return (res.fenceOk ? 'The fence is right, but that plot' : 'That plot') + ' holds ' + H.plotBeds(res.beds) + (res.hush ? '' : ', and it should hold ' + n(res.need)) + ': too ' + (many ? 'many' : 'few') + '.' +
        (res.fenceOk ? ' Keep the fence, and change both sides.' : mend(many));
    }
    if (res.why === 'fence') {
      many = res.dir === 'long';
      return (res.bedsOk ? 'The beds are right, but the fence' : 'The fence') + ' round that plot would be ' + n(res.fence) + ' beds long' + (res.hush ? '' : ', and it should be ' + n(res.need)) + ': too ' + (many ? 'long' : 'short') + '.' +
        (res.bedsOk ? ' Keep the beds, and change both sides.' : mend(many));
    }
    if (res.why === 'rule') {
      lead = res.bedsOk && res.fenceOk ? 'The beds and the fence are right, but ' : (res.fenceOk ? 'The fence is right, but ' : (res.bedsOk ? 'The beds are right, but ' : ''));
      tail = res.rule === 'square' ? 'a square has all four sides the same. This plot is ' + n(res.w) + ' across and ' + n(res.h) + ' up.' :
        'one side should be ' + (res.rule.longer != null ? H.plotBeds(res.rule.longer) + ' longer than' : n(res.rule.times) + ' times as long as') + ' the other. These are ' + n(res.w) + ' and ' + n(res.h) + '.';
      return lead ? lead + tail : tail.charAt(0).toUpperCase() + tail.slice(1);
    }
    if (res.why === 'more') return 'The fence is right, but this plot holds only ' + H.plotBeds(res.beds) + '. Another plot with the same fence holds more: make the two sides more alike.';
    turn = res.what === 'pond' ? 'The pond ' : (res.what === 'whole' ? 'The whole rectangle, pond and all, ' : 'The plot ');
    return 'Too ' + res.why + (res.also ? ', and too ' + res.also : '') + '. ' + turn + reach(res.why) + (res.also ? ', and ' + reach(res.also) : '') + '.';
  };
  /* What is said when a rectangle is sown and more is still to come. */
  H.plotPiece = function (res) {
    var n = H.plotNum, sum = n(res.w) + ' × ' + n(res.h) + ' = ' + n(res.w * res.h);
    if (res.whole) return 'The whole rectangle is green: ' + sum + ' beds. Now the pond. Set a rectangle on it from its own corner, and take it away.';
    return 'That piece is sown: ' + sum + ' beds. The post has moved to the next corner.';
  };
  /* What is said once the problem is done: the sum that the plot shows. */
  H.plotAfter = function (m) {
    var v = m.v, n = H.plotNum, s = m.sown, r = s[0], w, h, beds, fence, round, big, pond;
    if (!m.done || !r) return '';
    w = r.w; h = r.h;
    if (v.take) {
      big = w * h; pond = s[1].w * s[1].h;
      return 'The whole rectangle holds ' + n(w) + ' × ' + n(h) + ' = ' + n(big) + ' beds. The pond takes ' + n(s[1].w) + ' × ' + n(s[1].h) + ' = ' + n(pond) + ' of them. ' +
        n(big) + ' − ' + n(pond) + ' = ' + n(big - pond) + ' beds are sown.';
    }
    if (s.length > 1) {
      return list(s.map(function (p) { return n(p.w) + ' × ' + n(p.h) + ' = ' + n(p.w * p.h); })) + '. ' +
        s.map(function (p) { return n(p.w * p.h); }).join(' + ') + ' = ' + n(m.beds()) + ' beds in all.';
    }
    beds = m.beds(); fence = 2 * (w + h);
    round = n(w) + ' + ' + n(h) + ' + ' + n(w) + ' + ' + n(h) + ' = ' + n(fence);
    if (v.tri) return 'The whole rectangle would hold ' + n(w) + ' × ' + n(h) + ' = ' + n(w * h) + ' beds. The plot is half of it: ' + H.plotBeds(beds) + '.';
    if (v.most) {
      return 'This plot holds ' + n(w) + ' × ' + n(h) + ' = ' + n(beds) + ' beds. ' + (w === h ? 'No plot inside this fence holds more: the biggest is a square.' :
        (w === v.field[0] || h === v.field[1] ? 'The wall stops the square, and no plot that fits inside this fence holds more.' :
          'No plot that the tiles can make inside this fence holds more. The more alike the two sides, the more beds.'));
    }
    if (v.area != null && v.fence != null) return rows(h) + ' of ' + n(w) + ' hold ' + H.plotBeds(beds) + ', and the fence is ' + round + '. Both are right.';
    if (v.fence != null) return 'Walk all the way round: ' + round + '. The fence fits, and the plot holds ' + H.plotBeds(beds) + '.';
    if (v.area != null) return rows(h) + ' of ' + H.plotBeds(w) + ' hold ' + H.plotBeds(beds) + ': ' + n(beds) + ' ÷ ' + n(m.fixed === 'h' ? h : w) + ' = ' + n(m.fixed === 'h' ? w : h) + '.';
    return rows(h) + ' of ' + H.plotBeds(w) + ': ' + n(h) + ' × ' + n(w) + ' = ' + n(beds) + '. The plot holds ' + H.plotBeds(beds) + '.';
  };
  /* What dragon sight says. What it shows is set out at the top of this file. */
  H.plotSight = function (m) {
    var v = m.v, lead = 'Dragon sight! The bed lines show, with the beds numbered along ', half = ' The plot is half of the rectangle drawn round it.';
    if (v.take) return lead + 'the whole plot, the pond and your rectangle. Match the whole first, then the pond.';
    if (v.plot && !v.hide) return lead + 'the marked plot and your rectangle.' + (v.tri ? half : (v.plot.length > 1 ? ' Read off the sides of each piece.' : ' Make the numbers match.'));
    lead += 'your rectangle as it grows.';
    if (v.tri) return lead + half;
    if (v.most) return lead + ' Count the beds inside it: a fatter plot holds more.';
    if (v.fence != null && v.area == null) return lead + ' Count the fence all the way round, bed by bed.';
    if (v.fence != null) return lead + ' Count the beds inside it, then the fence all the way round.';
    return lead + ' Count the beds in one row, then count the rows.';
  };
  /* A line for under the den's name: what to do next. */
  H.plotTip = function (m) {
    var n = H.plotNum;
    if (m.done) return 'The plot is sown.';
    if (m.w > 0 && m.h > 0) return 'The outline is ' + n(m.w) + ' across and ' + n(m.h) + ' up. ' + (m.taking ? 'Take it away when it covers the pond.' : 'Sow it when it is right.');
    if (m.taking && !m.w && !m.h) return 'Now the pond. Add up how far across it goes, and how far up.';
    if (m.fixed) return 'One side is laid out. Add up how far ' + (m.fixed === 'w' ? 'up' : 'across') + ' the plot goes.';
    if (m.w > 0 || m.h > 0) return 'Now add up how far ' + (m.w > 0 ? 'up' : 'across') + '.';
    return m.sown.length ? 'The post has moved. Add up the next rectangle from it.' : 'Add up how far across and how far up, from the post.';
  };
})(typeof window !== 'undefined' ? window : globalThis);
