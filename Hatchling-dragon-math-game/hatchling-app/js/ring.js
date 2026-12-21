/* The rules of a lantern ring, for the Beam power. Nothing here needs a browser.

   A ring is a round stone floor. The hatchling perches at its centre, facing the sun stone, and
   lanterns stand about it. A beam lights the lantern it lands on, so the question is always the
   same one: how far must the beam turn?

   Every direction is a bearing in degrees, measured clockwise (to the right, seen from above) from
   the sun stone. A place in the ring is [bearing, metres from the centre].

   A variant is {
     tiles     the turns on offer, in degrees. The turn that is sent is a sum of these.
     words     true where turns are named as parts of a full turn (a quarter turn), not in degrees
     ticks     marks carved round the floor every so many degrees: 0 for none
     keep      true where the turn stays ready to be sent again after it has lit a lantern
     ask, hint1  (optional) words of this variant's own, in place of the beat's
     lanterns  what must be lit. In the open, each is { at: bearing, d: metres (optional) }.
               Behind a mirror, each is { turn: the mirror's turn that lights it, t: metres from the mirror }.
     mirror    (optional) { d: metres from the centre, along the sun stone's line }. The beam strikes it,
               and it is the mirror that turns, not the hatchling.
     marks     what is carved on the floor to say what is known:
               { k: 'seg', a, b, dash }           a line from place a to place b
               { k: 'ang', at, a, b, label, is, r }  the angle at `at` between the ways to a and to b, with its label.
                                                  is: its size in degrees, where the label is not a number.
                                                  r: how big to draw its arc, where two angles share a corner
               { k: 'sq', at, a, b }              a square corner at `at`: a right angle
               { k: 'same', a, b }                a tick across the middle of a line: sides so marked are equal
               { k: 'stone', at }                 a marker stone
               { k: 'round', label }              a full turn drawn round the centre
   }
   The pointer is whatever turns: the hatchling, or the mirror. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};
  var DEG = Math.PI / 180;

  H.RING = { R: 8, LANTERN: 7.1 };       // the floor's radius, and how far out a lantern stands unless told otherwise

  function norm(a) { a = a % 360; return a < 0 ? a + 360 : a; }
  function wrap(a) { a = norm(a); return a > 180 ? a - 360 : a; }       // -180 < a <= 180
  H.turnNorm = norm; H.turnWrap = wrap;

  /* A place as forward (towards the sun stone) and right. */
  H.ringXY = function (p) { return { f: Math.cos(p[0] * DEG) * p[1], r: Math.sin(p[0] * DEG) * p[1] }; };
  function polar(f, r) { return [norm(Math.atan2(r, f) / DEG), Math.hypot(f, r)]; }
  H.ringPolar = polar;
  /* The angle at `at` between the ways to a and to b, from 0 to 180 degrees. */
  H.ringAngle = function (at, a, b) {
    var o = H.ringXY(at), p = H.ringXY(a), q = H.ringXY(b);
    return Math.abs(wrap((Math.atan2(q.r - o.r, q.f - o.f) - Math.atan2(p.r - o.r, p.f - o.f)) / DEG));
  };

  /* The way from one place to another, as a bearing. */
  H.ringBearing = function (from, to) {
    var a = H.ringXY(from), b = H.ringXY(to);
    return Math.atan2(b.r - a.r, b.f - a.f) / DEG;
  };
  /* The place reached from `from` by going `dist` metres along a bearing. */
  H.ringStep = function (from, deg, dist) {
    var a = H.ringXY(from);
    return polar(a.f + Math.cos(deg * DEG) * dist, a.r + Math.sin(deg * DEG) * dist);
  };

  /* How big to draw the arc that marks an angle. Round the middle of the ring it is drawn wide, clear of the hatchling;
     at any other corner it is kept small, so that the labels do not crowd each other. */
  H.ringArc = function (at, deg) {
    if (at[1] < 0.5) return deg < 40 ? 3.4 : (deg < 75 ? 2.9 : 2.4);
    return deg < 40 ? 1.7 : (deg < 75 ? 1.3 : 1.05);
  };

  /* Where things stand, for one variant: each lantern as a place, and the mirror's place if there is one. */
  H.ringLayout = function (v) {
    var m = v.mirror ? v.mirror.d : 0;
    return {
      mirror: v.mirror ? [0, m] : null,
      lanterns: v.lanterns.map(function (l) {
        if (!v.mirror) return [norm(l.at), l.d || H.RING.LANTERN];
        var phi = (180 + 2 * l.turn) * DEG;                    // the light leaves the mirror this way
        return polar(m + l.t * Math.cos(phi), l.t * Math.sin(phi));
      })
    };
  };

  /* The fewest tiles that add up to a turn, or 0 if no sum of them does. */
  H.tilesFor = function (tiles, deg) {
    var best = [0], t, i, k;
    for (t = 1; t <= deg; t++) {
      best[t] = 0;
      for (i = 0; i < tiles.length; i++) {
        k = t - tiles[i];
        if (k === 0) { best[t] = 1; break; }
        if (k > 0 && best[k] && (!best[t] || best[k] + 1 < best[t])) best[t] = best[k] + 1;
      }
    }
    return deg > 0 && deg === Math.round(deg) ? best[deg] : 0;
  };

  /* A turn in words, for the youngest: counted in quarter turns. */
  H.turnWords = function (deg) {
    var q = deg / 90, whole = Math.floor(q), half = q - whole >= 0.5, s;
    if (deg === 45) return 'half a quarter turn';
    if (deg === 90) return 'a quarter turn';
    if (deg === 180) return 'a half turn';
    if (deg === 270) return 'three quarter turns';
    if (deg === 360) return 'a full turn';
    s = whole + (half ? ' and a half' : '') + ' quarter turns';
    return s;
  };
  /* What a turn is called: in degrees, or in words. */
  H.turnName = function (deg, words) { return words ? H.turnWords(deg) : deg + '°'; };

  var RingModel = H.RingModel = function (v) {
    this.v = v;
    this.mirror = !!v.mirror;
    this.a = 0;                      // where the pointer points: degrees clockwise from where it began
    this.goals = v.lanterns.map(function (l) { return norm(v.mirror ? l.turn : l.at); });      // the pointer's angle that lights each lantern
    this.lit = this.goals.map(function () { return false; });
    this.mistakes = 0;
  };
  RingModel.prototype.left = function () { return this.lit.filter(function (x) { return !x; }).length; };

  /* Turn the pointer by deg (clockwise when positive) and send the beam.
     { ok: true, i } lights lantern i, and the pointer stays where it has turned to.
     Otherwise the pointer swings back, and the answer says why:
       'miss'    it landed on nothing. i is the nearest dark lantern, off how many degrees further clockwise that lantern lies,
                 and need the shortest turn that would have lit it. This is counted as a mistake.
       'lit'     it landed on a lantern that is already alight. Not counted.
       'blocked' the mirror has turned its back to the beam. Counted. */
  RingModel.prototype.send = function (deg) {
    var to = this.a + deg, best = -1, off = 0, i, d;
    if (this.mirror && Math.abs(wrap(to)) >= 90) { this.mistakes++; return { ok: false, why: 'blocked' }; }
    for (i = 0; i < this.goals.length; i++) {
      d = wrap(this.goals[i] - to);
      if (Math.abs(d) < 0.01) {
        if (this.lit[i]) return { ok: false, why: 'lit', i: i };
        this.lit[i] = true; this.a = norm(to);
        if (this.mirror) this.a = wrap(to);
        return { ok: true, i: i };
      }
      if (!this.lit[i] && (best < 0 || Math.abs(d) < Math.abs(off))) { best = i; off = d; }
    }
    this.mistakes++;
    return { ok: false, why: 'miss', i: best, off: off, need: best < 0 ? 0 : wrap(this.goals[best] - this.a) };
  };
})(typeof window !== 'undefined' ? window : globalThis);
