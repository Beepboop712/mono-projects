/* What is said about each isle as the game goes along: on first landing there, at its Elder's stone, when its Elder
   wakes. There is one entry for each isle, in the order of H.ISLE_TEXT, and each is added to that isle's entry there.
   A new isle needs an entry here and its own data file, and nothing in main.js or ui.js.

   flag: the name under which a saved game notes that this isle's breath is awake (Meadow Isle's is awake from the start).
   tint: the colour of the burst when the hatchling first lands. glow: the colour of the bursts when the Elder wakes.
   hello, helloFor: what is said on first landing, and for how many seconds.
   first, next, wake: the three things the objective can say on this isle. next follows "2 of 5".
   elder, from: the Elder's name, and where its four scales must come from.
   asleep: what the hatchling's friend says on first coming close to the sleeping Elder.
   four: what is said when the fourth scale is earned. great: what is said as the Elder's den is finished.
   says: the Elder's words on waking, before the gift is named. awake: the heading of the card that follows.
   finale: that card's first sentence.
   back: what a child who has not been here yet is told on coming back to the game, after "Welcome back."
   use: (isles whose dens are not bridges, rings, courts or balances) what Use offers at the Elder's stone, at a den
        not yet begun and at one half done, and what is said of a den when its scale is won. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};
  var SAY = [
    {
      flag: null, tint: 0, glow: 0x8ffff0,
      first: 'Follow the blue light to a dragon den', next: ' scales. Find the next den', wake: 'Wake the Elder: cross from the lagoon rim to the spire',
      elder: 'Elder', from: '', asleep: 'The Elder Dragon, fast asleep. ',
      four: function (n) { return 'Four scales! ' + n + ' feels strong enough to wake the Elder. Head for the lagoon rim.'; },
      great: 'The causeway is whole.',
      says: 'Well cut, little ones. Every plank fits. The island is yours to roam',
      awake: 'The Elder is awake',
      finale: function (n) { return 'You and ' + n + ' mended every bridge you needed and woke the Elder Dragon. ' + n + ' is no hatchling now. '; }
    },
    {
      flag: 'forge', tint: 0xff8a2a, glow: 0xffb060,
      hello: function (n) { return 'Cinder Isle! ' + n + ' breathes in the heat and sneezes a white-hot spark. Its Forge breath is awake. Blue lights mark the crystal dens.'; }, helloFor: 10,
      first: 'Follow the blue light to a crystal den', next: ' scales on Cinder Isle. Find the next den', wake: 'Wake the Forge Elder on the crater spire',
      elder: 'Forge Elder', from: ' from Cinder Isle', asleep: 'The Forge Elder, fast asleep on warm stone. ',
      four: function (n) { return 'Four scales from Cinder Isle! ' + n + ' feels strong enough to wake the Forge Elder. Head for the crater rim.'; },
      great: 'The causeway is whole.',
      says: 'Well forged, small flames. Every row is true. Cinder Isle is yours to roam',
      awake: 'The Forge Elder is awake',
      finale: function (n) { return 'You and ' + n + ' cracked and forged every crystal you needed and woke the Forge Elder. '; },
      back: function (n) { return 'A road of black stone has risen in the east. It leads to Cinder Isle, where ' + n + ' can try a new breath: Forge.'; }
    },
    {
      flag: 'beam', tint: 0xc8ff9a, glow: 0xc8ff9a,
      hello: function (n) { return 'Lantern Wood! ' + n + ' blinks in the green dusk, and a thin beam of light slips out with its breath. Its Beam breath is awake. Blue lights mark the lantern rings.'; }, helloFor: 11,
      first: 'Follow the blue light to a lantern ring', next: ' scales in Lantern Wood. Find the next ring', wake: 'Light the Great Ring to wake the Elder of the Wood',
      elder: 'Elder of the Wood', from: ' from Lantern Wood', asleep: 'The Elder of the Wood, fast asleep under the leaves. ',
      four: function (n) { return 'Four scales from Lantern Wood! ' + n + ' feels strong enough to wake the Elder of the Wood. Climb Heart Hill to the Great Ring.'; },
      great: 'The Great Ring is alight.',
      says: 'Well aimed, bright ones. Every lantern burns. Lantern Wood is yours to roam',
      awake: 'The Elder of the Wood is awake',
      finale: function (n) { return 'You and ' + n + ' turned the beam to every lantern you needed and woke the Elder of the Wood. '; },
      back: function (n) { return 'A second road of black stone has risen in the west. It leads to Lantern Wood, where ' + n + ' can try a new breath: Beam.'; }
    },
    {
      flag: 'scale', tint: 0xffd27a, glow: 0xffe08a,
      hello: function (n) { return 'Saffron Sands! ' + n + ' puffs at a pebble, and it swells to twice its size. Another puff and it is small again. Its Scale breath is awake. Blue lights mark the tile courts.'; }, helloFor: 11,
      first: 'Follow the blue light to a tile court', next: ' scales in Saffron Sands. Find the next court', wake: 'Lay the Great Court to wake the Elder of the Sands',
      elder: 'Elder of the Sands', from: ' from Saffron Sands', asleep: 'The Elder of the Sands, fast asleep in the last of the sun. ',
      four: function (n) { return 'Four scales from Saffron Sands! ' + n + ' feels strong enough to wake the Elder of the Sands. Climb the Sun Stair to the Great Court.'; },
      great: 'The Great Court is whole.',
      says: 'Well measured, small ones. Every pattern kept its mix. Saffron Sands is yours to roam',
      awake: 'The Elder of the Sands is awake',
      finale: function (n) { return 'You and ' + n + ' grew and shrank every pattern you needed, kept every mix, and woke the Elder of the Sands. '; },
      back: function (n) { return 'A third road leads on from the far shore of Lantern Wood to Saffron Sands, where ' + n + ' can try a new breath: Scale.'; }
    },
    {
      flag: 'balance', tint: 0xb0ffd0, glow: 0xf0a8ff,
      hello: function (n) { return 'Jade Jungle! ' + n + ' lands on one end of a fallen branch, and with a puff of its breath both ends hang level. Its Balance breath is awake. Blue lights mark the balances.'; }, helloFor: 11,
      first: 'Follow the blue light to a balance', next: ' scales in Jade Jungle. Find the next balance', wake: 'Weigh the pods of the Great Balance to wake the Elder of the Jungle',
      elder: 'Elder of the Jungle', from: ' from Jade Jungle', asleep: 'The Elder of the Jungle, fast asleep among the orchids. ',
      four: function (n) { return 'Four scales from Jade Jungle! ' + n + ' feels strong enough to wake the Elder of the Jungle. Climb Canopy Hill to the Great Balance.'; },
      great: 'The Great Balance is in flower.',
      says: 'Well weighed, small ones. What you took from one pan, you took from the other. Jade Jungle is yours to roam',
      awake: 'The Elder of the Jungle is awake',
      finale: function (n) { return 'You and ' + n + ' kept every balance level, found what every pod weighs, and woke the Elder of the Jungle. '; },
      back: function (n) { return 'A fourth road leads on from the far shore of Saffron Sands to Jade Jungle, where ' + n + ' can try a new breath: Balance.'; }
    },
    {
      flag: 'frost', tint: 0xcfefff, glow: 0xa8e4ff,
      hello: function (n) { return 'Frostfell! ' + n + ' breathes out, and its breath freezes into ten tiny beads of ice, all in a row. Its Frost breath is awake. Blue lights mark the ice dens.'; }, helloFor: 11,
      first: 'Follow the blue light to an ice den', next: ' scales in Frostfell. Find the next den', wake: 'Wake the Elder of the Frost on the spire in the frozen lagoon',
      elder: 'Elder of the Frost', from: ' from Frostfell', asleep: 'The Elder of the Frost, fast asleep under a coat of rime. ',
      four: function (n) { return 'Four scales from Frostfell! ' + n + ' feels strong enough to wake the Elder of the Frost. Head for the rim of the frozen lagoon.'; },
      great: 'The causeway is whole.',
      says: 'Well counted, small ones. Every tenth is in its place. Frostfell is yours to roam',
      awake: 'The Elder of the Frost is awake',
      finale: function (n) { return 'You and ' + n + ' cut and froze every piece of ice you needed, tenth by tenth, and woke the Elder of the Frost. '; },
      back: function (n) { return 'A fifth road leads on from the far shore of Cinder Isle to Frostfell, where ' + n + ' can try a new breath: Frost.'; }
    },
    {
      flag: 'leap', tint: 0xbcd4ff, glow: 0x8fb8ff,
      hello: function (n) { return 'Longstrand! ' + n + ' crouches, springs, and lands ten paces down the sand without one beat of its wings. Its Leap breath is awake. Blue lights mark the piers.'; }, helloFor: 11,
      first: 'Follow the blue light to a pier', next: ' scales in Longstrand. Find the next pier', wake: 'Light the Great Pier to wake the Elder of the Tides',
      elder: 'Elder of the Tides', from: ' from Longstrand', asleep: 'The Elder of the Tides, fast asleep to the sound of the sea. ',
      four: function (n) { return 'Four scales from Longstrand! ' + n + ' feels strong enough to wake the Elder of the Tides. Climb the High Dune to the Great Pier.'; },
      great: 'The Great Pier is alight.',
      says: 'Well leapt, small ones. What goes forward can come back again, as the tide does, and you knew where every leap would land. Longstrand is yours to roam',
      awake: 'The Elder of the Tides is awake',
      finale: function (n) { return 'You and ' + n + ' leapt to every lantern you needed, forward and back, and woke the Elder of the Tides. '; },
      back: function (n) { return 'A sixth road leads on from the far shore of Jade Jungle to Longstrand, where ' + n + ' can try a new breath: Leap.'; },
      use: { great: 'Light the lanterns of the Great Pier', begin: 'Leap to the lanterns of ', on: 'Go on leaping at ', done: 'Every lantern on the pier is alight' }
    },
    {
      flag: 'sow', tint: 0xd0f070, glow: 0xe8ff9a,
      hello: function (n) { return 'Patchwork Downs! ' + n + ' sneezes over a bare patch of earth, and a neat square of green shoots comes up where the sneeze landed. Its Sow breath is awake. Blue lights mark the fields.'; }, helloFor: 11,
      first: 'Follow the blue light to a field', next: ' scales on Patchwork Downs. Find the next field', wake: 'Sow the Great Field to wake the Elder of the Fields',
      elder: 'Elder of the Fields', from: ' from Patchwork Downs', asleep: 'The Elder of the Fields, fast asleep with its chin on its claws. ',
      four: function (n) { return 'Four scales from Patchwork Downs! ' + n + ' feels strong enough to wake the Elder of the Fields. Climb Furrow Hill to the Great Field.'; },
      great: 'The Great Field is in flower.',
      says: 'Well sown, small ones. You counted what lies inside a plot, and you walked all the way round it, and you never took the one for the other. Patchwork Downs is yours to roam',
      awake: 'The Elder of the Fields is awake',
      finale: function (n) { return 'You and ' + n + ' set out and sowed every plot you needed, bed by bed and fence by fence, and woke the Elder of the Fields. '; },
      back: function (n) { return 'A seventh road leads on from the far shore of Longstrand to Patchwork Downs, where ' + n + ' can try a new breath: Sow.'; },
      use: { great: 'Sow the Great Field', begin: 'Sow the plots of ', on: 'Go on sowing at ', done: 'The field is in flower' }
    },
    {
      flag: 'stack', tint: 0xc8a8f0, glow: 0xe6dcff,
      hello: function (n) { return 'Cairn Moor! ' + n + ' snorts at a heap of flat stones, and one of them lifts into the air and settles on top of another. Its Stack breath is awake. Blue lights mark the rows of cairns.'; }, helloFor: 11,
      first: 'Follow the blue light to a row of cairns', next: ' scales on Cairn Moor. Find the next row of cairns', wake: 'Pass the three trials of the Great Cairns to wake the Elder of the Stones',
      elder: 'Elder of the Stones', from: ' from Cairn Moor', asleep: 'The Elder of the Stones, fast asleep and as grey as the rock it lies on. ',
      four: function (n) { return 'Four scales from Cairn Moor! ' + n + ' feels strong enough to wake the Elder of the Stones. Climb Beacon Hill to the Great Cairns.'; },
      great: 'The Great Cairns have their capstones.',
      says: 'Well stacked, small ones. You let the stones do the counting, you shared them out until every cairn had the same, and you found the one in the middle. Cairn Moor is yours to roam',
      awake: 'The Elder of the Stones is awake',
      finale: function (n) { return 'You and ' + n + ' built, read, levelled and put in order every row of cairns you needed, and woke the Elder of the Stones. '; },
      back: function (n) { return 'An eighth road leads on from the far shore of Patchwork Downs to Cairn Moor, where ' + n + ' can try a new breath: Stack.'; },
      use: { great: 'Take the trials of the Great Cairns', begin: 'Stack the stones of ', on: 'Go on stacking at ', done: 'Every cairn has its capstone' }
    }
  ];
  H.ISLE_SAY = SAY;
  (H.ISLE_TEXT || []).forEach(function (t, i) { var s = SAY[i] || {}, k; for (k in s) if (t[k] == null) t[k] = s[k]; });
  /* The names under which saved games note which breaths are awake. */
  H.BREATHS = (H.ISLE_TEXT || []).map(function (t) { return t.flag; }).filter(Boolean);
})(typeof window !== 'undefined' ? window : globalThis);
