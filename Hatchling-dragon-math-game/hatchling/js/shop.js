/* The traders' stalls: what sparks can buy, and how the child and the hatchling wear it.

   Everything sold is for show or for fun. Nothing makes the math easier: hints stay free, and powers
   and stamina are earned by scales. Sparks are the only money, every price is on its label, and
   anything can be tried before it is bought. Things for the nest are sold here too; nest.js builds them.

   The first part of this file is plain data and rules, so it can be checked without a browser. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {}, THREE = root.THREE;

  /* The kinds of thing on sale, with the words their buttons use. */
  var KINDS = [
    { id: 'clothes', name: 'Clothes for you', tryIt: 'Try on', on: 'Wear', off: 'Take off' },
    { id: 'glider', name: 'Glider leaves', tryIt: 'Try', on: 'Use', off: 'Put away' },
    { id: 'dragon', name: 'For your dragon', tryIt: 'Try on', on: 'Wear', off: 'Take off' },
    { id: 'fire', name: 'Dragon fire', tryIt: 'Try', on: 'Use', off: 'Put out' },
    { id: 'familiar', name: 'Familiars', tryIt: 'Meet', on: 'Bring along', off: 'Send home' },
    { id: 'nest', name: 'For the nest', tryIt: 'Look', on: 'Put out', off: 'Pack away' }
  ];

  /* slot: only one thing is worn in each slot at a time.
     at: which isle's stall sells it (0 Meadow Isle, 1 Cinder Isle, 2 Lantern Wood, 3 Saffron Sands, 4 Jade Jungle, 5 Frostfell, 6 Longstrand, 7 Patchwork Downs, 8 Cairn Moor, null every stall).
     hex: the colour of its swatch, and of the thing itself where it is one colour. */
  var STOCK = [
    { id: 'cloak-green', kind: 'clothes', slot: 'cloak', name: 'Meadow cloak', note: 'Green as the long grass.', price: 5, at: 0, hex: 0x5fa64c },
    { id: 'cloak-blue', kind: 'clothes', slot: 'cloak', name: 'Sea cloak', note: 'Blue as the lagoon.', price: 6, at: 0, hex: 0x3f86c8 },
    { id: 'cloak-red', kind: 'clothes', slot: 'cloak', name: 'Ember cloak', note: 'Red as hot coals.', price: 6, at: 1, hex: 0xc8452e },
    { id: 'hat-straw', kind: 'clothes', slot: 'hat', name: 'Straw explorer hat', note: 'A wide brim for long walks.', price: 15, at: 0, hex: 0xe6cf8a },
    { id: 'hat-blossom', kind: 'clothes', slot: 'hat', name: 'Blossom crown', note: 'Woven in the blossom grove.', price: 15, at: 0, hex: 0xff8fb8 },
    { id: 'hat-goggles', kind: 'clothes', slot: 'hat', name: 'Basalt goggles', note: 'Smoked glass, for looking at lava.', price: 18, at: 1, hex: 0x4a4652 },
    { id: 'leaf-maple', kind: 'glider', slot: 'glider', name: 'Maple leaf', note: 'From the autumn grove. It glides just the same.', price: 12, at: 0, hex: 0xe5803a },
    { id: 'leaf-crystal', kind: 'glider', slot: 'glider', name: 'Crystal wing', note: 'Thin as glass. It glides just the same.', price: 18, at: 1, hex: 0x9ff3ff },
    { id: 'scarf', kind: 'dragon', slot: 'neck', name: 'Neck scarf', note: 'Keeps a small dragon warm.', price: 10, at: 0, hex: 0xd94a4a },
    { id: 'bell', kind: 'dragon', slot: 'neck', name: 'Bell collar', note: 'Tinkles when your dragon flies.', price: 18, at: 0, hex: 0xe2c27a },
    { id: 'ribbon', kind: 'dragon', slot: 'tail', name: 'Tail ribbon', note: 'A bow for the spade tail.', price: 8, at: 0, hex: 0xff7fb0 },
    { id: 'rings', kind: 'dragon', slot: 'horns', name: 'Horn rings', note: 'Polished brass, one for each horn.', price: 10, at: 1, hex: 0xd9a84a },
    { id: 'saddle', kind: 'dragon', slot: 'back', name: 'Saddle', note: 'For the day your dragon is big enough to ride.', price: 22, at: 1, hex: 0x8a5a36 },
    { id: 'fire-teal', kind: 'fire', slot: 'fire', name: 'Teal fire', note: 'A cool sea-green glow.', price: 12, at: 0, hex: 0x3de0c8 },
    { id: 'fire-violet', kind: 'fire', slot: 'fire', name: 'Violet fire', note: 'The colour of Cinder crystals.', price: 12, at: 1, hex: 0xa06aff },
    { id: 'bug', kind: 'familiar', slot: 'familiar', name: 'Lantern-bug', note: 'Circles your head and lights the ground around you.', price: 35, at: 0, hex: 0xffe27a },
    { id: 'newt', kind: 'familiar', slot: 'familiar', name: 'Cinder salamander', note: 'Scampers after you, warm as a coal. It even swims in lava.', price: 40, at: 1, hex: 0xff7a2a },
    /* Sold in Lantern Wood. Things are listed by kind in the shop, so these can stand here without looking out of place. */
    { id: 'cloak-fern', kind: 'clothes', slot: 'cloak', name: 'Fern cloak', note: 'Green-blue, like the shade under the great trees.', price: 8, at: 2, hex: 0x2f9a8a },
    { id: 'hat-acorn', kind: 'clothes', slot: 'hat', name: 'Acorn cap', note: 'The cup of a giant acorn, stalk and all.', price: 16, at: 2, hex: 0x8a5a36 },
    { id: 'leaf-seed', kind: 'glider', slot: 'glider', name: 'Winged seed', note: 'A sycamore seed as long as you are. It glides just the same.', price: 18, at: 2, hex: 0xc9a86a },
    { id: 'tail-lantern', kind: 'dragon', slot: 'tail', name: 'Tail lantern', note: 'A tiny lantern that swings from the tip of the tail.', price: 14, at: 2, hex: 0xffe08a },
    { id: 'fire-moon', kind: 'fire', slot: 'fire', name: 'Moon fire', note: 'Pale silver, like the beam of a lantern ring.', price: 14, at: 2, hex: 0xcfe0ff },
    { id: 'owl', kind: 'familiar', slot: 'familiar', name: 'Wood owl', note: 'Glides at your shoulder on quiet wings. It can turn its head three quarters of a full turn.', price: 45, at: 2, hex: 0xb08a5a },
    /* Sold in Saffron Sands. */
    { id: 'cloak-indigo', kind: 'clothes', slot: 'cloak', name: 'Indigo cloak', note: 'Deep blue, from the dye pots of Longshadow.', price: 8, at: 3, hex: 0x3f4fae },
    { id: 'hat-wrap', kind: 'clothes', slot: 'hat', name: 'Desert head cloth', note: 'Wound round and round against the sand.', price: 16, at: 3, hex: 0xf4ead2 },
    { id: 'leaf-palm', kind: 'glider', slot: 'glider', name: 'Palm frond', note: 'Long and green. It glides just the same.', price: 18, at: 3, hex: 0x5fa04e },
    { id: 'beads', kind: 'dragon', slot: 'neck', name: 'Sky beads', note: 'A string of blue beads from the tile makers.', price: 14, at: 3, hex: 0x4fb8d6 },
    { id: 'fire-gold', kind: 'fire', slot: 'fire', name: 'Sun fire', note: 'Bright gold, like the sun tiles of the courts.', price: 14, at: 3, hex: 0xffd24a },
    { id: 'fox', kind: 'familiar', slot: 'familiar', name: 'Sand fox', note: 'Trots at your heels on soft paws, and turns its big ears to every sound.', price: 45, at: 3, hex: 0xe6b877 },
    /* Sold in Jade Jungle. */
    { id: 'cloak-orchid', kind: 'clothes', slot: 'cloak', name: 'Orchid cloak', note: 'Pink as the orchids of Levelbough.', price: 8, at: 4, hex: 0xd070c8 },
    { id: 'hat-feather', kind: 'clothes', slot: 'hat', name: 'Feather crown', note: 'Three bright feathers that the parrots let fall.', price: 16, at: 4, hex: 0xe0503a },
    { id: 'leaf-wing', kind: 'glider', slot: 'glider', name: 'Parrot wing', note: 'Feathers of red, gold and blue. It glides just the same.', price: 20, at: 4, hex: 0x2f9ad0 },
    { id: 'garland', kind: 'dragon', slot: 'neck', name: 'Flower garland', note: 'Jungle flowers on a vine, for a dragon\'s neck.', price: 14, at: 4, hex: 0xff8fb0 },
    { id: 'fire-jade', kind: 'fire', slot: 'fire', name: 'Jade fire', note: 'Green as a pod in the sun.', price: 14, at: 4, hex: 0x4fe08a },
    { id: 'frog', kind: 'familiar', slot: 'familiar', name: 'Tree frog', note: 'Hops along behind you, and puffs out its throat when it sits still.', price: 45, at: 4, hex: 0x5fd06a },
    /* Frostfell's wares. */
    { id: 'cloak-frost', kind: 'clothes', slot: 'cloak', name: 'Snow cloak', note: 'White as the drifts of Frostfell.', price: 8, at: 5, hex: 0xeef4f8 },
    { id: 'hat-fur', kind: 'clothes', slot: 'hat', name: 'Fur cap', note: 'Soft and warm, with a blue bobble on top.', price: 16, at: 5, hex: 0xf4f8fb },
    { id: 'leaf-snow', kind: 'glider', slot: 'glider', name: 'Snowflake', note: 'Six arms of ice, every one like the others. It glides just the same.', price: 20, at: 5, hex: 0xbfeaff },
    { id: 'icicles', kind: 'dragon', slot: 'neck', name: 'Icicle collar', note: 'Ten small icicles that never melt, for a dragon\'s neck.', price: 14, at: 5, hex: 0x9fdcff },
    { id: 'fire-frost', kind: 'fire', slot: 'fire', name: 'Frost fire', note: 'Pale blue, like light through ice.', price: 14, at: 5, hex: 0xa8e4ff },
    { id: 'hare', kind: 'familiar', slot: 'familiar', name: 'Snow hare', note: 'Hops along behind you, and sits up tall to look about when you stop.', price: 45, at: 5, hex: 0xf4f8fb },
    /* Longstrand's wares. */
    { id: 'cloak-tide', kind: 'clothes', slot: 'cloak', name: 'Tide cloak', note: 'Blue-green, like shallow water over sand.', price: 8, at: 6, hex: 0x3fa8a8 },
    { id: 'hat-fisher', kind: 'clothes', slot: 'hat', name: 'Fisher\'s hat', note: 'Yellow and waxed, with a brim that is longest at the back, to keep the rain off your neck.', price: 18, at: 6, hex: 0xf2c230 },
    { id: 'leaf-sail', kind: 'glider', slot: 'glider', name: 'Patched sail', note: 'A small sail on two crossed spars, with 3 patches sewn on. It glides just the same.', price: 24, at: 6, hex: 0xf0e6d0 },
    { id: 'shells', kind: 'dragon', slot: 'neck', name: 'Shell collar', note: 'Seven shells on a cord, for a dragon\'s neck: 3 pink ones and 4 white.', price: 16, at: 6, hex: 0xffd9d0 },
    { id: 'fire-pink', kind: 'fire', slot: 'fire', name: 'Sea-pink fire', note: 'Pink as the flowers on the dunes.', price: 16, at: 6, hex: 0xff8fb0 },
    { id: 'crab', kind: 'familiar', slot: 'familiar', name: 'Hermit crab', note: 'Scuttles along sideways beside you, and when you stop it counts: three steps on, one step back.', price: 50, at: 6, hex: 0xe8794a },
    /* The wares of Patchwork Downs. */
    { id: 'cloak-lavender', kind: 'clothes', slot: 'cloak', name: 'Lavender cloak', note: 'Purple as the lavender fields in flower.', price: 8, at: 7, hex: 0xa98fe0 },
    { id: 'hat-harvest', kind: 'clothes', slot: 'hat', name: 'Harvest hat', note: 'Plaited straw with three poppies in the band, for long days in the fields.', price: 18, at: 7, hex: 0xe6cf6a },
    { id: 'leaf-kite', kind: 'glider', slot: 'glider', name: 'Quilt kite', note: 'A kite of 4 rows of 4 squares, with three bows on its tail. It glides just the same.', price: 24, at: 7, hex: 0x7fa9d9 },
    { id: 'daisies', kind: 'dragon', slot: 'neck', name: 'Daisy chain', note: 'Twelve daisies linked in a ring, for a dragon\'s neck.', price: 16, at: 7, hex: 0xfff6e0 },
    { id: 'fire-poppy', kind: 'fire', slot: 'fire', name: 'Poppy fire', note: 'Red as the poppies along the edges of the fields.', price: 16, at: 7, hex: 0xe8483a },
    { id: 'lamb', kind: 'familiar', slot: 'familiar', name: 'Lamb', note: 'Trots along behind you, and when you stop it skips once round a little square: four sides, all the same.', price: 50, at: 7, hex: 0xf6f2e6 },
    /* The wares of Cairn Moor. */
    { id: 'cloak-heather', kind: 'clothes', slot: 'cloak', name: 'Heather cloak', note: 'Purple-brown, like the moor at the end of summer.', price: 8, at: 8, hex: 0x8a4f86 },
    { id: 'hat-tweed', kind: 'clothes', slot: 'hat', name: 'Tweed cap', note: 'A flat cap of moor tweed, with two grouse feathers tucked in the band.', price: 18, at: 8, hex: 0x7a7250 },
    { id: 'leaf-tally', kind: 'glider', slot: 'glider', name: 'Tally kite', note: 'A slate kite chalked with a tally: two gates of five and two strokes more, which makes 12. It glides just the same.', price: 24, at: 8, hex: 0x5a6070 },
    { id: 'pebbles', kind: 'dragon', slot: 'neck', name: 'Pebble string', note: 'Nine moor pebbles on a cord, in order from the smallest to the biggest. The fifth is the middle one.', price: 16, at: 8, hex: 0xb0b2ba },
    { id: 'fire-tarn', kind: 'fire', slot: 'fire', name: 'Tarn fire', note: 'Deep blue, like a moor pool on a clear evening.', price: 16, at: 8, hex: 0x5a7aff },
    { id: 'calf', kind: 'familiar', slot: 'familiar', name: 'Shaggy calf', note: 'Ambles along behind you with its fringe over its eyes. When you stop it counts like a tally: four stamps of a hoof, and a little jump for five.', price: 50, at: 8, hex: 0xb8743c },
    { id: 'moth', kind: 'familiar', slot: 'familiar', name: 'Spark-moth', note: 'Flies towards the nearest spark you have not found, and dances when you catch it.', price: 80, at: null, hex: 0xffd24a, perk: true },
    /* For the nest on Meadow Isle's beach, where every game begins. Each thing stands in a place of its own there,
       so each has a slot of its own and all of them can be out at once. */
    { id: 'nest-lanterns', kind: 'nest', slot: 'nest-lights', name: 'String of lanterns', note: 'Paper lanterns on a line, to light the nest.', price: 14, at: 0, hex: 0xffc060 },
    { id: 'nest-banner', kind: 'nest', slot: 'nest-banner', name: 'Name banner', note: 'A tall banner with your hatchling\'s name on it.', price: 10, at: 0, hex: 0x2f5fa8 },
    { id: 'nest-perch', kind: 'nest', slot: 'nest-perch', name: 'Dragon perch', note: 'Driftwood from the beach. Your dragon rests on it when you are home.', price: 22, at: 0, hex: 0xb89a74 },
    { id: 'nest-shelf', kind: 'nest', slot: 'nest-shelf', name: 'Scale shelf', note: 'Shows every scale you have earned, isle by isle, and every Elder you have woken.', price: 28, at: 0, hex: 0xffd24a },
    { id: 'nest-bowl', kind: 'nest', slot: 'nest-fire', name: 'Fire bowl', note: 'A bowl of black stone. It burns in the colour of your dragon\'s fire.', price: 18, at: 1, hex: 0x4a4652 },
    { id: 'nest-vane', kind: 'nest', slot: 'nest-vane', name: 'Weather vane', note: 'A dragon on a pole, from Windrose. It turns an eighth of a turn at a time.', price: 14, at: 2, hex: 0x2fa07a },
    { id: 'nest-rug', kind: 'nest', slot: 'nest-rug', name: 'Court rug', note: 'Woven like a tile court: 2 sky squares for every 3 sun squares.', price: 14, at: 3, hex: 0x4fb8d6 },
    { id: 'nest-orchids', kind: 'nest', slot: 'nest-flowers', name: 'Orchid pots', note: 'Three pots of jungle orchids that do not mind the sea wind.', price: 12, at: 4, hex: 0xd070c8 },
    { id: 'nest-icelamp', kind: 'nest', slot: 'nest-ice', name: 'Ice lantern', note: 'A block of clear ice with a light frozen inside it. It never melts.', price: 20, at: 5, hex: 0xbfeaff },
    { id: 'nest-castle', kind: 'nest', slot: 'nest-castle', name: 'Sandcastle', note: 'Four towers, a gate and a flag. The tide never comes this far up the beach.', price: 26, at: 6, hex: 0xe6d3a0 },
    { id: 'nest-scarecrow', kind: 'nest', slot: 'nest-scarecrow', name: 'Scarecrow', note: 'A straw scarecrow in a patched coat, from Hurdlewick. It keeps the gulls off the nest.', price: 26, at: 7, hex: 0xe0b04a },
    { id: 'nest-cairn', kind: 'nest', slot: 'nest-cairn', name: 'Little cairn', note: 'Seven flat stones from Cairn Moor, the biggest at the bottom, with a white pebble on the top.', price: 28, at: 8, hex: 0x9a9ca4 }
  ];
  var byId = {};
  STOCK.forEach(function (it) { byId[it.id] = it; });

  /* What the hatchling's fire looks like: the glow in its chest, the light it throws, and the sparks it trails and snorts.
     The light of a coloured fire is kept pale, so that it tints the ground without dulling the hatchling's own colours. */
  var FIRE = {
    none: { halo: 0xff8a3d, light: 0xff9a4a, trail: 0xff9a4a, glow: 0.5 },
    'fire-teal': { halo: 0x3de0c8, light: 0xc4f0e2, trail: 0x6af0dc, glow: 0.8 },
    'fire-violet': { halo: 0xa06aff, light: 0xe0d2ff, trail: 0xc090ff, glow: 0.8 },
    'fire-moon': { halo: 0xbcd4ff, light: 0xe6eeff, trail: 0xd4e2ff, glow: 0.8 },
    'fire-gold': { halo: 0xffd24a, light: 0xfff0c4, trail: 0xffe07a, glow: 0.8 },
    'fire-jade': { halo: 0x4fe08a, light: 0xd0f8dc, trail: 0x7af0a0, glow: 0.8 },
    'fire-frost': { halo: 0xa8e4ff, light: 0xe6f8ff, trail: 0xbfeaff, glow: 0.8 },
    'fire-pink': { halo: 0xff8fb0, light: 0xffe0ea, trail: 0xffa8c4, glow: 0.8 },
    'fire-poppy': { halo: 0xff5040, light: 0xffe2da, trail: 0xff8a76, glow: 0.8 },
    'fire-tarn': { halo: 0x5a7aff, light: 0xdde4ff, trail: 0x8aa0ff, glow: 0.8 }
  };

  var shop = H.shop = { KINDS: KINDS, STOCK: STOCK, byId: byId, FIRE: FIRE, open: false, stall: null, atNest: false, wide: true, fx: 0, fz: 1 };

  /* ---------- the rules of buying: no drawing, no page ---------- */
  shop.fresh = function () { return { spent: 0, owned: {}, worn: {} }; };
  /* Make a saved shop safe to use. An older save has none, and a name the game no longer knows must never break it. */
  shop.mend = function (s) {
    var out = shop.fresh(), k;
    if (!s || typeof s !== 'object') return out;
    if (typeof s.spent === 'number' && s.spent > 0) out.spent = Math.floor(s.spent);
    for (k in (s.owned || {})) if (byId[k] && s.owned[k]) out.owned[k] = true;
    for (k in (s.worn || {})) if (byId[s.worn[k]] && byId[s.worn[k]].slot === k && out.owned[s.worn[k]]) out.worn[k] = s.worn[k];
    return out;
  };
  shop.soldAt = function (it, isle) { return it.at == null || it.at === isle; };
  /* An isle's name with the little word that goes before it: "on Meadow Isle", "in Lantern Wood", "on Patchwork Downs", "on Cairn Moor". */
  shop.where = function (isle) { var name = H.ISLE_TEXT[isle].name; return (/ (Isle|Downs|Moor)$/.test(name) ? 'on ' : 'in ') + name; };
  /* '' when the thing can be bought here and now, else the reason it cannot. */
  shop.whyNot = function (st, id, isle, purse) {
    var it = byId[id];
    if (!it) return 'unknown';
    if (st.owned[id]) return 'owned';
    if (isle == null || !shop.soldAt(it, isle)) return 'elsewhere';
    return purse >= it.price ? '' : 'poor';
  };
  /* Buy it and put it on. */
  shop.buy = function (st, id, isle, purse) {
    if (shop.whyNot(st, id, isle, purse)) return false;
    st.owned[id] = true;
    st.spent += byId[id].price;
    st.worn[byId[id].slot] = id;
    return true;
  };
  /* Put on something already owned, or take it off again. */
  shop.toggle = function (st, id) {
    var it = byId[id];
    if (!it || !st.owned[id]) return false;
    if (st.worn[it.slot] === id) delete st.worn[it.slot]; else st.worn[it.slot] = id;
    return true;
  };

  /* ---------- what a game has earned ---------- */
  /* Sparks are earned four ways: one for each spark found lying about, up to ten at each den by the scale it won,
     two for each wonder a villager has told, and twenty-five as the gift of each Elder woken. The last two were added
     when the shop had grown far past what the first two could ever pay for. They are counted from what a saved game
     already holds, so a game saved before they existed is paid for the wonders it has heard and the Elders it has woken. */
  shop.EARN = { wonder: 2, elder: 25, rules: 2 };            // rules: which telling of these rules a saved game has been given
  shop.earned = function (game) {
    var folk = game.folk || {}, awake = Array.isArray(game.awake) ? game.awake.slice(0, H.ISLE_TEXT.length) : [];
    return (Array.isArray(game.sparks) ? game.sparks.length : 0) + (game.bonus > 0 ? game.bonus : 0) +
      shop.EARN.wonder * (Array.isArray(folk.wonders) ? folk.wonders.length : 0) + shop.EARN.elder * awake.filter(Boolean).length;
  };
  /* How much of that came from wonders and Elders: what an older game finds it has gained. */
  shop.gifts = function (game) { return shop.earned(game) - shop.earned({ sparks: game.sparks, bonus: game.bonus }); };

  /* ---------- the nest: what its things show ---------- */
  /* How many things for the nest have been bought. */
  shop.nestOwned = function (st) { return STOCK.filter(function (it) { return it.kind === 'nest' && st.owned[it.id]; }).length; };
  /* What the scale shelf shows: for each isle, the scale earned at each of its five dens, and whether its Elder is awake. */
  shop.shelf = function (game) {
    return H.ISLE_TEXT.map(function (t, isle) {
      return {
        isle: isle, name: t.name, awake: !!(game.awake && game.awake[isle]),
        medals: H.densOn(isle, 'den').map(function (d) { var ds = game.dens && game.dens[d.id]; return (ds && ds.medal) || null; })
      };
    });
  };
  /* How the shelf's rows are set out. Up to eight rows stand one under another. More than that, and the shelf is built
     wider, with two bays side by side: the rows go down the left bay first, then down the right.
       bays: 1 or 2. per: how many rows a bay holds. step: metres from one row down to the next.
       half: half the width of the board. fx: how far apart the things in a row stand, 1 being as on a shelf of five rows.
       size: how big a scale is drawn, 1 being full size. No scale touches the one beside it or the row below. */
  shop.shelfPlan = function (rows) {
    var bays = rows > 8 ? 2 : 1, per = Math.ceil(rows / bays), step = per <= 5 ? 0.31 : 1.5 / (per - 1), fx = bays > 1 ? 0.74 : 1;
    return { rows: rows, bays: bays, per: per, step: step, fx: fx, half: bays > 1 ? 1.7 : 1.1, size: Math.min(1, fx, step / 0.31 + 0.08) };
  };
  /* Where a row stands on the shelf: the middle of its bay, and how high its little plank is. */
  shop.shelfRow = function (plan, r) {
    return { x: plan.bays > 1 ? (r < plan.per ? -0.86 : 0.86) : 0, y: 1.86 - (r % plan.per) * plan.step };
  };
  /* Make a saved way back from the nest safe to use: a spot on the map and a way to face, or nothing. */
  shop.mendAway = function (a) {
    var row = H.W.ROW, west = row[0].cx - 110, east = row[row.length - 1].cx + 110;      // from the far shore of the westmost isle to the far shore of the eastmost
    if (!a || typeof a.x !== 'number' || typeof a.z !== 'number' || !(a.x > west && a.x < east && Math.abs(a.z) < 112)) return null;
    return { x: a.x, z: a.z, f: typeof a.f === 'number' && isFinite(a.f) ? a.f : Math.PI };
  };
  /* The rug is woven like a court of Saffron Sands: in every row of 5 squares, 2 are sky and 3 are sun,
     and each row begins two squares further along than the one before. */
  shop.RUG = { cols: 5, rows: 4 };
  shop.rugSky = function (col, row) { return (col + row * 2) % shop.RUG.cols < 2; };

  /* ---------- everything below needs the 3D world and the page ---------- */
  var wear = H.wear = { look: {} };
  var things = {};            // the 3D object for each thing that has one
  var trying = {};            // slot -> id of something being tried on, not yet bought
  var bug, bugWings, bugLight, newt, newtParts, moth, mothWings, fox, foxParts, frog, frogParts, frogHop = 0, hare, hareParts, hareHop = 0, owl, owlParts, owlStep = 0, owlT = 3;
  var crab, crabParts, crabRun = false, crabStep = 0, crabT = 0.6;
  var lamb, lambParts, lambLap = 0, lambT = 2.5, lambHome = null;
  var calf, calfParts, calfCount = 0, calfT = 2.5;
  var mothGoal = null, mothT = 0, twirl = 0, leafUntil = 0, bellT = 0, lastDragon = null, nowT = 0;
  var $ = function (id) { return document.getElementById(id); };

  function mesh(geo, mat, x, y, z, parent) { var m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  function box(w, h, d, mat, x, y, z, parent) { return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent); }
  function ball(r, mat, x, y, z, parent) { return mesh(new THREE.SphereGeometry(r, 10, 8), mat, x, y, z, parent); }
  function ring(R, tube, mat, x, y, z, parent) { return mesh(new THREE.TorusGeometry(R, tube, 6, 18), mat, x, y, z, parent); }
  function cone(r, h, seg, mat, x, y, z, parent) { return mesh(new THREE.ConeGeometry(r, h, seg), mat, x, y, z, parent); }
  function glowMat(hex, extra) {
    var o = { color: hex }, k;
    if (extra) for (k in extra) o[k] = extra[k];
    return new THREE.MeshBasicMaterial(o);
  }
  function thing(id, parent) {
    var g = new THREE.Group();
    g.visible = false;
    parent.add(g);
    things[id] = g;
    return g;
  }
  /* A flat shape from corner points, three numbers to a corner, three corners to a face. */
  function panel(pts, mat, parent) {
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
    geo.computeVertexNormals();
    var m = new THREE.Mesh(geo, mat);
    parent.add(m);
    return m;
  }

  /* ---------- hats (they sit on a point in the middle of the child's head) ---------- */
  function buildHats() {
    var flat = H.flatMat, head = H.player.parts.hat, g, i, a;
    g = thing('hat-straw', head);
    g.rotation.x = -0.14;
    mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.03, 16), flat(0xe6cf8a), 0, 0.15, 0, g);
    mesh(new THREE.CylinderGeometry(0.17, 0.215, 0.15, 14), flat(0xdcc27a), 0, 0.235, 0, g);
    mesh(new THREE.CylinderGeometry(0.218, 0.218, 0.045, 14), flat(0xb5523a), 0, 0.185, 0, g);

    g = thing('hat-blossom', head);
    ring(0.208, 0.022, flat(0x4f8a4a), 0, 0.1, 0, g).rotation.x = Math.PI / 2;
    for (i = 0; i < 9; i++) {
      a = i / 9 * H.TAU;
      ball(0.052, flat([0xff8fb8, 0xffffff, 0xffd84d][i % 3]), Math.cos(a) * 0.215, 0.115, Math.sin(a) * 0.215, g);
    }

    g = thing('hat-goggles', head);            // worn pushed up on the forehead, so the eyes still show
    ring(0.212, 0.02, flat(0x3a2a22), 0, 0.105, 0, g).rotation.x = Math.PI / 2;
    [-1, 1].forEach(function (s) {
      var rim = mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.05, 12), flat(0xb08a3c), s * 0.08, 0.105, 0.178, g);
      var glass = mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.06, 12), flat(0x2c3a4a), s * 0.08, 0.105, 0.182, g);
      rim.rotation.x = glass.rotation.x = Math.PI / 2;
    });

    g = thing('hat-wrap', head);               // a cloth wound round the head, with its end hanging down behind
    mesh(new THREE.SphereGeometry(0.245, 12, 8), flat(0xf4ead2), 0, 0.15, -0.01, g).scale.set(1.08, 0.6, 1.08);
    ring(0.228, 0.03, flat(0xd9c9a8), 0, 0.1, 0, g).rotation.x = Math.PI / 2;
    box(0.11, 0.3, 0.04, flat(0xf4ead2), 0.09, -0.04, -0.24, g).rotation.x = 0.22;
    ball(0.035, flat(0x3f9a94), 0, 0.17, 0.25, g);

    g = thing('hat-feather', head);            // a woven band, with three feathers standing at the back
    ring(0.212, 0.024, flat(0x8a6a40), 0, 0.1, 0, g).rotation.x = Math.PI / 2;
    [[-0.1, 0xe0503a, -0.3], [0, 0xffd24a, 0], [0.1, 0x2f9ad0, 0.3]].forEach(function (f) {
      var q = cone(0.05, 0.36, 4, flat(f[1]), f[0], 0.3, -0.2, g);
      q.scale.set(1, 1, 0.3); q.rotation.set(-0.25, 0, -f[2]);
    });
    ball(0.03, flat(0xfff0cf), 0, 0.11, -0.215, g);

    g = thing('hat-acorn', head);              // the cup of an acorn: a ridged dome, a rim, and the stalk it hung by
    mesh(new THREE.SphereGeometry(0.25, 12, 6, 0, H.TAU, 0, Math.PI / 2), flat(0x8a5a36), 0, 0.1, 0, g).scale.set(1.04, 0.86, 1.04);
    ring(0.245, 0.032, flat(0x6a4630), 0, 0.105, 0, g).rotation.x = Math.PI / 2;
    ring(0.19, 0.016, flat(0x9a6a44), 0, 0.225, 0, g).rotation.x = Math.PI / 2;
    box(0.04, 0.13, 0.04, flat(0x6a4630), 0.02, 0.36, 0, g).rotation.z = -0.3;

    g = thing('hat-fur', head);                // a round cap of white fur, turned up at the rim, with a bobble on top
    mesh(new THREE.SphereGeometry(0.25, 12, 6, 0, H.TAU, 0, Math.PI / 2), flat(0xf4f8fb), 0, 0.1, 0, g).scale.set(1.04, 0.9, 1.04);
    ring(0.245, 0.045, flat(0xdde8f0), 0, 0.12, 0, g).rotation.x = Math.PI / 2;
    ball(0.06, flat(0x7cc8ee), 0, 0.36, 0, g);

    g = thing('hat-fisher', head);             // a fisher's hat of waxed cloth: a round crown, and a brim that is longest at the back
    mesh(new THREE.SphereGeometry(0.25, 12, 6, 0, H.TAU, 0, Math.PI / 2), flat(0xf2c230), 0, 0.1, 0, g).scale.set(1.04, 0.95, 1.04);
    var brim = mesh(new THREE.CylinderGeometry(0.36, 0.41, 0.035, 14), flat(0xe0ae20), 0, 0.115, -0.07, g);
    brim.scale.set(1, 1, 1.28); brim.rotation.x = -0.16;
    ring(0.252, 0.02, flat(0x8a6a1c), 0, 0.15, 0, g).rotation.x = Math.PI / 2;

    g = thing('hat-harvest', head);            // plaited straw: a low crown, a wide brim, and three poppies in the band
    mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.17, 14), flat(0xe6cf6a), 0, 0.2, 0, g);
    mesh(new THREE.CylinderGeometry(0.43, 0.45, 0.03, 16), flat(0xdcc25c), 0, 0.125, 0, g);
    ring(0.243, 0.02, flat(0x5f8f3a), 0, 0.155, 0, g).rotation.x = Math.PI / 2;
    [-0.5, 0, 0.5].forEach(function (a) {
      ball(0.045, flat(0xe23a2e), Math.sin(a) * 0.255, 0.165, Math.cos(a) * 0.255, g).scale.set(1, 0.8, 0.6);
      ball(0.016, flat(0x2a2028), Math.sin(a) * 0.285, 0.165, Math.cos(a) * 0.285, g);
    });

    g = thing('hat-tweed', head);              // a flat cap of moor tweed: a low crown, a short peak, and two grouse feathers tucked in the band
    mesh(new THREE.CylinderGeometry(0.235, 0.25, 0.08, 14), flat(0x7a7250), 0, 0.15, -0.01, g).scale.set(1, 1, 1.12);
    mesh(new THREE.SphereGeometry(0.235, 12, 6, 0, H.TAU, 0, Math.PI / 2), flat(0x8a8260), 0, 0.19, -0.01, g).scale.set(1, 0.32, 1.12);
    box(0.3, 0.025, 0.17, flat(0x6a6244), 0, 0.125, 0.29, g).rotation.x = 0.2;
    [0, 1].forEach(function (n) { cone(0.028, 0.2, 5, flat(n ? 0xb5623f : 0x6a4a30), -0.22 - n * 0.025, 0.27 + n * 0.02, -0.03 + n * 0.07, g).rotation.z = 0.35 + n * 0.25; });
  }

  /* ---------- glider leaves: the plain one stays, the others take its place overhead ---------- */
  function buildGliders() {
    var flat = H.flatMat, leaf = H.player.parts.leaf, plain = new THREE.Group(), g, both = { side: THREE.DoubleSide };
    while (leaf.children.length) plain.add(leaf.children[0]);
    leaf.add(plain);
    things['leaf-plain'] = plain;

    g = thing('leaf-maple', leaf);
    [-0.95, -0.48, 0, 0.48, 0.95].forEach(function (a, i) {
      var lobe = mesh(new THREE.SphereGeometry(1, 8, 2), flat(i % 2 ? 0xd4502e : 0xe5803a, both), Math.sin(a) * 0.42, 0, Math.cos(a) * 0.3 - 0.12, g);
      lobe.scale.set(0.34, 0.05, 0.95 - Math.abs(a) * 0.22);
      lobe.rotation.y = a;
    });
    box(0.07, 0.05, 0.6, flat(0x7a4a2e), 0, 0, -0.85, g);

    g = thing('leaf-crystal', leaf);
    var glass = glowMat(0x9ff3ff, { transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
    panel([0.06, 0, 0.55, 1.5, 0.12, -0.1, 0.42, 0, -0.78], glass, g);
    panel([-0.06, 0, 0.55, -0.42, 0, -0.78, -1.5, 0.12, -0.1], glass, g);
    box(0.09, 0.06, 1.35, glowMat(0xe8fdff), 0, 0.02, -0.1, g);

    g = thing('leaf-palm', leaf);              // one long frond: a rib, and leaflets that droop a little at their tips
    box(0.06, 0.05, 1.5, flat(0x4a7a3c), 0, 0.01, -0.15, g);
    [-1, 1].forEach(function (s) {
      [0.5, 0.2, -0.1, -0.4, -0.7].forEach(function (z, i) {
        var len = 1.45 - Math.abs(i - 1.5) * 0.22;
        panel(s > 0 ? [0.03, 0.02, z + 0.13, len, -0.06, z - 0.16, 0.03, 0.02, z - 0.13] : [-0.03, 0.02, z + 0.13, -0.03, 0.02, z - 0.13, -len, -0.06, z - 0.16], flat(i % 2 ? 0x5fa04e : 0x73b05a, both), g);
      });
    });

    g = thing('leaf-seed', leaf);              // a sycamore seed: two papery wings set in a V, with the two seeds where they join
    [-1, 1].forEach(function (s) {
      var wing = mesh(new THREE.SphereGeometry(1, 10, 2), flat(0xc9a86a, both), s * 0.86, 0.05, -0.18, g);
      wing.scale.set(0.74, 0.035, 0.36); wing.rotation.set(0, s * 0.3, s * 0.1);
      box(1.36, 0.04, 0.06, flat(0x8a6a40), s * 0.8, 0.075, 0.1, g).rotation.set(0, s * 0.42, s * 0.1);      // the thick front edge of the wing
      [0.5, 0.85, 1.2].forEach(function (x) { box(0.025, 0.02, 0.44, flat(0xa88a56), s * x, 0.085 + x * 0.03, -0.2 - x * 0.12, g).rotation.y = s * 0.55; });      // veins
      mesh(new THREE.SphereGeometry(0.17, 8, 6), flat(0x8a5a36), s * 0.15, 0.02, 0.1, g).scale.set(1, 0.6, 1.15);
    });
    box(0.05, 0.05, 0.4, flat(0x6a4630), 0, 0.03, 0.42, g);

    g = thing('leaf-wing', leaf);              // a pair of wings in three bands of feathers: red at the shoulder, then gold, then blue
    box(0.1, 0.06, 0.9, flat(0x8a6a40), 0, 0.02, -0.1, g);
    [-1, 1].forEach(function (s) {
      [[0.05, 0.55, 0xd9382e], [0.55, 1.05, 0xffd24a], [1.05, 1.55, 0x2f9ad0]].forEach(function (b, i) {
        var x0 = s * b[0], x1 = s * b[1], y0 = 0.02 + b[0] * 0.07, y1 = 0.02 + b[1] * 0.07, back = -0.62 + i * 0.16, front = 0.42 - i * 0.14;
        panel(s > 0 ? [x0, y0, front + 0.1, x1, y1, front, x1, y1, back, x0, y0, front + 0.1, x1, y1, back, x0, y0, back - 0.12]
                    : [x0, y0, front + 0.1, x1, y1, back, x1, y1, front, x0, y0, front + 0.1, x0, y0, back - 0.12, x1, y1, back], flat(b[2], both), g);
      });
    });

    g = thing('leaf-snow', leaf);              // a snowflake: six arms, each with two small barbs, every arm alike
    var snow = flat(0xdff4ff, both);
    for (var si = 0; si < 6; si++) {
      var arm = new THREE.Group();
      arm.rotation.y = si / 6 * H.TAU; g.add(arm);
      box(0.08, 0.03, 1.0, snow, 0, 0.02, 0.52, arm);
      [-1, 1].forEach(function (s) { box(0.06, 0.03, 0.36, snow, s * 0.14, 0.02, 0.66, arm).rotation.y = s * 0.9; });
    }
    mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.045, 6), flat(0xbfeaff, both), 0, 0.02, 0, g);

    g = thing('leaf-sail', leaf);              // a patched sail stretched on two crossed spars
    panel([0, 0.035, 1.05, 0.95, 0.035, 0, -0.95, 0.035, 0, 0, 0.035, -1.05, -0.95, 0.035, 0, 0.95, 0.035, 0], flat(0xf0e6d0, both), g);
    box(1.9, 0.035, 0.05, flat(0x7a5c3e), 0, 0.01, 0, g);
    box(0.05, 0.035, 2.1, flat(0x7a5c3e), 0, 0.01, 0, g);
    [[0.3, 0.32, 0xd9523a], [-0.36, -0.12, 0x3f7fd0], [0.14, -0.5, 0xe0b04a]].forEach(function (q) { box(0.26, 0.012, 0.26, flat(q[2], both), q[0], 0.048, q[1], g).rotation.y = 0.3; });

    g = thing('leaf-kite', leaf);              // a kite sewn like the Downs: 4 rows of 4 squares, no two that touch alike, and a tail with three bows
    var quilt = [0x7fb85a, 0xd9c163, 0xa990d2, 0xd0808f, 0x5fa862, 0x7fa9d9, 0xb38c64];
    for (var qi = 0; qi < 4; qi++) for (var qj = 0; qj < 4; qj++) box(0.4, 0.014, 0.4, flat(quilt[(qi * 3 + qj * 5) % 7], both), (qi - 1.5) * 0.42, 0.035, (qj - 1.5) * 0.42, g);
    box(2.3, 0.03, 0.045, flat(0x7a5c3e), 0, 0.012, 0, g).rotation.y = Math.PI / 4;
    box(2.3, 0.03, 0.045, flat(0x7a5c3e), 0, 0.012, 0, g).rotation.y = -Math.PI / 4;
    box(0.02, 0.02, 0.9, flat(0xf4ead2), 0, 0.02, -1.28, g);
    [[-1.05, 0xd9523a], [-1.32, 0xe0b04a], [-1.6, 0x3f7fd0]].forEach(function (q) { box(0.22, 0.014, 0.09, flat(q[1], both), 0, 0.025, q[0], g); });

    g = thing('leaf-tally', leaf);             // a kite of slate grey, chalked with a tally of 12: two gates of five (four strokes and one across), and two strokes more
    box(1.7, 0.014, 1.7, flat(0x5a6070, both), 0, 0.035, 0, g).rotation.y = Math.PI / 4;
    box(2.3, 0.03, 0.045, flat(0x7a5c3e), 0, 0.012, 0, g);
    box(0.045, 0.03, 2.3, flat(0x7a5c3e), 0, 0.012, 0, g);
    [-0.66, -0.06].forEach(function (x0) {
      for (var ti = 0; ti < 4; ti++) box(0.04, 0.012, 0.36, flat(0xf4f0e4, both), x0 + ti * 0.12, 0.05, 0.02, g);
      box(0.56, 0.012, 0.04, flat(0xf4f0e4, both), x0 + 0.18, 0.052, 0.02, g).rotation.y = 0.55;
    });
    [0.54, 0.66].forEach(function (x) { box(0.04, 0.012, 0.36, flat(0xf4f0e4, both), x, 0.05, 0.02, g); });
    box(0.02, 0.02, 0.9, flat(0xf4ead2), 0, 0.02, -1.62, g);
    [[-1.4, 0x8a4f86], [-1.67, 0xe0b04a], [-1.95, 0x5f8c4c]].forEach(function (q) { box(0.22, 0.014, 0.09, flat(q[1], both), 0, 0.025, q[0], g); });
  }

  /* ---------- things for the hatchling ---------- */
  function buildDragonWear() {
    var flat = H.flatMat, D = H.dragon.parts, g, m;
    g = thing('scarf', D.inner);
    m = ring(0.185, 0.05, flat(0xd94a4a), 0, 0.13, 0.29, g);
    m.rotation.x = -0.64;                                        // the ring lies across the neck, which leans forward
    box(0.07, 0.2, 0.03, flat(0xc23a3a), 0.13, 0.0, 0.36, g).rotation.z = 0.3;

    g = thing('bell', D.inner);
    ring(0.185, 0.022, flat(0x5a3a26), 0, 0.13, 0.29, g).rotation.x = -0.64;
    ball(0.05, flat(0xe2c27a), 0, -0.035, 0.4, g);
    box(0.012, 0.03, 0.06, flat(0x5a3a26), 0, -0.07, 0.42, g);

    g = thing('beads', D.inner);               // a string of beads round the neck, where the scarf would go
    m = new THREE.Group();
    m.position.set(0, 0.13, 0.29); m.rotation.x = -0.64; g.add(m);
    for (var bi = 0; bi < 11; bi++) ball(bi % 3 ? 0.03 : 0.038, flat(bi % 3 ? 0x4fb8d6 : 0xf2b233), Math.cos(bi / 11 * H.TAU) * 0.195, Math.sin(bi / 11 * H.TAU) * 0.195, 0, m);

    g = thing('garland', D.inner);             // flowers on a vine round the neck, where the scarf would go
    m = new THREE.Group();
    m.position.set(0, 0.13, 0.29); m.rotation.x = -0.64; g.add(m);
    for (var gi = 0; gi < 10; gi++) ball(gi % 2 ? 0.03 : 0.048, flat(gi % 2 ? 0x4f9a4a : [0xff8fb0, 0xffd84d, 0xff8a3a, 0xf4f0ff, 0xc878f0][(gi / 2) | 0]), Math.cos(gi / 10 * H.TAU) * 0.2, Math.sin(gi / 10 * H.TAU) * 0.2, 0, m);

    g = thing('icicles', D.inner);             // a collar with ten small icicles standing out from it, where the scarf would go
    m = new THREE.Group();
    m.position.set(0, 0.13, 0.29); m.rotation.x = -0.64; g.add(m);
    ring(0.185, 0.018, flat(0xcfe8f4), 0, 0, 0, m);
    for (var ci = 0; ci < 10; ci++) {
      var ca = ci / 10 * H.TAU, ic = cone(0.022, 0.08 + (ci % 2) * 0.03, 5, glowMat(0xbfeaff), Math.cos(ca) * 0.225, Math.sin(ca) * 0.225, 0, m);
      ic.rotation.z = ca - Math.PI / 2;
    }

    g = thing('shells', D.inner);              // seven shells on a cord round the neck, where the scarf would go: 3 pink ones and 4 white
    m = new THREE.Group();
    m.position.set(0, 0.13, 0.29); m.rotation.x = -0.64; g.add(m);
    ring(0.188, 0.012, flat(0x8a6a44), 0, 0, 0, m);
    for (var hi = 0; hi < 7; hi++) {
      var ha = (200 + hi * 140 / 6) * Math.PI / 180, sh = cone(0.04, 0.075, 6, flat(hi % 2 ? 0xff9ab8 : 0xfff6ea), Math.cos(ha) * 0.215, Math.sin(ha) * 0.215, 0, m);
      sh.rotation.z = ha + Math.PI / 2; sh.scale.z = 0.5;
    }

    g = thing('daisies', D.inner);             // twelve daisies linked in a ring round the neck, where the scarf would go
    m = new THREE.Group();
    m.position.set(0, 0.13, 0.29); m.rotation.x = -0.64; g.add(m);
    ring(0.19, 0.01, flat(0x5f9a4c), 0, 0, 0, m);
    for (var di = 0; di < 12; di++) {
      var da = di / 12 * H.TAU, dx0 = Math.cos(da) * 0.205, dy0 = Math.sin(da) * 0.205;
      ball(0.034, flat(0xfff6e0), dx0, dy0, 0, m).scale.set(1, 1, 0.4);
      ball(0.014, flat(0xf2c23a), dx0, dy0, 0.014, m);
    }

    g = thing('pebbles', D.inner);             // nine moor pebbles on a cord round the neck, each a little bigger than the one before: the fifth is the middle one
    m = new THREE.Group();
    m.position.set(0, 0.13, 0.29); m.rotation.x = -0.64; g.add(m);
    ring(0.19, 0.008, flat(0x5a4636), 0, 0, 0, m);
    for (var pi = 0; pi < 9; pi++) {
      var pa = (pi - 4) / 9 * H.TAU - Math.PI / 2, pr = 0.016 + pi * 0.0034;
      ball(pr, flat([0xb0b2ba, 0x8a8d96, 0xc9cad0][pi % 3]), Math.cos(pa) * 0.2, Math.sin(pa) * 0.2, 0, m).scale.set(1, 1, 0.75);
    }

    g = thing('rings', D.head);
    [-1, 1].forEach(function (s) {
      ring(0.036, 0.013, flat(0xd9a84a), s * 0.11, 0.225, -0.07, g).rotation.x = Math.PI / 2 - 0.55;
    });

    g = thing('ribbon', D.tail);
    [-1, 1].forEach(function (s) {
      cone(0.07, 0.14, 4, flat(0xff7fb0), s * 0.07, 0.1, -0.36, g).rotation.z = s * Math.PI / 2;
    });
    ball(0.036, flat(0xe0508a), 0, 0.1, -0.36, g);

    g = thing('tail-lantern', D.tail);         // a small lantern on a cord, hung just before the spade of the tail
    box(0.012, 0.09, 0.012, flat(0x4a3a2c), 0, -0.035, -0.6, g);
    box(0.075, 0.02, 0.075, flat(0x4a3a2c), 0, -0.085, -0.6, g);
    box(0.06, 0.085, 0.06, glowMat(0xffe08a), 0, -0.135, -0.6, g);
    box(0.075, 0.016, 0.075, flat(0x4a3a2c), 0, -0.185, -0.6, g);
    m = H.halo(0xffd070, 0.75, 0.5);
    m.position.set(0, -0.135, -0.6); g.add(m);

    g = thing('saddle', D.inner);
    box(0.33, 0.02, 0.27, flat(0x3f6fb5), 0, 0.275, -0.03, g);     // the blanket
    box(0.25, 0.05, 0.21, flat(0x8a5a36), 0, 0.305, -0.03, g);     // the seat
    box(0.09, 0.07, 0.05, flat(0x6a4630), 0, 0.345, 0.07, g);
    box(0.2, 0.06, 0.04, flat(0x6a4630), 0, 0.34, -0.13, g);
    ring(0.275, 0.014, flat(0x5a3a26), 0, 0, -0.03, g).scale.y = 0.94;
  }

  /* ---------- familiars ---------- */
  function buildFamiliars() {
    var flat = H.flatMat, scene = H.scene, m;
    /* The lantern-bug: a beetle with a lamp for a tail. */
    bug = thing('bug', scene);
    m = ball(0.055, flat(0x4a3024), 0, 0, 0, bug); m.scale.set(1, 0.9, 1.5);
    ball(0.034, flat(0x2f2018), 0, 0.005, 0.085, bug);
    ball(0.05, glowMat(0xfff2a0), 0, -0.005, -0.075, bug);
    var glow = H.halo(0xffe27a, 1.5, 0.55);
    glow.position.set(0, 0, -0.075); bug.add(glow);
    bugWings = [-1, 1].map(function (s) {
      var w = box(0.1, 0.006, 0.055, glowMat(0xffffff, { transparent: true, opacity: 0.55 }), s * 0.055, 0.045, -0.01, bug);
      w.geometry.translate(s * 0.05, 0, 0);
      return w;
    });
    bugLight = { x: 0, y: 0, z: 0, color: 0xffe27a, power: 0, reach: 7 };
    H.glowSources.push(bugLight);

    /* The cinder salamander: black, with coals down its back. */
    newt = thing('newt', scene);
    var dark = flat(0x2f2a30), coal = glowMat(0xff8a2a), body = new THREE.Group();
    newt.add(body);
    m = mesh(new THREE.SphereGeometry(1, 10, 8), dark, 0, 0.075, 0, body); m.scale.set(0.11, 0.075, 0.24);
    m = mesh(new THREE.SphereGeometry(1, 8, 6), dark, 0, 0.085, 0.27, body); m.scale.set(0.085, 0.06, 0.1);
    var tail = new THREE.Group();
    tail.position.set(0, 0.07, -0.2); body.add(tail);
    cone(0.062, 0.36, 6, dark, 0, 0, -0.17, tail).rotation.x = -Math.PI / 2;
    [0.1, 0, -0.1].forEach(function (z) { ball(0.03, coal, 0, 0.145, z, body); });
    [-1, 1].forEach(function (s) {
      ball(0.016, glowMat(0xffe27a), s * 0.045, 0.115, 0.33, body);
      box(0.1, 0.03, 0.04, dark, s * 0.14, 0.03, 0.12, body).rotation.y = s * 0.5;
      box(0.1, 0.03, 0.04, dark, s * 0.14, 0.03, -0.1, body).rotation.y = -s * 0.5;
    });
    var warm = H.halo(0xff7a2a, 1.3, 0.28);
    warm.position.set(0, 0.12, 0); newt.add(warm);
    newtParts = { body: body, tail: tail };

    /* The spark-moth: pale gold, with a spark-coloured eye on each wing. */
    moth = thing('moth', scene);
    var fur = flat(0xf3e2b0), wing = flat(0xffe9a8, { side: THREE.DoubleSide });
    m = ball(0.05, fur, 0, 0, 0, moth); m.scale.set(1, 1, 1.9);
    ball(0.04, fur, 0, 0.01, 0.09, moth);
    [-1, 1].forEach(function (s) {
      box(0.008, 0.008, 0.1, flat(0x7a5a36), s * 0.025, 0.045, 0.15, moth).rotation.x = -0.5;
    });
    mothWings = [-1, 1].map(function (s) {
      var w = new THREE.Group();
      w.position.set(s * 0.03, 0.02, 0);
      panel(s > 0 ? [0, 0, 0.1, 0.36, 0, 0.14, 0.3, 0, -0.16, 0, 0, 0.1, 0.3, 0, -0.16, 0.04, 0, -0.14]
                  : [0, 0, 0.1, -0.3, 0, -0.16, -0.36, 0, 0.14, 0, 0, 0.1, -0.04, 0, -0.14, -0.3, 0, -0.16], wing, w);
      ball(0.045, glowMat(0xffa63d), s * 0.22, 0.004, 0.02, w).scale.y = 0.15;
      moth.add(w);
      return w;
    });
    var shine = H.halo(0xffc24a, 1.6, 0.4);
    moth.add(shine);
    moth.scale.setScalar(0.62);                 // a big moth, but not as big as the child's head

    /* The sand fox: small and pale, with ears too big for it and a thick tail. */
    fox = thing('fox', scene);
    var fur2 = flat(0xe6b877), cream = flat(0xfff0d6), nose = glowMat(0x2a2028), fbody = new THREE.Group();
    fox.add(fbody);
    m = mesh(new THREE.SphereGeometry(1, 10, 8), fur2, 0, 0.21, -0.02, fbody); m.scale.set(0.105, 0.1, 0.2);
    m = mesh(new THREE.SphereGeometry(1, 8, 6), cream, 0, 0.17, 0.02, fbody); m.scale.set(0.08, 0.07, 0.15);
    var fhead = new THREE.Group();
    fhead.position.set(0, 0.3, 0.2); fbody.add(fhead);
    ball(0.085, fur2, 0, 0, 0, fhead);
    cone(0.045, 0.11, 6, cream, 0, -0.02, 0.1, fhead).rotation.x = Math.PI / 2;
    ball(0.016, nose, 0, -0.015, 0.155, fhead);
    var ears = [-1, 1].map(function (sd) {
      ball(0.013, nose, sd * 0.038, 0.02, 0.07, fhead);
      var e = cone(0.042, 0.17, 4, fur2, sd * 0.055, 0.12, -0.01, fhead);
      e.rotation.z = -sd * 0.28;
      return e;
    });
    var ftail = new THREE.Group();
    ftail.position.set(0, 0.22, -0.2); fbody.add(ftail);
    m = mesh(new THREE.SphereGeometry(1, 8, 6), fur2, 0, 0.02, -0.14, ftail); m.scale.set(0.06, 0.06, 0.17);
    ball(0.04, cream, 0, 0.03, -0.29, ftail);
    var legs = [[-1, 0.1], [1, 0.1], [-1, -0.13], [1, -0.13]].map(function (c) { return box(0.035, 0.15, 0.035, fur2, c[0] * 0.06, 0.075, c[1], fbody); });
    foxParts = { body: fbody, head: fhead, tail: ftail, ears: ears, legs: legs };

    /* The tree frog: bright green, with big eyes and a pale throat that swells when it sits. */
    frog = thing('frog', scene);
    var green = flat(0x5fd06a), pale = flat(0xf0f4c0), gbody = new THREE.Group();
    frog.add(gbody);
    m = mesh(new THREE.SphereGeometry(1, 10, 8), green, 0, 0.1, 0, gbody); m.scale.set(0.11, 0.085, 0.14);
    var throat = mesh(new THREE.SphereGeometry(1, 8, 6), pale, 0, 0.075, 0.1, gbody); throat.scale.set(0.07, 0.05, 0.06);
    [-1, 1].forEach(function (sd) {
      ball(0.04, green, sd * 0.06, 0.17, 0.08, gbody);
      ball(0.022, glowMat(0x2a2028), sd * 0.07, 0.18, 0.11, gbody);
      box(0.05, 0.035, 0.16, green, sd * 0.11, 0.035, -0.06, gbody).rotation.y = sd * 0.5;       // a folded back leg
      box(0.03, 0.03, 0.07, green, sd * 0.09, 0.03, 0.11, gbody);
      ball(0.022, flat(0xff8a3a), sd * 0.15, 0.02, 0.01, gbody);                                // orange toes
    });
    frogParts = { body: gbody, throat: throat };

    /* The snow hare: white, with long ears tipped in black and a round tail. */
    hare = thing('hare', scene);
    var white = flat(0xf4f8fb), hbody = new THREE.Group();
    hare.add(hbody);
    m = mesh(new THREE.SphereGeometry(1, 10, 8), white, 0, 0.12, -0.02, hbody); m.scale.set(0.1, 0.1, 0.16);
    var hhead = new THREE.Group();
    hhead.position.set(0, 0.2, 0.13); hbody.add(hhead);
    m = ball(0.07, white, 0, 0, 0, hhead); m.scale.set(1, 0.95, 1.15);
    [-1, 1].forEach(function (sd) { ball(0.016, glowMat(0x2a2028), sd * 0.045, 0.02, 0.055, hhead); });
    ball(0.014, flat(0xf0a0a8), 0, -0.01, 0.08, hhead);
    var hears = [-1, 1].map(function (sd) {
      var e = new THREE.Group();
      e.position.set(sd * 0.035, 0.05, -0.02); hhead.add(e);
      m = mesh(new THREE.SphereGeometry(1, 6, 6), white, 0, 0.1, 0, e); m.scale.set(0.022, 0.1, 0.03);
      ball(0.02, flat(0x3a3440), 0, 0.19, 0, e);
      return e;
    });
    ball(0.045, white, 0, 0.13, -0.19, hbody);
    [-1, 1].forEach(function (sd) {
      box(0.04, 0.04, 0.17, white, sd * 0.07, 0.03, -0.05, hbody);                                // long back feet
      box(0.03, 0.09, 0.03, white, sd * 0.045, 0.045, 0.1, hbody);                                // front legs
    });
    hareParts = { body: hbody, head: hhead, ears: hears };

    /* The hermit crab: orange, with a borrowed shell on its back, two claws held out in front and eyes on stalks. */
    crab = thing('crab', scene);
    var orange = flat(0xe8794a), cbody = new THREE.Group(), clegs = [];
    crab.add(cbody);
    m = mesh(new THREE.SphereGeometry(1, 10, 8), orange, 0, 0.07, 0.03, cbody); m.scale.set(0.11, 0.055, 0.09);
    m = cone(0.11, 0.2, 8, flat(0xf2e2c8), 0, 0.15, -0.05, cbody); m.rotation.x = -0.5;                    // the shell it lives in
    ring(0.07, 0.018, flat(0xd9a0a8), 0, 0.13, -0.035, cbody).rotation.x = Math.PI / 2 - 0.5;             // and the stripe round it
    [-1, 1].forEach(function (sd) {
      box(0.012, 0.06, 0.012, orange, sd * 0.035, 0.12, 0.1, cbody);                                        // eyes on stalks
      ball(0.018, glowMat(0x2a2028), sd * 0.035, 0.155, 0.1, cbody);
      ball(0.035, orange, sd * 0.1, 0.075, 0.12, cbody).scale.set(1, 0.7, 1.4);                            // claws
      [-0.04, 0.01, 0.06].forEach(function (z) {
        var leg = box(0.09, 0.016, 0.016, orange, sd * 0.13, 0.04, z, cbody);
        leg.rotation.z = -sd * 0.5; leg.userData.side = sd; clegs.push(leg);
      });
    });
    crabParts = { body: cbody, legs: clegs };

    /* The lamb: a round white fleece on four dark legs, with a dark face, two ears that stick out sideways and a stub of a tail. */
    lamb = thing('lamb', scene);
    var fleece = flat(0xf6f2e6), sooty = flat(0x3a3436), lbody = new THREE.Group(), lhead = new THREE.Group();
    lamb.add(lbody);
    m = mesh(new THREE.SphereGeometry(1, 10, 8), fleece, 0, 0.2, 0, lbody); m.scale.set(0.11, 0.1, 0.16);
    ball(0.035, fleece, 0, 0.23, -0.16, lbody);
    [-1, 1].forEach(function (sd) { [-0.09, 0.09].forEach(function (z) { box(0.028, 0.14, 0.028, sooty, sd * 0.055, 0.07, z, lbody); }); });
    lhead.position.set(0, 0.27, 0.15); lbody.add(lhead);
    ball(0.062, fleece, 0, 0.02, -0.02, lhead);
    m = ball(0.048, sooty, 0, -0.005, 0.045, lhead); m.scale.set(0.85, 0.9, 1.15);
    [-1, 1].forEach(function (sd) {
      ball(0.012, glowMat(0xf4f0e4), sd * 0.028, 0.012, 0.085, lhead);
      m = ball(0.03, sooty, sd * 0.075, 0.025, -0.01, lhead); m.scale.set(1.3, 0.45, 0.7);
    });
    lambParts = { body: lbody, head: lhead };

    /* The shaggy calf: a round ginger coat down to its knees, a fringe that hides its eyes, two small horns and a tuft on its tail. */
    calf = thing('calf', scene);
    var coat = flat(0xb8743c), coatDark = flat(0x9a5c2c), hoof = flat(0x3a2c24), cbody2 = new THREE.Group(), chead = new THREE.Group(), cleg;
    calf.add(cbody2);
    m = mesh(new THREE.SphereGeometry(1, 10, 8), coat, 0, 0.22, 0, cbody2); m.scale.set(0.125, 0.115, 0.18);
    m = mesh(new THREE.SphereGeometry(1, 8, 6), coatDark, 0, 0.16, 0, cbody2); m.scale.set(0.13, 0.07, 0.17);      // the long hair along its sides
    ball(0.03, coatDark, 0, 0.2, -0.2, cbody2);                                                                   // the tuft of its tail
    [-1, 1].forEach(function (sd) { [-0.1, 0.1].forEach(function (z) { var leg = box(0.034, 0.14, 0.034, hoof, sd * 0.06, 0.07, z, cbody2); if (sd > 0 && z > 0) cleg = leg; }); });
    chead.position.set(0, 0.29, 0.17); cbody2.add(chead);
    ball(0.07, coat, 0, 0.01, 0, chead);
    m = ball(0.045, flat(0xd9a070), 0, -0.025, 0.055, chead); m.scale.set(0.95, 0.8, 1.1);                        // a pale muzzle
    m = ball(0.055, coatDark, 0, 0.04, 0.035, chead); m.scale.set(1.25, 0.55, 0.9);                               // the fringe, right over its eyes
    [-1, 1].forEach(function (sd) { cone(0.014, 0.07, 5, flat(0xf2e6c8), sd * 0.065, 0.075, -0.01, chead).rotation.z = -sd * 0.7; });
    calfParts = { body: cbody2, head: chead, leg: cleg };

    /* The wood owl: round and brown, with a pale face, tufted ears and gold eyes. Its own origin is the middle of its body. */
    owl = thing('owl', scene);
    var brown = flat(0x8a6a48), tawny = flat(0xb08a5a), face = flat(0xe8d8b8), obody = new THREE.Group();
    owl.add(obody);
    m = mesh(new THREE.SphereGeometry(1, 10, 8), brown, 0, 0, 0, obody); m.scale.set(0.115, 0.15, 0.105);
    m = mesh(new THREE.SphereGeometry(1, 8, 6), face, 0, -0.02, 0.045, obody); m.scale.set(0.085, 0.11, 0.075);
    cone(0.05, 0.14, 5, tawny, 0, -0.12, -0.09, obody).rotation.x = -2.2;                                    // tail feathers
    [-1, 1].forEach(function (sd) { ball(0.018, flat(0xf2b233), sd * 0.04, -0.155, 0.03, obody); });         // feet, tucked up
    var ohead = new THREE.Group();
    ohead.position.set(0, 0.17, 0.01); obody.add(ohead);
    m = ball(0.1, brown, 0, 0, 0, ohead); m.scale.set(1.1, 0.9, 1);
    [-1, 1].forEach(function (sd) {
      m = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10), face, sd * 0.045, 0.005, 0.088, ohead); m.rotation.x = Math.PI / 2;      // the pale disc round each eye
      ball(0.026, glowMat(0xffd24a), sd * 0.045, 0.005, 0.096, ohead);
      ball(0.013, glowMat(0x1a1a22), sd * 0.045, 0.005, 0.118, ohead);
      cone(0.028, 0.08, 4, brown, sd * 0.07, 0.095, 0, ohead).rotation.z = -sd * 0.35;                       // ear tufts
    });
    cone(0.016, 0.04, 4, flat(0xf2b233), 0, -0.02, 0.105, ohead).rotation.x = Math.PI / 2 + 0.5;             // beak
    var owings = [-1, 1].map(function (sd) {
      var w = new THREE.Group();
      w.position.set(sd * 0.1, 0.05, 0); obody.add(w);
      m = mesh(new THREE.SphereGeometry(1, 8, 2), flat(0x7a5c3e, { side: THREE.DoubleSide }), sd * 0.15, 0, -0.01, w); m.scale.set(0.16, 0.02, 0.09);
      m = mesh(new THREE.SphereGeometry(1, 8, 2), flat(0x9a7a52, { side: THREE.DoubleSide }), sd * 0.27, 0, -0.03, w); m.scale.set(0.09, 0.015, 0.07);
      return w;
    });
    owlParts = { body: obody, head: ohead, wings: owings };
  }

  /* ---------- a stall and its trader on each isle ---------- */
  function buildStalls() {
    var W = H.W, flat = H.flatMat;
    H.stalls = [];
    W.ISLES.forEach(function (I) {
      var cinder = I.id === 1, inWood = !!I.wood, sand = I.id === 3, jungle = I.id === 4, frost = !!I.frost, strand = !!I.strand, downs = !!I.downs, moor = !!I.moor, c = W.toWorld(I.id, 6.2, 93.2), f = W.toWorld(I.id, 5.2, 93.35);
      var fx = f.x - c.x, fz = f.z - c.z, n = Math.hypot(fx, fz), y = W.groundAt(c.x, c.z), g = new THREE.Group(), top = inWood ? 0.35 : 0.25, i;      // the wood's stall stands on a steeper bank
      fx /= n; fz /= n;
      g.position.set(c.x, y, c.z);
      g.rotation.y = Math.atan2(fx, fz);                         // the stall's own +z faces the customer
      H.scene.add(g);
      var wood = flat(cinder ? 0x5a4a50 : (inWood ? 0x6a5540 : 0x8a5a36), { map: H.woodTex }), pale = flat(cinder ? 0x8a7a80 : (inWood ? 0xa8946a : 0xc9a06a), { map: H.woodTex });
      mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.9, 14), flat(cinder ? 0x4f4852 : (inWood ? 0x7c8474 : 0x9a8f8a)), 0, top - 0.45, 0, g);   // a level floor on the slope
      box(2.4, 0.85, 0.8, wood, 0, top + 0.425, 0.15, g);
      box(2.6, 0.08, 0.95, pale, 0, top + 0.89, 0.15, g);
      [[-1.2, -0.75], [1.2, -0.75], [-1.2, 0.6], [1.2, 0.6]].forEach(function (p) { box(0.1, 2.3, 0.1, wood, p[0], top + 1.15, p[1], g); });
      /* A striped awning. */
      var cv = document.createElement('canvas'), ctx, cloth;
      cv.width = 64; cv.height = 8; ctx = cv.getContext('2d');
      for (i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#f3e9c8' : (cinder ? '#7d5fc0' : (inWood ? '#2f7a4a' : (sand ? '#2f9a94' : (jungle ? '#c0509a' : (frost ? '#3f7fd0' : (strand ? '#f08a3a' : (downs ? '#9a6fd0' : (moor ? '#55627a' : '#d9523a')))))))); ctx.fillRect(i * 8, 0, 8, 8); }
      cloth = new THREE.CanvasTexture(cv);
      box(2.9, 0.07, 1.8, flat(0xffffff, { map: cloth }), 0, top + 2.36, 0, g).rotation.x = 0.2;
      /* Wares on the counter, a lamp, and a spark for a shop sign. */
      cone(0.2, 0.16, 12, flat(0xe6cf8a), -0.8, top + 1.02, 0.2, g);
      box(0.36, 0.1, 0.28, flat(cinder ? 0xc8452e : 0x3f86c8), -0.25, top + 0.98, 0.2, g);
      mesh(new THREE.OctahedronGeometry(0.13, 0), glowMat(cinder ? 0xb48cff : 0x9ff3ff), 0.3, top + 1.07, 0.2, g);
      ring(0.1, 0.03, flat(0xd9a84a), 0.8, top + 0.96, 0.2, g).rotation.x = Math.PI / 2;
      var lamp = box(0.2, 0.24, 0.2, glowMat(0xffe0a0), 1.2, top + 1.95, 0.72, g), glow = H.halo(0xffb860, 9, 0.45);
      glow.position.copy(lamp.position); g.add(glow);
      var sign = mesh(new THREE.OctahedronGeometry(0.2, 0), glowMat(0xffd060), 0, top + 2.62, 0.95, g);
      sign.add(H.halo(0xffa63d, 2.6, 0.5));
      if (inWood) {                                               // in Lantern Wood, a row of small lanterns hangs along the front of the awning
        var glass = glowMat(0xffe08a);
        box(2.5, 0.016, 0.016, flat(0x4a3a2c), 0, top + 2.2, 0.94, g);
        [-0.95, -0.32, 0.32, 0.95].forEach(function (x) {
          box(0.012, 0.09, 0.012, flat(0x4a3a2c), x, top + 2.155, 0.94, g);
          box(0.1, 0.13, 0.1, glass, x, top + 2.05, 0.94, g);
        });
      }

      /* The trader, behind the counter. */
      var t = new THREE.Group(), robe = flat(cinder ? 0x8a3a3a : (inWood ? 0x2f6a62 : (sand ? 0x3f5fae : (jungle ? 0xb5763f : (frost ? 0x5a7ab8 : (strand ? 0x3f8f96 : (downs ? 0xb8923a : (moor ? 0x7a5a86 : 0x4f8a4a)))))))), skin = flat(cinder ? 0xc98a62 : (inWood ? 0xd9a878 : (sand ? 0xa8724e : (jungle ? 0x8a5a3c : 0xe8b890)))), black = glowMat(0x23232b);
      t.position.set(0, top, -0.5); g.add(t);
      mesh(new THREE.CylinderGeometry(0.26, 0.4, 0.95, 10), robe, 0, 0.475, 0, t);
      ball(0.2, skin, 0, 1.14, 0, t);
      ball(0.045, skin, 0, 1.11, 0.2, t);
      [-1, 1].forEach(function (s) { ball(0.028, black, s * 0.075, 1.18, 0.178, t); });
      if (cinder) {
        mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.17, 12), flat(0x3a3440), 0, 1.36, 0, t);
        ring(0.215, 0.022, flat(0xb08a3c), 0, 1.3, 0, t).rotation.x = Math.PI / 2;
      } else if (inWood) {                                        // the cup of an acorn for a cap, as sold on the counter
        mesh(new THREE.SphereGeometry(0.235, 10, 6, 0, H.TAU, 0, Math.PI / 2), flat(0x8a5a36), 0, 1.22, 0, t).scale.set(1.06, 0.84, 1.06);
        ring(0.24, 0.03, flat(0x6a4630), 0, 1.225, 0, t).rotation.x = Math.PI / 2;
        box(0.035, 0.11, 0.035, flat(0x6a4630), 0.02, 1.46, 0, t).rotation.z = -0.3;
      } else if (sand) {
        mesh(new THREE.SphereGeometry(0.235, 10, 7), flat(0xf4ead2), 0, 1.3, -0.01, t).scale.set(1.12, 0.62, 1.12);
        box(0.1, 0.3, 0.05, flat(0xf4ead2), 0.1, 1.12, -0.22, t).rotation.x = 0.25;
      } else if (jungle) {                                        // one great leaf for a hat
        mesh(new THREE.SphereGeometry(0.36, 10, 6), flat(0x3fa055), 0, 1.33, 0, t).scale.set(1.25, 0.2, 0.85);
        box(0.03, 0.03, 0.2, flat(0x2f7a45), 0, 1.36, -0.36, t);
      } else if (frost) {                                         // a cap of white fur with a bobble, as sold on the counter
        mesh(new THREE.SphereGeometry(0.235, 10, 6, 0, H.TAU, 0, Math.PI / 2), flat(0xf4f8fb), 0, 1.22, 0, t).scale.set(1.06, 0.9, 1.06);
        ring(0.24, 0.04, flat(0xdde8f0), 0, 1.235, 0, t).rotation.x = Math.PI / 2;
        ball(0.055, flat(0x7cc8ee), 0, 1.45, 0, t);
      } else if (strand) {                                        // a fisher's hat of yellow waxed cloth, as sold on the counter
        mesh(new THREE.SphereGeometry(0.235, 10, 6, 0, H.TAU, 0, Math.PI / 2), flat(0xf2c230), 0, 1.22, 0, t).scale.set(1.06, 0.95, 1.06);
        var tb = mesh(new THREE.CylinderGeometry(0.34, 0.39, 0.035, 14), flat(0xe0ae20), 0, 1.235, -0.06, t);
        tb.scale.set(1, 1, 1.28); tb.rotation.x = -0.16;
      } else if (downs) {                                         // a harvest hat of plaited straw with poppies in the band, as sold on the counter
        mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.16, 12), flat(0xe6cf6a), 0, 1.38, 0, t);
        mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.03, 14), flat(0xdcc25c), 0, 1.31, 0, t);
        ring(0.232, 0.02, flat(0x5f8f3a), 0, 1.335, 0, t).rotation.x = Math.PI / 2;
        [-0.5, 0, 0.5].forEach(function (pa) { ball(0.042, flat(0xe23a2e), Math.sin(pa) * 0.245, 1.345, Math.cos(pa) * 0.245, t).scale.set(1, 0.8, 0.6); });
      } else if (moor) {                                          // a flat cap of moor tweed with two feathers in it, as sold on the counter
        mesh(new THREE.CylinderGeometry(0.225, 0.24, 0.08, 12), flat(0x7a7250), 0, 1.33, -0.01, t).scale.set(1, 1, 1.12);
        mesh(new THREE.SphereGeometry(0.225, 10, 6, 0, H.TAU, 0, Math.PI / 2), flat(0x8a8260), 0, 1.37, -0.01, t).scale.set(1, 0.32, 1.12);
        box(0.28, 0.025, 0.16, flat(0x6a6244), 0, 1.305, 0.27, t).rotation.x = 0.2;
        [0, 1].forEach(function (n) { cone(0.028, 0.2, 5, flat(n ? 0xb5623f : 0x6a4a30), -0.21 - n * 0.025, 1.45 + n * 0.02, -0.03 + n * 0.07, t).rotation.z = 0.35 + n * 0.25; });
      } else cone(0.42, 0.28, 14, flat(0xe6cf8a), 0, 1.44, 0, t);
      box(0.09, 0.5, 0.09, robe, -0.33, 0.78, 0.04, t).rotation.z = -0.15;
      var arm = new THREE.Group();
      arm.position.set(0.33, 1.0, 0.04); t.add(arm);
      box(0.09, 0.5, 0.09, robe, 0, -0.25, 0, arm);
      ball(0.055, skin, 0, -0.52, 0, arm);

      /* The stall is drawn as a few shapes: the trader who bobs, the arm that waves, and everything that stands still. */
      t.userData.live = true; arm.userData.live = true;
      H.mergeStatic(arm); H.mergeStatic(t); H.mergeStatic(g);
      var shade = new THREE.Mesh(H.blobGeo, H.blobMat);
      shade.position.set(c.x, y + 0.07, c.z); shade.scale.set(2.9, 1, 2.9); shade.renderOrder = 1;
      H.scene.add(shade);
      H.addCollider(c.x, c.z, 2.0, y + 2.9);
      g.updateMatrixWorld(true);
      var lp = g.localToWorld(new THREE.Vector3(1.2, top + 1.95, 0.72));
      H.glowSources.push({ x: lp.x, y: lp.y, z: lp.z, color: 0xffb860, power: 0.9, reach: 9 });
      H.stalls.push({ isle: I.id, x: c.x, y: y, z: c.z, fx: fx, fz: fz, group: g, trader: t, arm: arm, sign: sign, top: top, met: false });
    });
  }

  wear.init = function () {
    buildHats(); buildGliders(); buildDragonWear(); buildFamiliars(); buildStalls();
    wire();
  };

  /* ---------- putting things on ---------- */
  /* Show what is worn now: what is owned and put on, with anything being tried on laid over it. */
  wear.apply = function () {
    var st = H.state.shop, look = {}, P = H.player.parts, D = H.dragon.parts, k, it, fire;
    for (k in st.worn) look[k] = st.worn[k];
    for (k in trying) look[k] = trying[k];
    wear.look = look;
    it = byId[look.cloak];
    P.mats.cloak.color.setHex(it ? it.hex : 0xd9a235);
    if (it) P.mats.cloakDark.color.setHex(it.hex).offsetHSL(0, 0, -0.12); else P.mats.cloakDark.color.setHex(0xa87722);
    for (k in things) things[k].visible = false;
    STOCK.forEach(function (s) { if (things[s.id] && look[s.slot] === s.id && s.kind !== 'familiar') things[s.id].visible = true; });
    things['leaf-plain'].visible = !look.glider;
    fire = FIRE[look.fire] || FIRE.none;
    H.dragon.fire = fire;
    D.ember.material.color.setHex(fire.halo);
    if (H.nest) H.nest.apply();                // what stands at the nest, and the one thing being looked at here
  };
  /* The thing for the nest that is being looked at before buying, if there is one. */
  shop.looking = function () {
    for (var k in trying) if (byId[trying[k]].kind === 'nest') return trying[k];
    return null;
  };

  function nearestSpark(p, reach) {
    var best = null, bd = reach, i, s, d;
    for (i = 0; i < H.sparks.length; i++) {
      s = H.sparks[i];
      if (s.taken || (s.road && !H.state.road)) continue;
      d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  /* A spark has just been caught. With the moth along, that is worth a dance. */
  wear.onSpark = function (s) {
    if (wear.look.familiar !== 'moth' || !moth.visible) return;
    twirl = 1.3;
    H.sfx.play('moth');
    H.fx.burst(moth.position.x, moth.position.y, moth.position.z, 0xffe27a, 16, 2.2, 0.8, 1);
  };

  var tmp = null;
  wear.update = function (dt, t) {
    var p = H.player, d = H.dragon, fam = H.mode === 'title' ? '' : wear.look.familiar, a, tx, ty, tz, dx, dz, dist, k, s, i;
    nowT = t;
    tmp = tmp || new THREE.Vector3();
    H.showLeaf = shop.open && (!!trying.glider || t < leafUntil);

    /* the lantern-bug circles the child's head */
    bug.visible = fam === 'bug';
    bugLight.power = bug.visible ? 0.6 : 0;
    if (bug.visible) {
      a = t * 1.7;
      bug.position.set(p.x + Math.cos(a) * 0.55, p.y + 1.52 + Math.sin(a * 2.3) * 0.09, p.z + Math.sin(a) * 0.55);
      bug.rotation.y = -a;
      bugWings[0].rotation.z = -0.5 - Math.abs(Math.sin(t * 30)) * 0.9;
      bugWings[1].rotation.z = 0.5 + Math.abs(Math.sin(t * 30)) * 0.9;
      bugLight.x = bug.position.x; bugLight.y = bug.position.y; bugLight.z = bug.position.z;
    }

    /* the salamander runs after the child, on the ground (or on top of the water or the lava) */
    newt.visible = fam === 'newt';
    if (newt.visible) {
      var fx = Math.sin(p.facing), fz = Math.cos(p.facing);
      if (shop.open) { tx = p.x + shop.fz * 0.95 + shop.fx * 0.5; tz = p.z - shop.fx * 0.95 + shop.fz * 0.5; }
      else { tx = p.x - fx * 1.15 + fz * 0.4; tz = p.z - fz * 1.15 - fx * 0.4; }
      dx = tx - newt.position.x; dz = tz - newt.position.z; dist = Math.hypot(dx, dz);
      if (dist > 12) { newt.position.x = tx; newt.position.z = tz; dist = 0; }
      if (dist > 0.12) {
        k = Math.min(1, Math.min(8, dist * 4.5) * dt / dist);
        newt.position.x += dx * k; newt.position.z += dz * k;
        newt.rotation.y += H.angDiff(newt.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 10);
        newtParts.body.rotation.y = Math.sin(t * 16) * 0.22;
        newtParts.tail.rotation.y = -Math.sin(t * 16) * 0.5;
        if (dist > 0.6 && Math.random() < dt * 10) H.fx.emit(newt.position.x, newt.position.y + 0.12, newt.position.z, (Math.random() - 0.5) * 0.4, 0.4 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4, 0xff8a2a, 0.6, -0.3);
      } else {
        if (shop.open) newt.rotation.y += H.angDiff(newt.rotation.y, Math.atan2(shop.fx, shop.fz)) * Math.min(1, dt * 6);
        newtParts.body.rotation.y *= 0.9; newtParts.tail.rotation.y = Math.sin(t * 2) * 0.3;
      }
      newt.position.y = H.groundY(newt.position.x, newt.position.z, p.y + 1.5);
    }

    /* the sand fox trots at the child's other heel, and pricks its ears when it stops */
    fox.visible = fam === 'fox';
    if (fox.visible) {
      var gx = Math.sin(p.facing), gz = Math.cos(p.facing);
      if (shop.open) { tx = p.x + shop.fz * 0.95 + shop.fx * 0.5; tz = p.z - shop.fx * 0.95 + shop.fz * 0.5; }
      else { tx = p.x - gx * 1.0 - gz * 0.55; tz = p.z - gz * 1.0 + gx * 0.55; }
      dx = tx - fox.position.x; dz = tz - fox.position.z; dist = Math.hypot(dx, dz);
      if (dist > 12) { fox.position.x = tx; fox.position.z = tz; dist = 0; }
      if (dist > 0.12) {
        k = Math.min(1, Math.min(8.5, dist * 4.5) * dt / dist);
        fox.position.x += dx * k; fox.position.z += dz * k;
        fox.rotation.y += H.angDiff(fox.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 10);
        foxParts.legs.forEach(function (leg, n) { leg.rotation.x = Math.sin(t * 18 + (n % 3 ? Math.PI : 0)) * 0.7; });
        foxParts.body.position.y = Math.abs(Math.sin(t * 18)) * 0.025;
        foxParts.tail.rotation.x = 0.25 + Math.sin(t * 9) * 0.12;
        foxParts.ears.forEach(function (e, n) { e.rotation.x = -0.25; });
      } else {
        if (shop.open) fox.rotation.y += H.angDiff(fox.rotation.y, Math.atan2(shop.fx, shop.fz)) * Math.min(1, dt * 6);
        foxParts.legs.forEach(function (leg) { leg.rotation.x *= 0.8; });
        foxParts.body.position.y *= 0.8;
        foxParts.tail.rotation.x = -0.2; foxParts.tail.rotation.y = Math.sin(t * 2.2) * 0.45;
        foxParts.head.rotation.y = Math.sin(t * 0.7) * 0.5;
        foxParts.ears.forEach(function (e, n) { e.rotation.x = Math.sin(t * 3 + n * 2) > 0.92 ? 0.35 : 0; });
      }
      fox.position.y = H.groundY(fox.position.x, fox.position.z, p.y + 1.5);
    }

    /* the tree frog hops along behind the child, and puffs out its throat when it sits */
    frog.visible = fam === 'frog';
    if (frog.visible) {
      var hx = Math.sin(p.facing), hz = Math.cos(p.facing);
      if (shop.open) { tx = p.x + shop.fz * 0.95 + shop.fx * 0.5; tz = p.z - shop.fx * 0.95 + shop.fz * 0.5; }
      else { tx = p.x - hx * 1.05 + hz * 0.5; tz = p.z - hz * 1.05 - hx * 0.5; }
      dx = tx - frog.position.x; dz = tz - frog.position.z; dist = Math.hypot(dx, dz);
      if (dist > 12) { frog.position.x = tx; frog.position.z = tz; dist = 0; }
      if (dist > 0.3 || frogHop > 0) {
        if (frogHop <= 0) frogHop = 1;                                           // a new hop begins
        frogHop = Math.max(0, frogHop - dt * 3.4);
        if (dist > 0.05) {
          k = Math.min(1, Math.min(9, dist * 5) * dt / dist);
          frog.position.x += dx * k; frog.position.z += dz * k;
          frog.rotation.y += H.angDiff(frog.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 12);
        }
        frogParts.body.position.y = Math.sin((1 - frogHop) * Math.PI) * 0.22;
        frogParts.body.rotation.x = -Math.cos((1 - frogHop) * Math.PI) * 0.35;
        frogParts.throat.scale.set(0.07, 0.05, 0.06);
      } else {
        if (shop.open) frog.rotation.y += H.angDiff(frog.rotation.y, Math.atan2(shop.fx, shop.fz)) * Math.min(1, dt * 6);
        frogParts.body.position.y = 0; frogParts.body.rotation.x = 0;
        a = 1 + Math.max(0, Math.sin(t * 2.4)) * 0.9;
        frogParts.throat.scale.set(0.07 * a, 0.05 * a, 0.06 * a);
      }
      frog.position.y = H.groundY(frog.position.x, frog.position.z, p.y + 1.5);
    }

    /* the snow hare hops along behind the child with its ears laid back, and sits up tall to look about when the child stops */
    hare.visible = fam === 'hare';
    if (hare.visible) {
      var jx = Math.sin(p.facing), jz = Math.cos(p.facing);
      if (shop.open) { tx = p.x + shop.fz * 0.95 + shop.fx * 0.5; tz = p.z - shop.fx * 0.95 + shop.fz * 0.5; }
      else { tx = p.x - jx * 1.1 - jz * 0.55; tz = p.z - jz * 1.1 + jx * 0.55; }
      dx = tx - hare.position.x; dz = tz - hare.position.z; dist = Math.hypot(dx, dz);
      if (dist > 12) { hare.position.x = tx; hare.position.z = tz; dist = 0; }
      if (dist > 0.3 || hareHop > 0) {
        if (hareHop <= 0) hareHop = 1;                                           // a new hop begins
        hareHop = Math.max(0, hareHop - dt * 3.8);
        if (dist > 0.05) {
          k = Math.min(1, Math.min(9.5, dist * 5) * dt / dist);
          hare.position.x += dx * k; hare.position.z += dz * k;
          hare.rotation.y += H.angDiff(hare.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 12);
        }
        hareParts.body.position.y = Math.sin((1 - hareHop) * Math.PI) * 0.2;
        hareParts.body.rotation.x = -Math.cos((1 - hareHop) * Math.PI) * 0.3;
        hareParts.head.rotation.y = 0;
        hareParts.ears.forEach(function (e) { e.rotation.x = -0.9; });
      } else {
        if (shop.open) hare.rotation.y += H.angDiff(hare.rotation.y, Math.atan2(shop.fx, shop.fz)) * Math.min(1, dt * 6);
        hareParts.body.position.y = 0;
        hareParts.body.rotation.x += (-0.55 - hareParts.body.rotation.x) * Math.min(1, dt * 5);
        hareParts.head.rotation.y = Math.sin(t * 0.8) * 0.6;
        hareParts.ears.forEach(function (e, n) { e.rotation.x = Math.sin(t * 2.6 + n * 1.7) > 0.9 ? 0.3 : 0; });
      }
      hare.position.y = H.groundY(hare.position.x, hare.position.z, p.y + 1.5);
    }

    /* the lamb trots along behind the child. When the child stands still it waits a little, and then skips once round a
       square, half a pace to a side: four sides, all the same, and back to where it began */
    lamb.visible = fam === 'lamb';
    if (lamb.visible) {
      var lx = Math.sin(p.facing), lz = Math.cos(p.facing), side, f, c0, c1, SQ = 0.55;
      if (shop.open) { tx = p.x + shop.fz * 0.95 + shop.fx * 0.5; tz = p.z - shop.fx * 0.95 + shop.fz * 0.5; }
      else { tx = p.x - lx * 1.15 + lz * 0.6; tz = p.z - lz * 1.15 - lx * 0.6; }
      dx = tx - (lambHome ? lambHome.x : lamb.position.x); dz = tz - (lambHome ? lambHome.z : lamb.position.z); dist = Math.hypot(dx, dz);
      if (dist > 12) { lamb.position.x = tx; lamb.position.z = tz; lambHome = null; lambLap = 0; dist = 0; }
      if (dist > 0.35) {                         // the child has moved on: trot after them
        lambHome = null; lambLap = 0; lambT = 2.5;
        dx = tx - lamb.position.x; dz = tz - lamb.position.z; dist = Math.hypot(dx, dz);
        if (dist > 0.05) {
          k = Math.min(1, Math.min(9.5, dist * 5) * dt / dist);
          lamb.position.x += dx * k; lamb.position.z += dz * k;
          lamb.rotation.y += H.angDiff(lamb.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 12);
        }
        lambParts.body.position.y = Math.abs(Math.sin(t * 13)) * 0.05;
        lambParts.head.rotation.x = 0;
      } else if (lambHome) {                     // skipping round its square
        lambLap += dt / 2.6;
        if (lambLap >= 1) { lamb.position.x = lambHome.x; lamb.position.z = lambHome.z; lamb.rotation.y = lambHome.yaw; lambHome = null; lambLap = 0; lambT = 4 + Math.random() * 3; lambParts.body.position.y = 0; }
        else {
          side = Math.floor(lambLap * 4); f = lambLap * 4 - side;
          c0 = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]][side]; c1 = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]][side + 1];
          a = c0[0] + (c1[0] - c0[0]) * f; s = c0[1] + (c1[1] - c0[1]) * f;      // how far along the first side, and along the second
          lamb.position.x = lambHome.x + (lambHome.fx * a + lambHome.rx * s) * SQ; lamb.position.z = lambHome.z + (lambHome.fz * a + lambHome.rz * s) * SQ;
          lamb.rotation.y = lambHome.yaw + side * Math.PI / 2;
          lambParts.body.position.y = Math.abs(Math.sin(f * Math.PI * 2)) * 0.09;
        }
      } else {                                   // standing still, looking about
        if (shop.open) lamb.rotation.y += H.angDiff(lamb.rotation.y, Math.atan2(shop.fx, shop.fz)) * Math.min(1, dt * 6);
        lambParts.body.position.y = 0;
        lambParts.head.rotation.x = Math.sin(t * 1.1) > 0.75 ? 0.5 : 0;      // now and then it puts its head down to the grass
        lambT -= shop.open ? 0 : dt;
        if (lambT <= 0) {
          a = lamb.rotation.y;
          lambHome = { x: lamb.position.x, z: lamb.position.z, yaw: a, fx: Math.sin(a), fz: Math.cos(a), rx: Math.sin(a + Math.PI / 2), rz: Math.cos(a + Math.PI / 2) };
          lambLap = 0.0001;
        }
      }
      lamb.position.y = H.groundY(lamb.position.x, lamb.position.z, p.y + 1.5);
    } else { lambHome = null; lambLap = 0; }

    /* the shaggy calf ambles along behind the child. When the child stands still it waits a little, and then counts as a
       tally is kept: four stamps of one front hoof, and a little jump for the fifth */
    calf.visible = fam === 'calf';
    if (calf.visible) {
      var ax = Math.sin(p.facing), az = Math.cos(p.facing), beat, f;
      if (shop.open) { tx = p.x + shop.fz * 0.95 + shop.fx * 0.5; tz = p.z - shop.fx * 0.95 + shop.fz * 0.5; }
      else { tx = p.x - ax * 1.2 - az * 0.6; tz = p.z - az * 1.2 + ax * 0.6; }
      dx = tx - calf.position.x; dz = tz - calf.position.z; dist = Math.hypot(dx, dz);
      if (dist > 12) { calf.position.x = tx; calf.position.z = tz; dist = 0; }
      calfParts.leg.position.y = 0.07;
      if (dist > 0.35) {                         // the child has moved on: amble after them
        calfCount = 0; calfT = 2.5;
        k = Math.min(1, Math.min(9, dist * 4.5) * dt / dist);
        calf.position.x += dx * k; calf.position.z += dz * k;
        calf.rotation.y += H.angDiff(calf.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 10);
        calfParts.body.position.y = Math.abs(Math.sin(t * 10)) * 0.035;
        calfParts.head.rotation.x = 0.1;
      } else if (calfCount > 0) {                // counting: one, two, three, four, and up for five
        calfCount += dt / 2.8;
        if (calfCount >= 1) { calfCount = 0; calfT = 4 + Math.random() * 3; calfParts.body.position.y = 0; }
        else {
          beat = Math.floor(calfCount * 5); f = calfCount * 5 - beat;
          if (beat < 4) { calfParts.leg.position.y = 0.07 + Math.sin(Math.min(1, f * 1.6) * Math.PI) * 0.05; calfParts.body.position.y = 0; calfParts.head.rotation.x = 0.25; }
          else { calfParts.body.position.y = Math.sin(f * Math.PI) * 0.13; calfParts.head.rotation.x = -0.25; }
        }
      } else {                                   // standing still, with its head down to the grass now and then
        if (shop.open) calf.rotation.y += H.angDiff(calf.rotation.y, Math.atan2(shop.fx, shop.fz)) * Math.min(1, dt * 6);
        calfParts.body.position.y = 0;
        calfParts.head.rotation.x = Math.sin(t * 0.9) > 0.7 ? 0.55 : 0.1;
        calfT -= shop.open ? 0 : dt;
        if (calfT <= 0) calfCount = 0.0001;
      }
      calf.position.y = H.groundY(calf.position.x, calf.position.z, p.y + 1.5);
    } else calfCount = 0;

    /* the hermit crab scuttles along at the child's side, sideways, as crabs go. When the child stands still it keeps
       count: three steps on and one step back, three on and one back, until it has wandered off and must scuttle home */
    crab.visible = fam === 'crab';
    if (crab.visible) {
      var qx = Math.sin(p.facing), qz = Math.cos(p.facing), way;
      if (shop.open) { tx = p.x + shop.fz * 0.95 + shop.fx * 0.5; tz = p.z - shop.fx * 0.95 + shop.fz * 0.5; }
      else { tx = p.x - qx * 0.45 - qz * 0.95; tz = p.z - qz * 0.45 + qx * 0.95; }
      dx = tx - crab.position.x; dz = tz - crab.position.z; dist = Math.hypot(dx, dz);
      if (dist > 12) { crab.position.x = tx; crab.position.z = tz; dist = 0; }
      if (dist > 0.8 || (crabRun && dist > 0.1)) {
        crabRun = true; crabStep = 0; crabT = 0.7;
        k = Math.min(1, Math.min(8.5, 1.5 + dist * 4) * dt / dist);
        crab.position.x += dx * k; crab.position.z += dz * k;
        crab.rotation.y += H.angDiff(crab.rotation.y, Math.atan2(dx, dz) + Math.PI / 2) * Math.min(1, dt * 10);
        a = t * 24;
      } else {
        crabRun = false;
        a = 0;
        if (shop.open) crab.rotation.y += H.angDiff(crab.rotation.y, Math.atan2(shop.fx, shop.fz)) * Math.min(1, dt * 6);
        else {
          crabT -= dt;
          if (crabT <= 0) {
            way = crabStep % 4 === 3 ? -1 : 1;
            crabT = crabStep % 4 === 3 ? 0.9 : 0.34;
            crabStep++;
            crab.position.x += Math.cos(crab.rotation.y) * 0.11 * way; crab.position.z -= Math.sin(crab.rotation.y) * 0.11 * way;
          }
          if (crabT > 0.18 && crabT < 0.34) a = t * 24;
        }
      }
      crabParts.legs.forEach(function (leg, n) { leg.rotation.z = -leg.userData.side * (0.5 + (a ? Math.sin(a + n * 1.1) * 0.35 : 0)); });
      crabParts.body.position.y = a ? Math.abs(Math.sin(a * 0.5)) * 0.012 : 0;
      crab.position.y = H.groundY(crab.position.x, crab.position.z, p.y + 1.5);
    }

    /* the wood owl glides at the child's other shoulder. Left in peace, it shows what an owl's neck can do:
       a quarter turn, a half turn, three quarters, and then back the way it came */
    owl.visible = fam === 'owl';
    if (owl.visible) {
      var ox = Math.sin(p.facing), oz = Math.cos(p.facing);
      if (shop.open) { tx = p.x + shop.fz * 0.95 + shop.fx * 0.5; tz = p.z - shop.fx * 0.95 + shop.fz * 0.5; ty = p.y + 1.3; }
      else { tx = p.x + oz * 0.8 - ox * 0.35; tz = p.z - ox * 0.8 - oz * 0.35; ty = p.y + 1.72; }
      k = 1 - Math.exp(-dt * 4);
      dx = tx - owl.position.x; dz = tz - owl.position.z; dist = Math.hypot(dx, dz);
      if (dist > 25) { owl.position.set(tx, ty, tz); dx = dz = dist = 0; }
      owl.position.x += dx * k; owl.position.z += dz * k; owl.position.y += (ty + Math.sin(t * 2.1) * 0.05 - owl.position.y) * k;
      var gliding = dist > 0.35;
      a = gliding ? Math.atan2(dx, dz) : (shop.open ? Math.atan2(shop.fx, shop.fz) : p.facing);
      owl.rotation.y += H.angDiff(owl.rotation.y, a) * Math.min(1, dt * (gliding ? 7 : 3));
      owlParts.body.rotation.x += ((gliding ? Math.min(0.5, dist * 0.25) : 0) - owlParts.body.rotation.x) * Math.min(1, dt * 5);      // it leans into a glide
      a = gliding ? Math.sin(t * 10) * 0.75 : 0.1 + Math.sin(t * 5) * 0.4;
      owlParts.wings[0].rotation.z = -a; owlParts.wings[1].rotation.z = a;
      if (gliding) { owlStep = 0; owlT = 2.5; }
      else { owlT -= dt; if (owlT <= 0) { owlStep = (owlStep + 1) % 4; owlT = owlStep ? 0.8 : 4.5; } }
      owlParts.head.rotation.y += (owlStep * Math.PI / 2 - owlParts.head.rotation.y) * Math.min(1, dt * 9);
    }

    /* the spark-moth leads the way to the nearest spark not yet found */
    moth.visible = fam === 'moth';
    if (moth.visible) {
      mothT -= dt;
      if (mothT <= 0) { mothT = 0.3; mothGoal = shop.open ? null : nearestSpark(p, 70); }
      s = mothGoal && !mothGoal.taken ? mothGoal : null;
      if (shop.open) { tx = p.x + shop.fz * 0.75 + shop.fx * 0.4; tz = p.z - shop.fx * 0.75 + shop.fz * 0.4; ty = p.y + 1.35; }
      else if (s) {
        dx = s.x - p.x; dz = s.z - p.z; dist = Math.hypot(dx, dz) || 1;
        if (dist < 5) { a = t * 2.4; tx = s.x + Math.cos(a) * 0.75; tz = s.z + Math.sin(a) * 0.75; ty = s.y + 0.35; }     // close by: it circles the spark
        else { k = Math.min(3.2, dist - 1.5); tx = p.x + dx / dist * k; tz = p.z + dz / dist * k; ty = p.y + 1.5 + H.clamp((s.y - p.y - 1) * 0.2, -0.4, 1.6); }
      } else { a = t * 0.9; tx = p.x + Math.cos(a) * 0.85; tz = p.z + Math.sin(a) * 0.85; ty = p.y + 1.55; }
      k = 1 - Math.exp(-dt * 4.5);
      dx = tx - moth.position.x; dz = tz - moth.position.z;
      if (Math.hypot(dx, dz) > 30) { moth.position.set(tx, ty, tz); dx = dz = 0; }
      moth.position.x += dx * k; moth.position.z += dz * k; moth.position.y += (ty - moth.position.y) * k;
      if (Math.hypot(dx, dz) > 0.05) moth.rotation.y += H.angDiff(moth.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
      if (twirl > 0) { twirl -= dt; moth.rotation.y += dt * 15; moth.position.y += Math.sin((1.3 - twirl) / 1.3 * Math.PI) * dt * 2.4; }
      a = 0.25 + Math.abs(Math.sin(t * 17)) * 1.0;
      mothWings[0].rotation.z = a; mothWings[1].rotation.z = -a;
      moth.children[moth.children.length - 1].position.y = Math.sin(t * 11) * 0.02;
    }

    /* the bell collar tinkles when the hatchling is on the move */
    if (lastDragon == null) lastDragon = d.pos.clone();
    dist = lastDragon.distanceTo(d.pos) / Math.max(dt, 0.001);
    lastDragon.copy(d.pos);
    bellT -= dt;
    if (wear.look.neck === 'bell' && d.group.visible && dist > 2.2 && bellT <= 0) { bellT = 0.9 + Math.random() * 0.8; H.sfx.play('bell'); }

    /* the traders bob on their feet, and wave when the child comes near */
    for (i = 0; i < H.stalls.length; i++) {
      s = H.stalls[i];
      s.trader.position.y = s.top + Math.abs(Math.sin(t * 1.5 + i)) * 0.02;
      s.sign.rotation.y = t * 1.2;
      dist = Math.hypot(p.x - s.x, p.z - s.z);
      a = dist < 9 && !shop.open ? 2.5 + Math.sin(t * 7) * 0.35 : 0.15;
      s.arm.rotation.z += (a - s.arm.rotation.z) * Math.min(1, dt * 6);
    }
  };

  /* ---------- the shop itself ---------- */
  var GREET = ['Sparks for wares! Try anything on before you buy.', 'Welcome back. Have a look, there is no hurry.', 'Everything on the counter is for trying.'];
  var THANKS = ['A fine choice.', 'It suits you both.', 'Wear it well.', 'Sold! Come again when your pockets are jingling.'];

  /* Does the panel stand beside the view, or lie along the bottom of it (a phone, or a tablet held upright)? */
  shop.beside = function () {
    var r = $('shop').getBoundingClientRect();
    return r.width > 0 ? r.width < root.innerWidth * 0.8 : H.camera.aspect >= 1;
  };
  /* Stand the camera in front of the child and the dragon, leaving room for the panel. */
  function aim() {
    var p = H.player, wide = shop.beside(), dist = wide ? 5.2 : 6.4, side = wide ? 1.3 : 0, up = wide ? 1.9 : 2.3, low = wide ? 0.95 : -0.5, fx = shop.fx, fz = shop.fz, rx = fz, rz = -fx;
    shop.wide = wide;
    if (shop.atNest) { H.nest.aim(); return; }                  // at the nest the camera looks at the nest, and the dragon stays where it is
    if (shop.looking()) {
      /* Something for the nest is being looked at. It stands at the child's other side, so the camera backs off
         until the dragon, the child and the thing all fit in the part of the screen that the panel leaves free. */
      var free = wide ? Math.max(0.3, $('shop').getBoundingClientRect().left / root.innerWidth) : 1;
      var half = Math.tan(H.camera.fov * Math.PI / 360) * H.camera.aspect;        // half the width of the view, one metre from the camera
      if (wide) { dist = Math.max(dist, 4.9 / (2 * half * free)); side = 0.37 + (1 - free) * half * dist; up *= dist / 5.2; }
      else { dist = 7.4; up = 2.6; low = -0.9; }
    }
    H.cam.setOverride(new THREE.Vector3(p.x + fx * dist, p.y + up, p.z + fz * dist),
      new THREE.Vector3(p.x + rx * side, p.y + low, p.z + rz * side), 0.7);
    H.dragon.script(new THREE.Vector3(p.x - rx * 0.95 - fx * 0.3, p.y + 1.2 + H.dragon.size * 0.3, p.z - rz * 0.95 - fz * 0.3),
      new THREE.Vector3(p.x + fx * dist, p.y + 1.5, p.z + fz * dist));
  }
  shop.onResize = function () { if (shop.open) aim(); };

  function hexCss(n) { return '#' + ('000000' + n.toString(16)).slice(-6); }

  function render() {
    var st = H.state.shop, purse = H.sparkCount(), stall = shop.stall, home = shop.atNest, isle = stall ? stall.isle : null, html = '', any = false, back;
    $('shop-h').textContent = stall ? 'The trader\'s stall' : (home ? 'Your nest' : 'Your outfits');
    $('shop-sparks').textContent = purse;
    KINDS.forEach(function (kind) {
      /* A stall shows everything. Away from one, what is owned: things for the nest at the nest, the rest anywhere. */
      var rows = STOCK.filter(function (it) { return it.kind === kind.id && (stall || (st.owned[it.id] && (kind.id === 'nest') === home)); });
      if (!rows.length) return;
      any = true;
      html += '<h3>' + kind.name + '</h3>';
      rows.forEach(function (it) {
        var owned = !!st.owned[it.id], worn = st.worn[it.slot] === it.id, tried = trying[it.slot] === it.id, why = shop.whyNot(st, it.id, isle, purse), acts;
        if (owned && stall && kind.id === 'nest') acts = '<small class="elsewhere">At your nest</small>';       // it is set out or packed away at the nest itself
        else if (owned) acts = '<button class="tool' + (worn ? ' ghost' : '') + '" type="button" data-act="wear">' + (worn ? kind.off : kind.on) + '</button>';
        else {
          acts = '<button class="tool ghost" type="button" data-act="try" aria-pressed="' + tried + '">' + (tried ? 'Stop' : kind.tryIt) + '</button>';
          if (why === 'elsewhere') acts += '<small class="elsewhere">Sold ' + shop.where(it.at) + '</small>';
          else acts += '<button class="tool go" type="button" data-act="buy" aria-label="Buy for ' + it.price + ' sparks"' + (why ? ' disabled title="Not enough sparks yet"' : '') + '>Buy ' + it.price + '</button>';
        }
        html += '<div class="ware' + (worn ? ' worn' : '') + (tried ? ' trying' : '') + '" data-id="' + it.id + '"><i class="swatch" style="background:' + hexCss(it.hex) + '"></i>' +
          '<div><b>' + H.escapeHTML(it.name) + (it.perk ? '<em>helper</em>' : '') + '</b><small>' + H.escapeHTML(it.note) + '</small></div><div class="ware-acts">' + acts + '</div></div>';
      });
    });
    $('shop-note').textContent = stall ? 'Try anything before you buy. Sparks come from exploring, dens, wonders and Elders.'
      : (home ? 'Put things out or pack them away. The traders\' stalls sell more for the nest.'
        : (any ? 'Change what you and your dragon wear. The traders\' stalls sell more.' : 'Nothing here yet. Every isle has a trader\'s stall where the path begins.'));
    back = home && H.nest ? H.nest.flyLabel() : '';
    if (back) html += '<p class="shop-fly"><button class="tool" type="button" data-fly="1">' + H.escapeHTML(back) + '</button></p>';
    $('shop-list').innerHTML = html;
  }

  function act(id, what) {
    var st = H.state.shop, it = byId[id], p = H.player;
    if (!it || !shop.open) return;
    if (what === 'try') {
      var was = trying[it.slot] === id;
      if (it.kind === 'nest') STOCK.forEach(function (s) { if (s.kind === 'nest') delete trying[s.slot]; });      // one thing for the nest is looked at at a time
      if (was) delete trying[it.slot]; else trying[it.slot] = id;
      H.sfx.play('pick');
    } else if (what === 'buy') {
      if (!shop.buy(st, id, shop.stall ? shop.stall.isle : null, H.sparkCount())) { H.sfx.play('no'); return; }
      delete trying[it.slot];
      H.sfx.play('coin');
      H.fx.burst(p.x, p.y + 1.2, p.z, 0xffd24a, 22, 2.4, 0.8, 2);
      if (it.kind === 'nest') H.ui.say('Trader', shop.stall && shop.stall.isle === 0 ? 'It is set out at your nest, just down the beach.' : 'I will have it carried to your nest on Meadow Isle. Your journal has a way to fly home and see it.', 7);
      else H.ui.say('Trader', THANKS[(Math.random() * THANKS.length) | 0], 4);
      H.save();
    } else if (what === 'wear') {
      if (!shop.toggle(st, id)) return;
      delete trying[it.slot];
      H.sfx.play('pick');
      H.save();
    } else return;
    if (it.kind === 'glider') leafUntil = nowT + 2.5;
    wear.apply();
    if (it.kind === 'nest' && shop.stall) aim();                    // make room for the thing being looked at, or take the room back
    render();
  }

  /* Open the shop at a stall, or with no stall as a wardrobe of what is already owned: outfits anywhere,
     or (where = 'nest') the things set out at the nest, with the camera on the nest. */
  shop.openAt = function (stall, where) {
    var p = H.player, c = H.camera.position, fx, fz, n;
    if (shop.open || H.mode !== 'play') return false;
    shop.open = true; shop.stall = stall || null; shop.atNest = !stall && where === 'nest';
    if (stall) { fx = stall.fx; fz = stall.fz; H.placePlayer(stall.x + fx * 2.9, stall.z + fz * 2.9, Math.atan2(fx, fz)); }
    else { fx = c.x - p.x; fz = c.z - p.z; n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n; if (!shop.atNest) p.facing = Math.atan2(fx, fz); p.vx = p.vz = 0; }
    shop.fx = fx; shop.fz = fz;
    p.frozen = true;
    H.setMode('shop');
    render();
    $('shop').hidden = false;
    $('shop-list').scrollTop = 0;
    aim();                                                          // after the panel is up: at the nest the camera is aimed past it
    if (stall) H.ui.say('Trader', GREET[stall.met ? 1 + ((Math.random() * 2) | 0) : 0], 6);
    if (stall) stall.met = true;
    return true;
  };

  shop.close = function () {
    if (!shop.open) return;
    shop.open = false; shop.stall = null; shop.atNest = false;
    trying = {};
    H.showLeaf = false;
    wear.apply();
    $('shop').hidden = true;
    H.cam.clearOverride(0.8);
    H.dragon.follow();
    H.player.frozen = false;
    H.setMode('play');
    H.save();
  };

  function wire() {
    $('shop-list').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-act]') : null, row = b ? b.closest('.ware') : null;
      if (b && row && !b.disabled) { H.sfx.init(); act(row.getAttribute('data-id'), b.getAttribute('data-act')); return; }
      if (e.target.closest && e.target.closest('button[data-fly]')) { H.sfx.init(); shop.close(); H.nest.fly(); }
    });
    $('shop-close').addEventListener('click', shop.close);
  }
})(typeof window !== 'undefined' ? window : globalThis);
