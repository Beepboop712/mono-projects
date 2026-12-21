/* The Hatchling: shared helpers (math, easing, seeded random, tweens, fraction markup). */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};

  H.TAU = Math.PI * 2;
  H.clamp = function (x, a, b) { return x < a ? a : (x > b ? b : x); };
  H.lerp = function (a, b, t) { return a + (b - a) * t; };

  /* Smoothstep from a to b. Works for a falling edge too (a > b). */
  H.smooth = function (a, b, x) {
    var t = H.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* Shortest signed turn from one angle to another. */
  H.angDiff = function (from, to) {
    var d = (to - from) % H.TAU;
    if (d > Math.PI) d -= H.TAU;
    if (d < -Math.PI) d += H.TAU;
    return d;
  };

  H.ease = {
    linear: function (t) { return t; },
    inOut: function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; },
    out: function (t) { return 1 - Math.pow(1 - t, 3); },
    into: function (t) { return t * t * t; },
    back: function (t) { var c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  };

  /* Seeded random (mulberry32), so the island is the same on every visit. */
  H.rng = function (seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* Tiny tween runner. onUpdate gets the eased 0..1 value. */
  var tweens = [];
  H.tween = function (dur, onUpdate, onDone, easeFn) {
    var tw = { t: 0, dur: Math.max(0.0001, dur), onUpdate: onUpdate, onDone: onDone, ease: easeFn || H.ease.inOut, dead: false };
    tweens.push(tw);
    return tw;
  };
  H.wait = function (dur, fn) { return H.tween(dur, null, fn); };
  H.updateTweens = function (dt) {
    var i, tw, k;
    for (i = 0; i < tweens.length; i++) {
      tw = tweens[i];
      if (tw.dead) continue;
      tw.t += dt;
      k = Math.min(1, tw.t / tw.dur);
      if (tw.onUpdate) tw.onUpdate(tw.ease(k), k);
      if (k >= 1 && !tw.dead) { tw.dead = true; if (tw.onDone) tw.onDone(); }
    }
    for (i = tweens.length - 1; i >= 0; i--) if (tweens[i].dead) tweens.splice(i, 1);
  };

  /* Fractions as text and as stacked markup (numerator over denominator). */
  H.fracText = function (n, d) { return d === 1 ? String(n) : n + '/' + d; };
  H.fracHTML = function (n, d) {
    if (d === 1) return '<span class="whole">' + n + '</span>';
    return '<span class="frac"><span>' + n + '</span><span>' + d + '</span></span>';
  };
  H.mixedHTML = function (a, b) {
    if (a < b || b === 1) return H.fracHTML(a, b);
    var w = Math.floor(a / b), r = a - w * b;
    if (r === 0) return '<span class="whole">' + w + '</span>';
    return '<span class="whole">' + w + '</span>' + H.fracHTML(r, b);
  };
  H.mixedText = function (a, b) {
    if (a < b || b === 1) return H.fracText(a, b);
    var w = Math.floor(a / b), r = a - w * b;
    return r === 0 ? String(w) : w + ' ' + r + '/' + b;
  };

  H.escapeHTML = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
