/* Background music, made by the game itself: there are no audio files.

   Out of doors it is mostly air: wind, surf and a bird now and then (many more of them in Jade Jungle). Every so often
   a short phrase is played on a harp, with real silence between phrases. Cinder Isle swaps the harp
   for low bells over a drone and the rumble of lava.

   The music follows the play. It thins to one soft chord inside a den, where the thinking happens,
   swells while gliding, and runs up the scale when a bridge is mended.

   Every note comes from the same five-note scale (C D E G A), which is also what the game's
   chimes use, so nothing can clash. */
(function (root) {
  'use strict';
  var H = root.H, clamp = H.clamp;

  function hz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  /* Notes are MIDI numbers (60 is middle C). A phrase is the chord under it, then its notes,
     each as [step of the scale, how long until the next note, in units]. */
  var MEADOW = {
    name: 'Meadow Isle', bell: false, unit: 0.5, gap: [5.5, 11], from: 2,
    scale: [55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84],        // heard as C major: high and bright
    chords: [[48, 55, 64], [45, 52, 60], [53, 60, 69], [55, 62, 69]],
    den: [[48, 55, 64], [45, 52, 60]], glow: [48, 55, 64, 72],
    phrases: [
      [0, [9, 2], [10, 1], [11, 3], [10, 1], [9, 2], [8, 2], [7, 4]],   // the game's own little tune: always heard first
      [0, [7, 2], [9, 2], [10, 4]],
      [1, [6, 2], [7, 2], [8, 2], [9, 5]],
      [2, [10, 2], [9, 2], [8, 2], [7, 5]],
      [1, [9, 3], [8, 1], [7, 2], [6, 2], [5, 5]],
      [0, [5, 3], [7, 5]],
      [3, [8, 2], [9, 1], [10, 3], [9, 2], [8, 5]],
      [2, [7, 4], [5, 4], [6, 6]],
      [1, [4, 2], [5, 2], [7, 3], [6, 5]],
      [0, [11, 2], [10, 2], [9, 3], [10, 5]]
    ]
  };
  var CINDER = {
    name: 'Cinder Isle', bell: true, unit: 0.72, gap: [7, 14], from: 0,
    scale: [45, 48, 50, 52, 55, 57, 60, 62, 64, 67, 69],                // the same five notes heard as A minor: low and dark
    chords: [[45, 52, 57], [50, 57, 62], [43, 50, 55]],
    den: [[45, 52, 57], [50, 57, 62]], glow: [45, 52, 60, 64],
    phrases: [
      [0, [5, 3], [8, 3], [7, 6]],
      [0, [8, 2], [7, 2], [6, 2], [5, 6]],
      [1, [5, 2], [6, 2], [7, 6]],
      [2, [4, 3], [5, 7]],
      [0, [8, 2], [9, 2], [8, 1], [7, 2], [5, 5]],
      [0, [3, 3], [5, 3], [6, 6]],
      [1, [7, 2], [8, 4], [5, 6]]
    ]
  };

  var WOOD = {
    name: 'Lantern Wood', bell: false, unit: 0.62, gap: [6, 12], from: 1,
    scale: [52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76],                // the same five notes again, over chords that rest on D and A: open and still
    chords: [[50, 57, 62], [45, 52, 57], [43, 50, 57], [48, 55, 62]],
    den: [[50, 57, 62], [43, 50, 57]], glow: [50, 57, 62, 69],
    phrases: [
      [0, [5, 2], [7, 2], [8, 5]],
      [0, [8, 3], [7, 1], [5, 2], [3, 5]],
      [1, [3, 2], [5, 2], [6, 2], [5, 5]],
      [2, [6, 3], [8, 3], [7, 6]],
      [3, [9, 2], [8, 2], [7, 2], [5, 5]],
      [0, [5, 3], [6, 1], [7, 2], [8, 2], [7, 5]],
      [1, [8, 4], [6, 4], [5, 6]],
      [2, [3, 2], [4, 2], [5, 3], [7, 5]]
    ]
  };

  var SAND = {
    name: 'Saffron Sands', bell: false, unit: 0.56, gap: [6.5, 13], from: 2,
    scale: [57, 60, 62, 64, 67, 69, 72, 74, 76, 79],                    // the same five notes once more, over chords that rest on E: wide and dry
    chords: [[52, 59, 64], [45, 52, 57], [50, 57, 65], [43, 50, 59]],
    den: [[52, 59, 64], [45, 52, 57]], glow: [45, 52, 60, 64],
    phrases: [
      [0, [3, 2], [5, 2], [6, 1], [5, 3], [3, 5]],
      [1, [5, 3], [4, 1], [3, 2], [2, 2], [0, 5]],
      [0, [6, 2], [5, 1], [6, 1], [8, 4], [5, 5]],
      [2, [2, 2], [3, 2], [5, 2], [4, 5]],
      [3, [4, 3], [2, 3], [3, 6]],
      [1, [0, 2], [3, 2], [5, 3], [3, 5]],
      [0, [8, 2], [7, 1], [6, 1], [5, 2], [3, 5]],
      [2, [5, 4], [6, 2], [5, 6]]
    ]
  };

  var JUNGLE = {
    name: 'Jade Jungle', bell: false, unit: 0.44, gap: [5, 10], from: 1,
    scale: [55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79],                // the same five notes, over chords that rest on G and F: quick and warm
    chords: [[43, 50, 59], [48, 55, 62], [41, 48, 57], [45, 52, 60]],
    den: [[43, 50, 59], [41, 48, 57]], glow: [43, 50, 59, 67],
    phrases: [
      [0, [4, 1], [5, 1], [7, 2], [5, 1], [4, 1], [2, 2], [4, 5]],
      [1, [2, 1], [4, 1], [5, 1], [7, 1], [8, 3], [7, 1], [5, 5]],
      [2, [5, 2], [4, 1], [2, 1], [4, 2], [1, 5]],
      [0, [7, 1], [8, 1], [7, 1], [5, 1], [4, 2], [5, 2], [7, 5]],
      [3, [3, 1], [5, 1], [6, 2], [5, 1], [3, 1], [2, 5]],
      [1, [9, 1], [8, 1], [7, 2], [8, 1], [7, 1], [5, 5]],
      [2, [2, 2], [3, 1], [5, 1], [6, 3], [5, 5]],
      [0, [4, 1], [4, 1], [5, 2], [7, 1], [7, 1], [8, 2], [7, 5]]
    ]
  };

  var FROST = {
    name: 'Frostfell', bell: true, unit: 0.66, gap: [7, 13], from: 1,
    scale: [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84],                // the same five notes, high up, over chords that rest on A and D: thin and still
    chords: [[45, 52, 64], [48, 55, 67], [50, 57, 64], [45, 52, 60]],
    den: [[45, 52, 64], [50, 57, 64]], glow: [45, 52, 64, 72],
    phrases: [
      [0, [6, 2], [8, 2], [9, 4], [8, 5]],
      [1, [5, 3], [6, 1], [8, 4], [6, 5]],
      [2, [9, 2], [8, 2], [6, 2], [5, 6]],
      [0, [4, 4], [6, 4], [5, 5]],
      [3, [8, 1], [9, 1], [10, 4], [9, 2], [8, 5]],
      [1, [6, 2], [5, 2], [4, 2], [3, 6]],
      [2, [7, 3], [9, 3], [8, 6]],
      [0, [10, 2], [9, 2], [8, 2], [6, 2], [5, 5]]
    ]
  };

  var STRAND = {
    name: 'Longstrand', bell: false, unit: 0.54, gap: [6, 12], from: 2,
    scale: [55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79],                // the same five notes, over chords that rest on F and C. The tunes climb three steps and fall back one, as the tide does
    chords: [[41, 48, 57], [48, 55, 64], [43, 50, 59], [45, 52, 60]],
    den: [[41, 48, 57], [48, 55, 64]], glow: [41, 48, 57, 64],
    phrases: [
      [1, [3, 1], [4, 1], [5, 1], [4, 2], [5, 1], [6, 1], [7, 1], [6, 4]],
      [0, [5, 2], [6, 2], [7, 2], [6, 5]],
      [2, [7, 1], [6, 1], [5, 1], [6, 2], [4, 5]],
      [1, [2, 2], [3, 2], [4, 2], [3, 2], [5, 5]],
      [3, [6, 3], [5, 1], [4, 2], [5, 6]],
      [0, [4, 1], [5, 1], [6, 1], [5, 1], [6, 1], [7, 1], [8, 1], [7, 5]],
      [1, [8, 2], [7, 2], [6, 2], [7, 2], [5, 5]],
      [2, [3, 3], [5, 3], [4, 6]]
    ]
  };

  var DOWNS = {
    name: 'Patchwork Downs', bell: false, unit: 0.5, gap: [6, 12], from: 2,
    scale: [55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79],                // the same five notes, over chords that rest on G and C. The tunes step out in twos and threes, like rows, and come back to where they set out, like a walk round a field
    chords: [[43, 50, 59], [48, 55, 64], [45, 52, 60], [43, 50, 57]],
    den: [[43, 50, 59], [48, 55, 64]], glow: [43, 50, 59, 67],
    phrases: [
      [0, [5, 1], [5, 1], [6, 1], [6, 1], [7, 2], [5, 4]],
      [1, [4, 2], [6, 2], [7, 2], [6, 2], [4, 4]],
      [2, [7, 1], [7, 1], [7, 1], [6, 1], [6, 1], [6, 1], [5, 4]],
      [3, [3, 2], [4, 2], [5, 2], [4, 2], [3, 5]],
      [0, [5, 1], [6, 1], [7, 1], [8, 1], [7, 1], [6, 1], [5, 4]],
      [1, [8, 2], [7, 2], [8, 2], [7, 2], [6, 5]],
      [2, [4, 3], [5, 1], [6, 3], [5, 1], [4, 5]],
      [0, [6, 2], [6, 2], [7, 2], [7, 2], [8, 5]]
    ]
  };

  var MOOR = {
    name: 'Cairn Moor', bell: false, unit: 0.58, gap: [7, 13], from: 2,
    scale: [55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79],                // the same five notes, over chords that rest on A and E: open and a little lonely. The tunes go up a step at a time, as a cairn does, and come to rest level
    chords: [[45, 52, 60], [52, 59, 67], [48, 55, 64], [45, 52, 64]],
    den: [[45, 52, 60], [52, 59, 67]], glow: [45, 52, 60, 69],
    phrases: [
      [0, [2, 2], [3, 2], [4, 2], [6, 4]],
      [1, [4, 1], [4, 1], [5, 2], [6, 2], [5, 5]],
      [2, [6, 3], [5, 1], [4, 3], [2, 5]],
      [0, [1, 2], [2, 2], [3, 2], [4, 2], [3, 5]],
      [3, [7, 2], [6, 2], [4, 2], [6, 6]],
      [1, [3, 1], [4, 1], [5, 1], [6, 1], [7, 3], [6, 5]],
      [2, [5, 4], [4, 2], [5, 6]],
      [0, [2, 3], [4, 3], [3, 2], [2, 6]]
    ]
  };

  /* How loud each layer is, before the overall level. Notes are the loudest thing; the air is well below them.
     Set by measuring a rendering of each layer on its own: the air sits about 8 dB under a phrase, and nothing can clip. */
  var VOL = { note: 0.14, pad: 0.1, denPad: 0.14, wind: 0.125, surf: 0.25, cinder: 0.18, glide: 0.14, bird: 0.03, bubble: 0.1 };
  var LEVEL = 0.5;          // the overall level: quiet beside the sound effects

  /* Everything that makes sound, built on one audio context. It knows nothing of the game:
     it is told what is going on (set), and asked to write a little further ahead (pump).
     That also lets a test render it without playing it. */
  function build(ctx, seed) {
    var rnd = H.rng(seed || 7), t0 = ctx.currentTime, i;
    function gain(v) { var g = ctx.createGain(); g.gain.value = v; return g; }
    function filter(type, f, q) { var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
    function tone(type, f) { var o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(0); return o; }
    /* Join things in a row. The last may be a setting of a node, to make it sway. */
    function chain() { for (var n = 0; n < arguments.length - 1; n++) arguments[n].connect(arguments[n + 1]); }
    function route(node, pan, bus) {
      if (pan && ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); p.connect(bus); }
      else node.connect(bus);
    }

    var master = gain(0);
    master.connect(ctx.destination);
    var notes = gain(1), phrase = gain(1), pads = gain(1), denPads = gain(0), air = gain(1);
    chain(phrase, notes, filter('lowpass', 3600, 0.3), master);
    chain(denPads, pads, master);
    air.connect(master);
    /* A little space: each note is heard again, softer and duller, a third of a second later. */
    var echo = ctx.createDelay(1);
    echo.delayTime.value = 0.37;
    chain(notes, gain(0.3), echo, filter('lowpass', 1500, 0.3), gain(0.36), echo);
    echo.connect(master);

    /* One loop of soft, deep noise is the raw stuff of wind, surf and lava. Its ends are blended so the loop has no seam. */
    var rate = ctx.sampleRate, L = Math.floor(rate * 6), F = Math.floor(rate * 0.5), raw = new Float32Array(L + F), last = 0;
    for (i = 0; i < L + F; i++) { last = (last + 0.02 * (rnd() * 2 - 1)) / 1.02; raw[i] = last * 3.5; }
    var buf = ctx.createBuffer(1, L, rate), data = buf.getChannelData(0);
    for (i = 0; i < L; i++) data[i] = i < F ? raw[i] * (i / F) + raw[L + i] * (1 - i / F) : raw[i];
    var noise = ctx.createBufferSource();
    noise.buffer = buf; noise.loop = true; noise.start(0);

    /* Wind: a band of the noise that breathes in and out. */
    var windSway = gain(1), wind = gain(0);
    chain(noise, filter('bandpass', 360, 0.6), windSway, wind, air);
    chain(tone('sine', 0.071), gain(0.38), windSway.gain);
    /* Surf: the low part of the noise, rising and falling like waves on a beach. */
    var surfSway = gain(0.5), surf = gain(0);
    chain(noise, filter('lowpass', 520, 0.4), filter('highpass', 110, 0.4), surfSway, surf, air);
    chain(tone('sine', 0.097), gain(0.34), surfSway.gain);
    chain(tone('sine', 0.041), gain(0.14), surfSway.gain);
    /* Cinder Isle: the rumble of lava, and a low drone on A and E. */
    var rumbleSway = gain(0.7), cinder = gain(0);
    chain(noise, filter('lowpass', 170, 0.5), rumbleSway, cinder, air);
    chain(tone('sine', 0.053), gain(0.25), rumbleSway.gain);
    [[55, 0.06], [82.41, 0.04], [110.3, 0.026]].forEach(function (d) { chain(tone('sine', d[0]), gain(d[1]), cinder); });
    /* Gliding: four notes a fifth apart, held for as long as the child is in the air. */
    var glide = gain(0);
    [[196, 0.3], [293.66, 0.26], [440, 0.2], [659.25, 0.1]].forEach(function (d) { chain(tone('sine', d[0]), gain(d[1]), glide); });
    chain(glide, filter('lowpass', 1400, 0.3), pads);

    /* One plucked note: a harp on Meadow Isle, a small bell on Cinder Isle. */
    function pluck(when, midi, vel, pan, bell, bus) {
      var f = hz(midi), g = ctx.createGain(), g2 = ctx.createGain(), o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), end = when + (bell ? 4.2 : 2.8);
      o1.type = bell ? 'sine' : 'triangle'; o1.frequency.value = f;
      o2.type = 'sine'; o2.frequency.value = f * (bell ? 2.76 : 2);                 // a bell's second voice is out of tune with its first: that is what makes it a bell
      g2.gain.setValueAtTime(bell ? 0.22 : 0.3, when);
      g2.gain.exponentialRampToValueAtTime(0.001, when + (bell ? 0.7 : 1.1));
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel), when + (bell ? 0.005 : 0.014));
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      o1.connect(g); o2.connect(g2); g2.connect(g);
      route(g, pan, bus || phrase);
      o1.start(when); o2.start(when); o1.stop(end + 0.05); o2.stop(end + 0.05);
      eng.made.notes++;
    }
    /* A soft held chord. level is the loudest it could ever get. */
    function pad(when, midis, level, attack, hold, release, bus) {
      var g = ctx.createGain(), lp = filter('lowpass', 900, 0.4), end = when + attack + hold + release, each = level / (midis.length * 2);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(each, when + attack);
      g.gain.setValueAtTime(each, when + attack + hold);
      g.gain.linearRampToValueAtTime(0.0001, end);
      midis.forEach(function (m, n) {
        [-4, 4].forEach(function (cents) {                                          // two voices a hair apart, so the chord shimmers
          var o = ctx.createOscillator();
          o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = cents + n * 1.5;
          o.connect(lp); o.start(when); o.stop(end + 0.1);
        });
      });
      lp.connect(g); g.connect(bus || pads);
      eng.made.pads++;
    }
    /* A bird: two to four quick rising calls. */
    function chirp(when, pan) {
      var n = 2 + ((rnd() * 3) | 0), base = 2300 + rnd() * 900, k, t, o, g;
      for (k = 0; k < n; k++) {
        t = when + k * (0.13 + rnd() * 0.05); o = ctx.createOscillator(); g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(base, t);
        o.frequency.exponentialRampToValueAtTime(base * 1.35, t + 0.045);
        o.frequency.exponentialRampToValueAtTime(base * 1.1, t + 0.1);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, VOL.bird), t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        o.connect(g); route(g, pan, air);
        o.start(t); o.stop(t + 0.13);
      }
      eng.made.birds++;
    }
    /* A bubble bursting in the lava: one low, falling thump. */
    function bubble(when, pan) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(95, when);
      o.frequency.exponentialRampToValueAtTime(48, when + 0.5);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, VOL.bubble), when + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.6);
      o.connect(g); route(g, pan, air);
      o.start(when); o.stop(when + 0.65);
      eng.made.bubbles++;
    }

    /* Ease a layer towards a new loudness. Asked several times a second, so it only acts when the target has moved. */
    var aims = {};
    function aim(name, node, v, secs) {
      if (aims[name] != null && Math.abs(aims[name] - v) < 0.0005) return;
      aims[name] = v;
      node.gain.setTargetAtTime(v, ctx.currentTime, secs);
    }

    /* One phrase, starting at `when`. Returns the moment its last note has had its time. */
    function playPhrase(when) {
      var P = eng.pal, pick, ph, t = when, len = 0, low, n;
      if (eng.made.phrases === 0 && P === MEADOW) pick = 0;
      else do { pick = (rnd() * P.phrases.length) | 0; } while (pick === eng.lastPhrase);
      eng.lastPhrase = pick; ph = P.phrases[pick];
      low = !P.bell && pick > 0 && rnd() < 0.3 ? -12 : 0;                           // the harp sometimes plays an octave down
      for (n = 1; n < ph.length; n++) len += ph[n][1] * P.unit;
      if (rnd() < 0.5) pad(Math.max(ctx.currentTime, t - 0.4), P.chords[ph[0]], VOL.pad, 1.6, len, 3.5);
      if (rnd() < 0.45) pluck(t, P.chords[ph[0]][0], VOL.note * 0.6, 0, P.bell);  // and sometimes a low note sits under the first one
      for (n = 1; n < ph.length; n++) {
        pluck(Math.max(ctx.currentTime, t + (rnd() - 0.5) * 0.03), P.scale[ph[n][0]] + low, VOL.note * (0.8 + rnd() * 0.3), (rnd() - 0.5) * 0.9, P.bell);
        t += ph[n][1] * P.unit;
      }
      eng.made.phrases++;
      return t;
    }

    var eng = {
      ctx: ctx, pal: MEADOW, scene: 'title', isle: 0, lastPhrase: -1, flip: 0,
      next: { phrase: t0 + 1.2, pad: t0 + 0.4, bird: t0 + 5 + rnd() * 6, bubble: t0 + 4 + rnd() * 5 },
      made: { notes: 0, pads: 0, birds: 0, bubbles: 0, phrases: 0 },

      /* The loudness of the whole thing, reached smoothly over about `secs`. */
      volume: function (v, secs) { master.gain.setTargetAtTime(v, ctx.currentTime, Math.max(0.01, secs / 3)); },

      /* What the game is doing now. o = { scene: title | play | den | scene, isle: 0 Meadow to 1 Cinder,
         shore: 0 inland to 1 by the sea, height: 0 to 1, gliding }. The layers drift towards it. */
      set: function (o) {
        var t = ctx.currentTime, den = o.scene === 'den', held = den || o.scene === 'scene', quiet = den ? 0.45 : (o.scene === 'scene' ? 0.6 : 1);
        if (o.scene !== eng.scene) {
          if (held) eng.next.pad = t + 0.3;                          // the held chord begins at once
          else eng.next.phrase = t + 2 + rnd() * 2.5;                // back outside: a phrase, after a breath
          eng.scene = o.scene;
        }
        eng.isle = o.isle;
        eng.pal = o.frost > 0.5 ? FROST : (o.isle > 0.5 ? CINDER : (o.moor > 0.5 ? MOOR : (o.downs > 0.5 ? DOWNS : (o.strand > 0.5 ? STRAND : (o.jungle > 0.5 ? JUNGLE : (o.sand > 0.5 ? SAND : (o.wood > 0.5 ? WOOD : MEADOW)))))));
        aim('wind', wind, quiet * VOL.wind * (1 - 0.45 * o.isle) * (1 + 0.6 * o.height + (o.gliding ? 0.9 : 0)), 1.2);
        aim('surf', surf, quiet * VOL.surf * o.shore, 1.2);
        aim('cinder', cinder, quiet * VOL.cinder * o.isle, 1.2);
        aim('glide', glide, o.gliding ? VOL.glide : 0, o.gliding ? 0.35 : 0.8);
        aim('phrase', phrase, den ? 0.2 : 1, 0.4);                   // a phrase caught by a den door fades as it goes in
        aim('denPads', denPads, held ? 1 : 0, held ? 0.5 : 1.2);
      },

      /* Write the next stretch of music: everything that starts before `until`. */
      pump: function (until) {
        var t = ctx.currentTime, n = eng.next, P = eng.pal, open = eng.scene === 'play' || eng.scene === 'title', k, gap;
        for (k in n) if (n[k] < t) n[k] = t + 0.05;                  // never try to catch up on time that has gone by
        while (n.phrase < until) {
          if (!open) { n.phrase = until + 0.5; break; }
          gap = eng.scene === 'title' ? 3 + rnd() * 3 : P.gap[0] + rnd() * (P.gap[1] - P.gap[0]);
          n.phrase = playPhrase(n.phrase) + gap;
        }
        while (n.pad < until) {
          if (open) { n.pad = until + 0.5; break; }
          pad(n.pad, P.den[eng.flip++ % 2], VOL.denPad, 3.5, 5, 5, denPads);       // each chord is still fading as the next one grows
          n.pad += 10;
        }
        while (n.bird < until) {
          if (open && eng.isle < 0.3) chirp(n.bird, rnd() * 1.6 - 0.8);
          n.bird += (P === JUNGLE ? 0.4 : 1) * (9 + rnd() * 14);              // the jungle is full of birds
        }
        while (n.bubble < until) {
          if (eng.isle > 0.6 && eng.scene !== 'title') bubble(n.bubble, rnd() * 1.2 - 0.6);
          n.bubble += 5 + rnd() * 9;
        }
      },

      /* A bridge is mended, or an Elder wakes: a run up the scale over a bright chord. */
      flourish: function () {
        var P = eng.pal, s = P.scale, t = ctx.currentTime + 0.12, step = P.bell ? 0.085 : 0.065, n;
        for (n = P.from; n < s.length; n++) pluck(t + (n - P.from) * step, s[n], VOL.note * (0.5 + 0.04 * n), (n / s.length - 0.5) * 1.2, P.bell, notes);
        pad(t, P.glow, VOL.pad * 1.5, 0.4, 1.6, 3.2);
        eng.next.phrase = Math.max(eng.next.phrase, t + 7);
      }
    };
    return eng;
  }

  /* What the game is doing, in the music's terms. */
  function sceneNow() {
    var p = H.player, W = H.W, mode = H.mode, d;
    if (mode === 'title' || !p) return { scene: 'title', isle: 0, wood: 0, sand: 0, jungle: 0, frost: 0, strand: 0, downs: 0, moor: 0, shore: 0.6, height: 0.3, gliding: false };
    d = W.isleDist(p.x, p.z);
    return {
      scene: mode === 'puzzle' ? 'den' : (mode === 'play' || mode === 'shop' || mode === 'talk' ? 'play' : 'scene'),
      isle: clamp((p.x - 110) / 80, 0, 1) * (1 - clamp((p.x - 410) / 80, 0, 1)),      // Cinder Isle: its crackle dies away on the road to Frostfell
      frost: clamp((p.x - 410) / 80, 0, 1),
      wood: clamp((-110 - p.x) / 80, 0, 1),
      sand: clamp((-410 - p.x) / 80, 0, 1),
      jungle: clamp((-710 - p.x) / 80, 0, 1),
      strand: clamp((-1010 - p.x) / 80, 0, 1),
      downs: clamp((-1310 - p.x) / 80, 0, 1),
      moor: clamp((-1610 - p.x) / 80, 0, 1),
      shore: d > 98 ? 1 : 1 - H.smooth(6, 52, 104 - d),
      height: clamp(p.y / 38, 0, 1),
      gliding: !!p.gliding
    };
  }

  var music = H.music = {
    on: true, hidden: false, engine: null, lastPump: -1,
    build: build, sceneNow: sceneNow, MEADOW: MEADOW, CINDER: CINDER, WOOD: WOOD, SAND: SAND, JUNGLE: JUNGLE, FROST: FROST, STRAND: STRAND, DOWNS: DOWNS, MOOR: MOOR, VOL: VOL, LEVEL: LEVEL,

    /* Called once there is an audio context to play on. A browser only allows one after a click or a key. */
    attach: function (ctx) {
      if (music.engine || !ctx) return;
      try { music.engine = build(ctx, (Date.now() % 9973) + 1); } catch (e) { music.engine = null; return; }
      music.engine.volume(music.on && !music.hidden ? LEVEL : 0, 2.5);
    },
    setOn: function (on) {
      var e = music.engine, sound = !!on && !music.hidden;
      music.on = !!on;
      if (!e) return;
      e.volume(sound ? LEVEL : 0, sound ? 1.5 : 0.4);
      if (sound) e.next.phrase = Math.min(e.next.phrase, e.ctx.currentTime + 0.6);       // switched on: something to hear straight away
    },
    /* A page nobody is looking at should be silent. */
    hush: function (hidden) { music.hidden = !!hidden; music.setOn(music.on); },
    flourish: function () {
      if (!music.engine || !music.on || music.hidden) return;
      try { music.engine.flourish(); } catch (e) { /* music is never worth a crash */ }
    },
    /* Every game tick: tell the music what is going on, and let it write a little further ahead. */
    frame: function () {
      var e = music.engine, t;
      if (!e || !music.on || music.hidden || e.ctx.state !== 'running') return;
      t = e.ctx.currentTime;
      if (t - music.lastPump < 0.2) return;
      music.lastPump = t;
      try { e.set(sceneNow()); e.pump(t + 1.2); } catch (err) { /* music is never worth a crash */ }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
