// Checks the pure parts of The Hatchling: every den variant on the first five isles is solvable under the puzzle rules
// (Frostfell's are solved in check_frost.js, Longstrand's in check_strand.js, those of Patchwork Downs in check_downs.js and Cairn Moor's in check_moor.js),
// the holes fit on their bridges, every carving in a lantern ring is true to its label,
// and the heights of the isles are what the design assumes.
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..');
['util.js', 'frac.js', 'ring.js', 'ratio.js', 'balance.js', 'dens.js', 'wood.js', 'sand.js', 'jungle.js', 'frost.js', 'line.js', 'strand.js', 'plot.js', 'downs.js', 'cairn.js', 'moor.js', 'isles.js', 'terrain.js', 'music.js', 'shop.js', 'folk.js', 'cloud.js', 'ending.js', 'replay.js'].forEach(f => require(path.join(dir, 'js', f)));
const H = globalThis.H, F = H.F, W = H.W;
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL: ' + msg); } };

// Can `factor` be written as a product of allowed cuts?
function cutPath(factor, cuts) {
  if (factor === 1) return [];
  for (const c of cuts) if (factor % c === 0) { const rest = cutPath(factor / c, cuts); if (rest) return [c].concat(rest); }
  return null;
}

// ---------- Split and Fuse: fractions ----------
function solveFrac(v) {
  // find the smallest common unit 1/D every piece can be cut down to and every hole is a whole count of
  let D = 0;
  for (let cand = 1; cand <= 144 && !D; cand++) {
    if (!v.gaps.every(g => cand % g[1] === 0)) continue;
    const ps = v.pieces.map(p => (cand % p[1] === 0) ? cutPath(cand / p[1], v.cuts) : null);
    if (ps.every(Boolean)) D = cand;
  }
  if (!D) return 'no common unit';
  const m = new H.PuzzleModel(v.pieces, v.gaps, v.cuts);
  // break fused starting pieces, then cut every unit down to 1/D
  m.pieces.slice().forEach(p => { if (p.n > 1) m.breakApart(p.id); });
  let guard = 0;
  while (m.pieces.some(p => p.d !== D) && guard++ < 500) {
    const p = m.pieces.find(q => q.d !== D);
    const cp = cutPath(D / p.d, v.cuts);
    if (!cp || !m.split(p.id, cp[0])) return 'cannot cut ' + p.n + '/' + p.d;
  }
  for (const g of v.gaps) {
    const need = g[0] * D / g[1];
    const ids = m.pieces.slice(0, need).map(p => p.id);
    if (ids.length < need) return 'not enough wood';
    const plank = need === 1 ? m.get(ids[0]) : m.fuse(ids);
    if (!plank) return 'fuse failed';
    const res = m.place(plank.id);
    if (!res || !res.ok) return 'place failed';
  }
  if (!m.filled.every(Boolean)) return 'holes left';
  if (m.mistakes !== 0) return 'solver made mistakes';
  return null;
}

// ---------- Forge: whole numbers ----------
// Plan: give every hole a row size, taking rows of that size from the stone and cracking bigger rows when short.
function planWhole(v) {
  function go(gi, avail) {
    if (gi === v.gaps.length) return [];
    const len = v.gaps[gi][0], o = v.gaps[gi][1] || {};
    const sizes = [];
    for (let r = len; r >= 1; r--) {
      if (len % r) continue;
      if (o.seg && r !== o.seg) continue;
      if (o.many && r === len) continue;
      sizes.push(r);
    }
    for (const r of sizes) {
      const need = len / r;
      const sources = [...new Set(avail.filter(d => d > r && d % r === 0 && cutPath(d / r, v.cuts)))].sort((a, b) => a - b);
      // try: no cracking, then cracking rows of one source size at a time
      for (const src of [0].concat(sources)) {
        const left = avail.slice(), cracked = [];
        let have = left.filter(d => d === r).length;
        while (src && have < need && left.indexOf(src) >= 0) {
          left.splice(left.indexOf(src), 1); cracked.push(src);
          for (let j = 0; j < src / r; j++) left.push(r);
          have += src / r;
        }
        if (have < need) continue;
        for (let j = 0; j < need; j++) left.splice(left.indexOf(r), 1);
        const rest = go(gi + 1, left);
        if (rest) return [{ gap: gi, r: r, need: need, crack: cracked }].concat(rest);
      }
    }
    return null;
  }
  return go(0, v.pieces.map(p => p[1]));
}

function solveWhole(v) {
  if (!v.pieces.every(p => p[0] === 1)) return 'forge variants must start from single rows';
  const plan = planWhole(v);
  if (!plan) return 'no plan found';
  const m = new H.PuzzleModel(v.pieces, v.gaps, v.cuts, 'whole');
  function crackDown(id, cuts) {
    if (!cuts.length) return true;
    const parts = m.split(id, cuts[0]);
    return !!parts && parts.every(p => crackDown(p.id, cuts.slice(1)));
  }
  for (const step of plan) {
    for (const src of step.crack) {
      const p = m.pieces.find(q => q.n === 1 && q.d === src);
      if (!p || !crackDown(p.id, cutPath(src / step.r, v.cuts))) return 'cannot crack ' + src + ' into ' + step.r + 's';
    }
    const ids = m.pieces.filter(q => q.n === 1 && q.d === step.r).slice(0, step.need).map(q => q.id);
    if (ids.length < step.need) return 'not enough rows of ' + step.r;
    const chain = step.need === 1 ? m.get(ids[0]) : m.fuse(ids);
    if (!chain) return 'forge failed';
    const res = m.place(chain.id, step.gap);
    if (!res || !res.ok) return 'place failed in hole ' + step.gap;
  }
  if (!m.filled.every(Boolean)) return 'holes left';
  if (m.mistakes !== 0) return 'solver made mistakes';
  return null;
}

// ---------- every den, every level ----------
const STONE = 8.1;            // usable width of the work stone
function stoneRows(lens) { let x = 0, rowsUsed = 1; lens.forEach(len => { if (x > 0 && x + len > STONE + 1e-6) { rowsUsed++; x = 0; } x += len + 0.2; }); return rowsUsed; }

H.DENS.filter(den => den.power === 'fuse' || den.power === 'forge').forEach(den => {       // the bridges of Meadow Isle and Cinder Isle: the rings, the courts and the balances come further down
  const forge = den.power === 'forge';
  const L = den.kind === 'elder' ? 31.9 : W.BRIDGE_L, SEP = den.sep || 1.3;
  ok(den.beats.every(b => b.variants.length === H.LEVELS), den.id + ' needs one variant for each of the ' + H.LEVELS + ' levels');
  ok(den.isle === (forge ? 1 : 0) && den.slot >= 0 && den.slot <= 5, den.id + ' is on the wrong isle or slot');
  for (let level = 0; level < H.LEVELS; level++) {
    let total = 0;
    den.beats.forEach((beat, bi) => {
      const v = beat.variants[level], tag = den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1), unit = v.unit || den.unit;
      const lenOfGap = g => forge ? g[0] * unit : g[0] / g[1] * unit;
      const lenOfPiece = p => forge ? p[0] * p[1] * unit : p[0] / p[1] * unit;
      const err = forge ? solveWhole(v) : solveFrac(v);
      ok(!err, tag + ': ' + err);
      const lens = v.gaps.map(lenOfGap);
      total += lens.reduce((s, x) => s + x, 0) + SEP * (lens.length - 1);
      // what lies on the work stone must fit, and so must the longest chain that will ever be forged
      ok(Math.max.apply(null, v.pieces.map(lenOfPiece)) <= STONE, tag + ': a piece is too long for the work stone');
      ok(Math.max.apply(null, lens) <= STONE, tag + ': a hole is longer than the work stone');
      ok(stoneRows(v.pieces.map(lenOfPiece)) <= 3, tag + ': too much on the work stone');
      ['ask', 'hint1'].forEach(key => {
        const text = typeof beat[key] === 'function' ? beat[key](v) : beat[key];
        ok(typeof text === 'string' && text.length > 10 && text.indexOf('undefined') < 0 && text.indexOf(String.fromCharCode(8212)) < 0, tag + ': bad ' + key + ' text');
      });
      if (typeof beat.rune === 'function') ok(beat.rune(v).indexOf('undefined') < 0, tag + ': bad rune');
      if (forge) {
        const whole = v.pieces.reduce((s, p) => s + p[0] * p[1], 0), holes = v.gaps.reduce((s, g) => s + g[0], 0);
        ok(whole >= holes, tag + ': fewer gems than the holes need');
      }
    });
    const space = (L - total) / (den.beats.length + 1);
    ok(space >= 1.2, den.id + ' level ' + (level + 1) + ': only ' + space.toFixed(2) + ' m of deck between holes');
  }
  ok(den.dreams.length >= 1 && den.dreams.every(d => d.length >= 2 && (!forge || d.scale > 0)), den.id + ' has no worked example');
});

// A plank the saved game has lost is put back: no hole of a finished part stays open, and what is put back fits the hole's own rule.
(function () {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let mended = 0;
  H.DENS.filter(den => den.power === 'fuse' || den.power === 'forge').forEach(den => {
    const forge = den.power === 'forge';
    for (let level = 0; level < H.LEVELS; level++) {
      const gaps = [], tag = den.id + ' level ' + (level + 1);        // the holes as the bridge lays them out (world.js)
      den.beats.forEach((beat, bi) => beat.variants[level].gaps.forEach(g => gaps.push({ a: g[0], b: forge ? 1 : g[1], opt: forge ? (g[1] || {}) : {}, beat: bi, def: g })));
      const all = H.wholeFills(gaps, den.beats.length, [], forge);
      ok(all.length === gaps.length && all.every((f, i) => f[0] === i), tag + ': a finished bridge with nothing on record is not made whole');
      all.forEach(f => {
        const m = new H.PuzzleModel([], [gaps[f[0]].def], [], forge ? 'whole' : 'frac');
        ok(Number.isInteger(f[1]) && Number.isInteger(f[2]) && f[1] >= 1 && f[2] >= 1 && m.judge({ n: f[1], d: f[2] }, m.gaps[0]) === 'fit', tag + ' hole ' + (f[0] + 1) + ': the plank put back does not fit');
        mended++;
      });
      // only finished parts are touched, and what the record holds is kept as it is
      const first = H.wholeFills(gaps, 1, [], forge);
      ok(first.length === gaps.filter(g => g.beat === 0).length && first.every(f => gaps[f[0]].beat === 0), tag + ': a part not yet finished was filled');
      const kept = gaps.map((g, i) => [i, 7, 9]);
      ok(same(H.wholeFills(gaps, den.beats.length, kept, forge), kept), tag + ': fillings on record were changed');
      ok(H.wholeFills(gaps, 0, [], forge).length === 0, tag + ': an untouched bridge was filled');
    }
  });
  ok(same(H.wholeFills([{ a: 12, b: 1, opt: { many: true }, beat: 0 }, { a: 7, b: 1, opt: { many: true }, beat: 0 }, { a: 12, b: 1, opt: { seg: 3 }, beat: 0 }, { a: 5, b: 1, opt: {}, beat: 0 }], 1, [], true),
    [[0, 2, 6], [1, 7, 1], [2, 4, 3], [3, 1, 5]]), 'a crystal hole is not refilled the plainest way its rule allows');
  ok(same(H.wholeFills([{ a: 3, b: 4, opt: {}, beat: 0 }, { a: 1, b: 2, opt: {}, beat: 1 }], 2, [[1, 2, 4], [9, 1, 1], [1, 5, 5]], false), [[1, 2, 4], [0, 3, 4]]),
    'a lost plank is not put back beside the ones on record');
  console.log('bridges: ' + mended + ' holes can be made whole again from the record, each with a filling its hole accepts');
})();

// what each Forge den is meant to teach must actually be forced by its numbers
(function () {
  const den = id => H.denById(id);
  den('forge3').beats.forEach((beat, bi) => beat.variants.forEach((v, level) => {
    const d = v.pieces[0][1], hole = v.gaps[0][0];
    let direct = false;
    for (let k = 1; k <= v.pieces.length; k++) if (k * d === hole) direct = true;
    ok(!direct, 'forge3 beat ' + (bi + 1) + ' level ' + level + ' can be solved without cracking');
  }));
  den('forge4').beats.forEach((beat, bi) => beat.variants.forEach((v, level) => {
    const prime = v.gaps[1][0], comp = v.gaps[0][0], tag = 'forge4 beat ' + (bi + 1) + ' level ' + level;
    ok(F.isPrime(prime) && !F.isPrime(comp), tag + ': needs one prime and one composite');
    ok(v.cuts.every(c => prime % c !== 0), tag + ': the prime row can be cracked');
    ok(v.cuts.some(c => comp % c === 0 && c < comp), tag + ': the composite row cannot be cracked');
  }));
  den('forge5').beats.forEach((beat, bi) => beat.variants.forEach((v, level) => {
    const a = v.gaps[0][1].seg, b = v.gaps[1][1].seg, tag = 'forge5 beat ' + (bi + 1) + ' level ' + level;
    ok(v.gaps[0][0] === F.lcm(a, b) && v.gaps[1][0] === F.lcm(a, b), tag + ': the holes are not the first meeting number');
    ok(v.cuts.length === 0, tag + ': no cracking in this den');
  }));
})();

// the model's own rules: fractions
(function () {
  const m = new H.PuzzleModel([[1, 2], [1, 3]], [[5, 6]], [2, 3, 4]);
  const a = m.pieces[0].id, b = m.pieces[1].id;
  ok(m.canFuse([a, b]).why === 'size', 'unlike pieces must refuse to fuse');
  const short = m.place(a);
  ok(short && !short.ok && short.kind === 'short' && m.mistakes === 1, 'a half is too short for 5/6');
  const s1 = m.split(a, 3), s2 = m.split(b, 2);
  ok(s1.length === 3 && s2.length === 2 && m.pieces.every(p => p.d === 6), 'both become sixths');
  const plank = m.fuse(m.pieces.map(p => p.id));
  ok(plank.n === 5 && plank.d === 6, 'five sixths fused');
  ok(!m.canSplit(plank.id, 2), 'a fused plank cannot be split');
  const res = m.place(plank.id);
  ok(res.ok && res.done, '5/6 fits');
  const m2 = new H.PuzzleModel([[1, 1]], [[1, 2]], [4]);
  m2.split(m2.pieces[0].id, 4);
  const two = m2.fuse(m2.pieces.slice(0, 2).map(p => p.id));
  ok(m2.place(two.id).ok, '2/4 fits a 1/2 hole');
  const m3 = new H.PuzzleModel([[1, 1]], [[1, 2]], [2, 3]);
  const long = m3.place(m3.pieces[0].id);
  ok(!long.ok && long.kind === 'long', 'a whole log is too long for 1/2');
  const parts = m3.split(m3.pieces[0].id, 2); const f = m3.fuse(parts.map(p => p.id));
  ok(m3.breakApart(f.id).length === 2, 'break apart restores the parts');
})();

// the model's own rules: whole numbers
(function () {
  const m = new H.PuzzleModel([[1, 6], [1, 5]], [[6, { many: true }], [5, {}]], [2, 3], 'whole');
  const six = m.pieces[0].id, five = m.pieces[1].id;
  ok(m.splitWhy(five, 2) === 'uneven' && m.splitWhy(five, 3) === 'uneven', '5 must not crack into 2 or 3');
  ok(m.splitWhy(six, 4) === 'cut', 'a cut the den does not offer is refused');
  ok(m.canFuse([six, five]).why === 'size', 'rows of different lengths must refuse to forge');
  const form = m.place(six, 0);
  ok(form && !form.ok && form.kind === 'form' && m.mistakes === 1, 'an uncracked 6 is the right length but the wrong make-up');
  const long = m.place(six, 1);
  ok(!long.ok && long.kind === 'long', '6 is too long for a hole of 5');
  const threes = m.split(six, 2);
  ok(threes.length === 2 && threes.every(p => p.n === 1 && p.d === 3), '6 cracks into two rows of 3');
  const short = m.place(threes[0].id, 0);
  ok(!short.ok && short.kind === 'short', 'one row of 3 is too short for 6');
  const chain = m.fuse(threes.map(p => p.id));
  ok(chain.n === 2 && chain.d === 3 && m.len(chain) === 6, 'two rows of 3 forge into a chain of 6');
  ok(m.splitWhy(chain.id, 2) === '' && m.splitWhy(chain.id, 3) === '', 'a chain of 6 gems can be cracked again as one row of 6');
  ok(m.place(chain.id).ok, 'the chain goes to the hole it fits');
  const last = m.place(five);
  ok(last.ok && last.done, 'the prime row fills the plain hole');
  const s = new H.PuzzleModel([[1, 2], [1, 2], [1, 2], [1, 3], [1, 3]], [[6, { seg: 2 }], [6, { seg: 3 }]], [], 'whole');
  const twos = s.fuse(s.pieces.filter(p => p.d === 2).map(p => p.id)), th = s.fuse(s.pieces.filter(p => p.d === 3).map(p => p.id));
  const wrong = s.place(twos.id, 1);
  ok(!wrong.ok && wrong.kind === 'form', 'rows of 2 are refused by the hole for rows of 3');
  ok(s.place(twos.id).ok && s.place(th.id).ok && s.filled.every(Boolean), 'each chain finds its own twin hole');
  ok(F.isPrime(2) && F.isPrime(7) && F.isPrime(11) && !F.isPrime(1) && !F.isPrime(9) && !F.isPrime(21), 'isPrime');
})();

// equal lengths count as equal, so a wrong cut can be mended
(function () {
  // the case a player reported: a log cut into fifths by mistake, then one fifth cut into 8, with a hole of 5/8 to fill
  const m = new H.PuzzleModel([[1, 1]], [[5, 8]], [2, 3, 4, 5, 6, 8]);
  const fifths = m.split(m.pieces[0].id, 5), fortieths = m.split(fifths[4].id, 8);
  const small = m.fuse(fortieths.map(p => p.id));
  ok(small.n === 8 && small.d === 40, '8 fortieths fuse into 8/40');
  ok(m.canFuse([small.id, fifths[0].id]).ok, '8/40 is one fifth, so it must join a fifth');
  const big = m.fuse(fifths.slice(0, 4).map(p => p.id)), chk = m.canFuse([big.id, small.id]);
  ok(chk.ok && chk.mixed && chk.n === 5 && chk.d === 5, '4/5 and 8/40 must join into 5/5');
  const whole = m.fuse([big.id, small.id]);
  ok(whole.n === 5 && whole.d === 5 && m.pieces.length === 1, '4/5 and 8/40 fused into 5/5');
  ok(m.unitOf(whole) === 1 && m.splitWhy(whole.id, 8) === '', '5/5 can be split like a whole log');
  const eighths = m.split(whole.id, 8);
  ok(eighths.length === 8 && eighths.every(p => p.n === 1 && p.d === 8), '5/5 split into eighths');
  const res = m.place(m.fuse(eighths.slice(0, 5).map(p => p.id)).id);
  ok(res.ok && res.done && m.mistakes === 0, 'the mended log fills the 5/8 hole with no misses');

  // loose pieces of two sizes, picked all at once
  const a = new H.PuzzleModel([[1, 1]], [[5, 8]], [2, 3, 4, 5, 6, 8]);
  const f = a.split(a.pieces[0].id, 5), tiny = a.split(f[4].id, 8);
  ok(!a.canFuse(f.slice(0, 4).map(p => p.id).concat(tiny.slice(0, 7).map(p => p.id))).ok, 'four fifths and only 7 fortieths must not join');
  const all = a.fuse(a.pieces.map(p => p.id));
  ok(all && all.n === 5 && all.d === 5, 'picking every piece and fusing rebuilds the log');

  // sizes that do not divide evenly in binary must still add up exactly
  const t = new H.PuzzleModel([[1, 5], [1, 15], [1, 15], [1, 15]], [[2, 5]], [3]);
  const two = t.fuse(t.pieces.map(p => p.id));
  ok(two && two.n === 2 && two.d === 5 && t.place(two.id).ok, 'a fifth and three fifteenths make 2/5');

  // a rebuilt part can be cut again; a plank that is not one part cannot
  const h = new H.PuzzleModel([[1, 2], [1, 4]], [[3, 4]], [2, 3, 4]);
  ok(h.canFuse(h.pieces.map(p => p.id)).why === 'size', 'a half and a quarter must not join: the half needs a cut');
  const sixths = h.split(h.pieces[0].id, 3), half = h.fuse(sixths.map(p => p.id));
  ok(half.n === 3 && half.d === 6 && h.unitOf(half) === 2, '3/6 stands for one half');
  ok(h.canFuse([half.id, h.pieces[1].id]).why === 'size', '3/6 is a half, and still will not join a quarter');
  const quarters = h.split(half.id, 2);
  ok(quarters.length === 2 && quarters.every(p => p.n === 1 && p.d === 4), '3/6 splits in 2 like the half it is');
  const three = h.fuse(h.pieces.map(p => p.id));
  ok(three.n === 3 && three.d === 4 && h.splitWhy(three.id, 2) === 'joined', '3/4 is not one part, so it cannot be split');
  ok(h.place(three.id).ok && h.mistakes === 0, 'the mended pieces fill the 3/4 hole');

  // Forge: a wrong crack is mended by forging the rows back and cracking the chain again
  const w = new H.PuzzleModel([[1, 12]], [[4, {}], [4, {}], [4, {}]], [2, 3, 4], 'whole');
  const threes = w.split(w.pieces[0].id, 4), chain = w.fuse(threes.map(p => p.id));
  ok(chain.n === 4 && chain.d === 3 && w.unitOf(chain) === 12, 'four rows of 3 forge into a chain of 12 gems');
  ok(w.splitWhy(chain.id, 3) === '', 'the chain can be cracked again');
  const fours = w.split(chain.id, 3);
  ok(fours.length === 3 && fours.every(p => p.n === 1 && p.d === 4), 'four rows of 3 crack into three rows of 4');
  ok(fours.every(p => w.place(p.id).ok) && w.mistakes === 0, 'the mended rows fill the three holes');
  const u = new H.PuzzleModel([[1, 9], [1, 6]], [[9, {}]], [2, 3], 'whole');
  const nine = u.fuse(u.split(u.pieces[0].id, 3).map(p => p.id));
  ok(u.splitWhy(nine.id, 2) === 'uneven' && u.splitWhy(nine.id, 3) === '', 'a chain of 9 gems cracks into 3 but not into 2');
  const pair = u.fuse(u.split(nine.id, 3).slice(0, 2).map(p => p.id));
  ok(pair.n === 2 && pair.d === 3 && u.canFuse([pair.id, u.pieces.find(p => p.d === 6).id]).why === 'size', 'two rows of 3 still do not forge with a row of 6');
})();

// ---------- heights the design relies on, on the two isles with a lagoon ----------
const g = (x, z) => W.groundAt(x, z);
W.ISLES.filter(I => !I.whole).forEach(I => {
  const i = I.id;
  const at = (deg, r) => { const p = W.polarOn(i, deg, r); return g(p.x, p.z); };
  const loc = (lx, lz) => { const p = W.toWorld(i, lx, lz); return g(p.x, p.z); };
  console.log('--- ' + I.name + ' ---');
  console.log('start beach', loc(0, 99).toFixed(2), '| rim', loc(0, 40).toFixed(2), '| lagoon', loc(0, 25).toFixed(2), '| spire', loc(0, 0).toFixed(2), loc(0, 6).toFixed(2));
  ok(Math.abs(loc(0, 0) - W.RIM_H) < 0.01, I.name + ': the spire is not at rim height');
  W.CH.forEach((c, j) => {
    const C = { x: c.cx * 70, z: c.cz * 70 }, t = { x: -c.cz, z: c.cx };
    const A = loc(C.x - t.x * 9.1, C.z - t.z * 9.1), B = loc(C.x + t.x * 9.1, C.z + t.z * 9.1), mid = loc(C.x, C.z);
    const bankA = loc(C.x - t.x * 11, C.z - t.z * 11), bankB = loc(C.x + t.x * 11, C.z + t.z * 11);
    console.log('den', j + 1, 'bridge ends', A.toFixed(2), B.toFixed(2), 'banks', bankA.toFixed(2), bankB.toFixed(2), 'channel', mid.toFixed(2));
    ok(Math.abs(bankA - W.DECK_H) < 0.05 && Math.abs(bankB - W.DECK_H) < 0.05, I.name + ' den ' + (j + 1) + ' banks are not level with the deck');
    ok(Math.abs(A - W.DECK_H) < 0.05 && Math.abs(B - W.DECK_H) < 0.05, I.name + ' den ' + (j + 1) + ' bridge ends do not rest on level ground');
    ok(mid < -3, I.name + ' den ' + (j + 1) + ' channel is not cut');
  });
  console.log('elder bridge ends: rim', loc(0, 38.5).toFixed(2), loc(0, 37.5).toFixed(2), 'spire', loc(0, 6.6).toFixed(2), 'mid', loc(0, 22).toFixed(2));
  ok(Math.abs(loc(0, 38.5) - W.RIM_H) < 0.6 && Math.abs(loc(0, 6.6) - W.RIM_H) < 0.3, I.name + ': the Elder bridge ends are off the ground');
  // steepest slope a walker meets on the ring path away from bridges and channels
  let worst = 0;
  for (let a = 0; a < 360; a += 0.5) {
    if (W.CHANNEL_DEG.some(d => Math.abs(((a - d + 540) % 360) - 180) < 9)) continue;
    const p0 = W.polarOn(i, a, 70), p1 = W.polarOn(i, a + 0.5, 70);
    worst = Math.max(worst, Math.abs(g(p1.x, p1.z) - g(p0.x, p0.z)) / Math.hypot(p1.x - p0.x, p1.z - p0.z));
  }
  console.log('steepest ring path slope', worst.toFixed(2));
  ok(worst < 0.8, I.name + ': the ring path has a slope that needs climbing');
  let worstSpur = 0;
  for (let z = 97; z > 40; z -= 0.5) worstSpur = Math.max(worstSpur, Math.abs(loc(0, z - 0.5) - loc(0, z)) / 0.5);
  console.log('steepest spur slope', worstSpur.toFixed(2));
  ok(worstSpur < 0.8, I.name + ': the spur path has a slope that needs climbing');
});

// Meadow Isle's landmarks
console.log('--- landmarks ---');
const at0 = (deg, r) => { const p = W.polar(deg, r); return g(p.x, p.z); };
console.log('lookout top', g(W.LOOKOUT.x, W.LOOKOUT.z).toFixed(2), 'edge', at0(234, 84 + 2.4).toFixed(2), '| base inland', at0(234, 71).toFixed(2), 'seaward', at0(234, 97).toFixed(2));
console.log('stack top', g(W.STACK.x, W.STACK.z).toFixed(2), 'drop', (g(W.LOOKOUT.x, W.LOOKOUT.z) - g(W.STACK.x, W.STACK.z)).toFixed(2), 'distance', Math.hypot(W.LOOKOUT.x - W.STACK.x, W.LOOKOUT.z - W.STACK.z).toFixed(1));
console.log('crag top', g(W.CRAG.x, W.CRAG.z).toFixed(2), 'base', at0(18, 57 + 10).toFixed(2), at0(18, 57 - 10).toFixed(2));
ok(Math.abs(g(W.LOOKOUT.x, W.LOOKOUT.z) - 19.6) < 0.01, 'lookout top is not 19.6');
ok(Math.abs(g(W.STACK.x, W.STACK.z) - 3.6) < 0.01, 'stack top is not 3.6');
let worstEast = 0;
for (let x = 70; x < 100; x += 0.5) worstEast = Math.max(worstEast, Math.abs(g(x + 0.5, 0) - g(x, 0)) / 0.5);
console.log('steepest slope on the east spur', worstEast.toFixed(2));
ok(worstEast < 0.8, 'the east spur to the black road has a slope that needs climbing');

// Cinder Isle: the chimney, and the lava staying where it belongs
console.log('chimney top', g(W.CHIMNEY.x, W.CHIMNEY.z).toFixed(2));
ok(g(W.CHIMNEY.x, W.CHIMNEY.z) > 30, 'the chimney is not a real climb');
let lowRim = Infinity, lowLand = Infinity;
for (let a = 0; a < 360; a += 0.2) {
  for (let r = W.LAVA_R - 0.4; r <= W.LAVA_R + 1.6; r += 0.4) { const p = W.polarOn(1, a, r); lowRim = Math.min(lowRim, g(p.x, p.z)); }
}
for (let x = 196; x <= 404; x += 0.75) for (let z = -104; z <= 104; z += 0.75) {
  const r = Math.hypot(x - 300, z);
  if (r < 40.5 || r > 96 || W.inChannel(x, z, 7.6)) continue;
  lowLand = Math.min(lowLand, g(x, z));
}
console.log('lowest ground at the edge of the lava', lowRim.toFixed(2), '| lowest walkable land', lowLand.toFixed(2));
ok(lowRim > W.LAVA_Y + 0.3, 'the lava would spill past its dam');
ok(lowLand > W.LAVA_Y + 0.4, 'lava would cover walkable land');
ok(W.lavaAt(300, 20) && !W.lavaAt(0, 20) && !W.lavaAt(300, 104), 'lavaAt is wrong');

// the black road rests on both beaches
const R = W.ROAD;
console.log('road ends: ground', g(R.ax, R.az).toFixed(2), g(R.bx, R.bz).toFixed(2), 'deck', R.y, '| 3 m out', g(R.ax + 3, 0).toFixed(2), g(R.bx - 3, 0).toFixed(2), '| mid', g(150, 0).toFixed(2));
ok(g(R.ax, R.az) >= R.y && g(R.bx, R.bz) >= R.y, 'the road ends hang in the air');
ok(g(R.ax + 3, 0) < R.y && g(R.bx - 3, 0) < R.y && g(R.ax + 3, 0) > 0 && g(R.bx - 3, 0) > 0, 'the road does not meet the beach cleanly');
ok(W.isleOf(149) === 0 && W.isleOf(151) === 1, 'isleOf');
const back = W.toLocal(1, W.toWorld(1, 12, -34).x, W.toWorld(1, 12, -34).z);
ok(Math.abs(back.x - 12) < 1e-9 && Math.abs(back.z + 34) < 1e-9, 'toLocal and toWorld do not undo each other');
ok(Math.abs(W.toWorld(1, 0, 99).x - 201) < 1e-9 && Math.abs(W.toWorld(1, 0, 99).z) < 1e-9, 'Cinder Isle does not face the road');

// ---------- Lantern Wood: its ground ----------
(function () {
  const loc = (lx, lz) => { const p = W.toWorld(2, lx, lz); return g(p.x, p.z); };
  console.log('--- Lantern Wood ---');
  console.log('start beach', loc(0, 99).toFixed(2), '| hilltop', loc(0, 0).toFixed(2), loc(6.4, 2.2).toFixed(2), loc(0, -9).toFixed(2), '| Great Ring', loc(W.GREAT.x, W.GREAT.z).toFixed(2));
  ok(loc(0, 99) > 1.6, 'Lantern Wood: the path does not begin on dry beach');
  ok(Math.abs(loc(0, 0) - W.RIM_H) < 0.01 && Math.abs(loc(6.4, 2.2) - W.RIM_H) < 0.01 && Math.abs(loc(-6.4, 2.2) - W.RIM_H) < 0.01, 'Lantern Wood: the hilltop is not level at rim height');
  const floors = W.CH.map(c => [c.cx * W.DECK_R, c.cz * W.DECK_R]).concat([[W.GREAT.x, W.GREAT.z]]);
  floors.forEach((c, j) => {
    let lo = Infinity, hi = -Infinity;
    for (let a = 0; a < 360; a += 20) for (let r = 0; r <= 7; r += 3.5) { const h = loc(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    ok(hi - lo < 0.01, 'Lantern Wood: the floor of ring ' + (j + 1) + ' is not level: ' + lo.toFixed(2) + ' to ' + hi.toFixed(2));
    for (let a = 0; a < 360; a += 20) { const h = loc(c[0] + Math.cos(a) * 8.4, c[1] + Math.sin(a) * 8.4); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    ok(hi - lo < 0.04, 'Lantern Wood: the ground dips under the rim of ring ' + (j + 1) + ': ' + lo.toFixed(2) + ' to ' + hi.toFixed(2));
    const w = W.toWorld(2, c[0], c[1]);
    ok(W.keepClear(w.x, w.z) && W.keepClear(w.x + 9, w.z - 7), 'Lantern Wood: trees could grow on ring ' + (j + 1));
  });
  let ringSlope = 0, spurSlope = 0, low = Infinity, steep = 0;
  for (let a = 0; a < 360; a += 0.5) {
    const p0 = W.polarOn(2, a, 70), p1 = W.polarOn(2, a + 0.5, 70);
    ringSlope = Math.max(ringSlope, Math.abs(g(p1.x, p1.z) - g(p0.x, p0.z)) / Math.hypot(p1.x - p0.x, p1.z - p0.z));
  }
  for (let z = 97; z > 3; z -= 0.25) spurSlope = Math.max(spurSlope, Math.abs(loc(0, z - 0.25) - loc(0, z)) / 0.25);
  for (let a = 0; a < 360; a += 2) for (let r = 0; r <= 95; r += 1) {
    const p = W.polarOn(2, a, r);
    low = Math.min(low, g(p.x, p.z)); steep = Math.max(steep, W.gradAt(p.x, p.z).mag);
  }
  console.log('steepest ring path slope', ringSlope.toFixed(2), '| steepest spur slope', spurSlope.toFixed(2), '| steepest ground anywhere', steep.toFixed(2), '| lowest ground inland', low.toFixed(2));
  ok(ringSlope < 0.8 && spurSlope < 0.88, 'Lantern Wood: a path has a slope that needs climbing');
  ok(steep < 1.4, 'Lantern Wood: there is a cliff where there should only be knolls');
  ok(low > 1, 'Lantern Wood: the sea gets in');
  ok(!W.inChannel(-300, -70, 9) && !W.lavaAt(-300, 20) && W.onPath(W.toWorld(2, 0, 30).x, W.toWorld(2, 0, 30).z) && W.onPath(W.polarOn(2, 200, 70).x, W.polarOn(2, 200, 70).z), 'Lantern Wood: channels, lava or paths are wrong');
  const R2 = W.ROAD2;
  console.log('west road ends: ground', g(R2.ax, R2.az).toFixed(2), g(R2.bx, R2.bz).toFixed(2), 'deck', R2.y, '| 3 m out', g(R2.ax + 3, 0).toFixed(2), g(R2.bx - 3, 0).toFixed(2), '| mid', g(-150, 0).toFixed(2));
  ok(g(R2.ax, R2.az) >= R2.y && g(R2.bx, R2.bz) >= R2.y, 'the west road ends hang in the air');
  ok(g(R2.ax + 3, 0) < R2.y && g(R2.bx - 3, 0) < R2.y && g(R2.ax + 3, 0) > 0 && g(R2.bx - 3, 0) > 0, 'the west road does not meet the beach cleanly');
  ok(W.isleOf(-151) === 2 && W.isleOf(-149) === 0 && W.isleOf(149) === 0, 'isleOf, west');
  ok(Math.abs(W.toWorld(2, 0, 99).x + 201) < 1e-9 && Math.abs(W.toWorld(2, 0, 99).z) < 1e-9, 'Lantern Wood does not face the road');
  const back2 = W.toLocal(2, W.toWorld(2, 12, -34).x, W.toWorld(2, 12, -34).z);
  ok(Math.abs(back2.x - 12) < 1e-9 && Math.abs(back2.z + 34) < 1e-9, 'toLocal and toWorld do not undo each other in Lantern Wood');
  let worstWest = 0;
  for (let x = -70; x > -100; x -= 0.5) worstWest = Math.max(worstWest, Math.abs(g(x - 0.5, 0) - g(x, 0)) / 0.5);
  console.log('steepest slope on the west spur', worstWest.toFixed(2));
  ok(worstWest < 0.8 && W.onPath(-85, -Math.sin(-85 * 0.3) * 0.5) && W.onPath(85, -Math.sin(85 * 0.3) * 0.5), 'the west spur to the black road is not a path that can be walked');
})();

// ---------- Saffron Sands: its ground, the road to it, and proof that the older isles did not move ----------
(function () {
  const loc = (lx, lz) => { const p = W.toWorld(3, lx, lz); return g(p.x, p.z); };
  console.log('--- Saffron Sands ---');
  console.log('start beach', loc(0, 99).toFixed(2), '| hilltop', loc(0, 0).toFixed(2), loc(6.4, 2.2).toFixed(2), loc(0, -9).toFixed(2), '| Great Court', loc(W.GREAT.x, W.GREAT.z).toFixed(2), '| Needle Rock', g(W.NEEDLE.x, W.NEEDLE.z).toFixed(2));
  ok(loc(0, 99) > 1.6, 'Saffron Sands: the path does not begin on dry beach');
  ok(Math.abs(loc(0, 0) - W.RIM_H) < 0.01 && Math.abs(loc(6.4, 2.2) - W.RIM_H) < 0.01 && Math.abs(loc(-6.4, 2.2) - W.RIM_H) < 0.01, 'Saffron Sands: the hilltop is not level at rim height');
  ok(g(W.NEEDLE.x, W.NEEDLE.z) > 15, 'Saffron Sands: Needle Rock is not a tall rock');
  const floors = W.CH.map(c => [c.cx * W.DECK_R, c.cz * W.DECK_R]).concat([[W.GREAT.x, W.GREAT.z]]);
  floors.forEach((c, j) => {
    let lo = Infinity, hi = -Infinity;
    for (let a = 0; a < 360; a += 20) for (let r = 0; r <= 7; r += 3.5) { const h = loc(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    ok(hi - lo < 0.01, 'Saffron Sands: the floor of court ' + (j + 1) + ' is not level: ' + lo.toFixed(2) + ' to ' + hi.toFixed(2));
    for (let a = 0; a < 360; a += 20) { const h = loc(c[0] + Math.cos(a) * 8.4, c[1] + Math.sin(a) * 8.4); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    ok(hi - lo < 0.04, 'Saffron Sands: the ground dips under the rim of court ' + (j + 1) + ': ' + lo.toFixed(2) + ' to ' + hi.toFixed(2));
    const w = W.toWorld(3, c[0], c[1]);
    ok(W.keepClear(w.x, w.z) && W.keepClear(w.x + 9, w.z - 7), 'Saffron Sands: things could grow on court ' + (j + 1));
  });
  let ringSlope = 0, spurSlope = 0, low = Infinity;
  for (let a = 0; a < 360; a += 0.5) {
    const p0 = W.polarOn(3, a, 70), p1 = W.polarOn(3, a + 0.5, 70);
    ringSlope = Math.max(ringSlope, Math.abs(g(p1.x, p1.z) - g(p0.x, p0.z)) / Math.hypot(p1.x - p0.x, p1.z - p0.z));
  }
  for (let z = 97; z > 3; z -= 0.25) spurSlope = Math.max(spurSlope, Math.abs(loc(0, z - 0.25) - loc(0, z)) / 0.25);
  for (let a = 0; a < 360; a += 2) for (let r = 0; r <= 95; r += 1) { const p = W.polarOn(3, a, r); low = Math.min(low, g(p.x, p.z)); }
  /* Away from the path the hill is cut into steps: steep risers with level treads between them. */
  const far = r => { const p = W.toWorld(3, -r, -3); return W.gradAt(p.x, p.z).mag; };
  let risers = 0, onRiser = false, treads = 0, run = 0;
  for (let r = 40; r >= 12; r -= 0.5) {
    const sl = far(r);
    if (sl > 1.0) { if (!onRiser) risers++; onRiser = true; run = 0; }
    else { onRiser = false; if (sl < 0.35) { run += 0.5; if (run === 3) treads++; } else run = 0; }
  }
  console.log('steepest ring path slope', ringSlope.toFixed(2), '| steepest spur slope', spurSlope.toFixed(2), '| lowest ground inland', low.toFixed(2), '| steps on the far side of the hill:', risers, 'risers,', treads, 'treads');
  ok(ringSlope < 0.8 && spurSlope < 0.88, 'Saffron Sands: a path has a slope that needs climbing');
  ok(risers >= 2 && treads >= 2, 'Saffron Sands: the hill is not cut into steps');
  ok(low > 1.5, 'Saffron Sands: the sea gets in among the dunes');
  ok(!W.inChannel(-600, -70, 9) && !W.lavaAt(-600, 20) && W.onPath(W.toWorld(3, 0, 30).x, W.toWorld(3, 0, 30).z) && W.onPath(W.polarOn(3, 200, 70).x, W.polarOn(3, 200, 70).z), 'Saffron Sands: channels, lava or paths are wrong');
  const G = W.GREENS[3]; let bank = 0, lo = Infinity, hi = -Infinity;
  for (let a = 0; a < 360; a += 5) for (let r = 0; r <= 19.5; r += 0.5) {
    const x = G.x + Math.cos(a * Math.PI / 180) * r, z = G.z + Math.sin(a * Math.PI / 180) * r, h = g(x, z);
    bank = Math.max(bank, W.gradAt(x, z).mag);
    if (r <= 8) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  }
  console.log('village green', G.h, '| level to within', (hi - lo).toFixed(2), '| steepest bank', bank.toFixed(2));
  ok(hi - lo < 0.05 && bank < 0.8 && W.keepClear(G.x, G.z) && W.keepClear(G.x + 12, G.z + 12), 'Saffron Sands: the village green is not level, has a steep bank, or could be planted');
  const R3 = W.ROAD3;
  console.log('third road ends: ground', g(R3.ax, R3.az).toFixed(2), g(R3.bx, R3.bz).toFixed(2), 'deck', R3.y, '| 3 m out', g(R3.ax + 3, 0).toFixed(2), g(R3.bx - 3, 0).toFixed(2), '| mid', g(-450, 0).toFixed(2));
  ok(g(R3.ax, R3.az) >= R3.y && g(R3.bx, R3.bz) >= R3.y, 'the third road ends hang in the air');
  ok(g(R3.ax + 3, 0) < R3.y && g(R3.bx - 3, 0) < R3.y && g(R3.ax + 3, 0) > 0 && g(R3.bx - 3, 0) > 0 && g(-450, 0) < -4, 'the third road does not meet the beaches cleanly');
  ok(W.ROADS.length === W.ISLES.length - 1 && W.ROADS.every((R, k) => R.isle === k + 1 && R.ax < R.bx) && W.ROAD5.from === 1 && W.ROAD4.from === 3 && W.ROAD3.from === 2 && W.ROAD.from === 0 && W.ROAD2.from === 0, 'the road to isle k is not ROADS[k - 1], or does not know where it starts');
  ok(W.isleOf(-451) === 3 && W.isleOf(-449) === 2 && W.isleOf(-151) === 2 && W.isleOf(-749) === 3, 'isleOf, far west');
  ok(Math.abs(W.toWorld(3, 0, 99).x + 501) < 1e-9 && Math.abs(W.toWorld(3, 0, 99).z) < 1e-9, 'Saffron Sands does not face the road');
  const back3 = W.toLocal(3, W.toWorld(3, 12, -34).x, W.toWorld(3, 12, -34).z);
  ok(Math.abs(back3.x - 12) < 1e-9 && Math.abs(back3.z + 34) < 1e-9, 'toLocal and toWorld do not undo each other in Saffron Sands');
  /* Lantern Wood's far spur: from its third ring down to the beach where the third road begins. */
  let farSlope = 0, onIt = true, wasNot = true;
  for (let lz = -78.5; lz > -100.5; lz -= 0.5) {
    const p = W.toWorld(2, -Math.sin(lz * 0.3) * 0.5, lz), q = W.toWorld(2, -Math.sin((lz - 0.5) * 0.3) * 0.5, lz - 0.5);
    farSlope = Math.max(farSlope, Math.abs(g(q.x, q.z) - g(p.x, p.z)) / 0.5);
    onIt = onIt && W.onPath(p.x, p.z); wasNot = wasNot && !W.onPathWood0(p.x, p.z);
  }
  let sameElsewhere = true;
  for (let lx = -104; lx <= 104; lx += 2) for (let lz = -104; lz <= 104; lz += 2) {
    const p = W.toWorld(2, lx, lz);
    if (!(Math.abs(lx) < 2.5 && lz < -78 && lz > -101.5) && W.onPath(p.x, p.z) !== W.onPathWood0(p.x, p.z)) sameElsewhere = false;
  }
  console.log('steepest slope on Lantern Wood\'s far spur', farSlope.toFixed(2));
  ok(farSlope < 0.8 && onIt && wasNot && sameElsewhere, 'Lantern Wood\'s far spur is not a new path that can be walked, or other paths in the wood changed');
  /* The ground of the three older isles, sampled every metre and a half, is what it was before Saffron Sands was added. */
  const parts = [];
  for (let x = -460; x <= 460; x += 1.5) for (let z = -160; z <= 160; z += 1.5) parts.push(W.groundAt(x, z).toFixed(6) + ',' + W.groundAt0(x, z).toFixed(6));
  const print = require('crypto').createHash('sha256').update(parts.join(';')).digest('hex').slice(0, 16);
  ok(print === '659a000fc37fc908', 'the ground of Meadow Isle, Cinder Isle or Lantern Wood has moved (' + print + ')');
})();

// ---------- Jade Jungle: its ground, the road to it, and proof that the four older isles did not move ----------
(function () {
  const loc = (lx, lz) => { const p = W.toWorld(4, lx, lz); return g(p.x, p.z); };
  console.log('--- Jade Jungle ---');
  console.log('start beach', loc(0, 99).toFixed(2), '| hilltop', loc(0, 0).toFixed(2), loc(6.4, 2.2).toFixed(2), loc(0, -9).toFixed(2), '| Great Balance', loc(W.GREAT.x, W.GREAT.z).toFixed(2), '| Parrot Rock', g(W.PARROT.x, W.PARROT.z).toFixed(2), '| pool', g(W.POOL.x, W.POOL.z).toFixed(2));
  ok(loc(0, 99) > 1.6, 'Jade Jungle: the path does not begin on dry beach');
  ok(Math.abs(loc(0, 0) - W.RIM_H) < 0.01 && Math.abs(loc(6.4, 2.2) - W.RIM_H) < 0.01 && Math.abs(loc(-6.4, 2.2) - W.RIM_H) < 0.01, 'Jade Jungle: the hilltop is not level at rim height');
  ok(g(W.PARROT.x, W.PARROT.z) > 18, 'Jade Jungle: Parrot Rock is not a tall rock');
  const floors = W.CH.map(c => [c.cx * W.DECK_R, c.cz * W.DECK_R]).concat([[W.GREAT.x, W.GREAT.z]]);
  floors.forEach((c, j) => {
    let lo = Infinity, hi = -Infinity;
    for (let a = 0; a < 360; a += 20) for (let r = 0; r <= 7; r += 3.5) { const h = loc(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    ok(hi - lo < 0.01, 'Jade Jungle: the floor of balance ' + (j + 1) + ' is not level: ' + lo.toFixed(2) + ' to ' + hi.toFixed(2));
    for (let a = 0; a < 360; a += 20) { const h = loc(c[0] + Math.cos(a) * 8.4, c[1] + Math.sin(a) * 8.4); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    ok(hi - lo < 0.04, 'Jade Jungle: the ground dips under the rim of balance ' + (j + 1) + ': ' + lo.toFixed(2) + ' to ' + hi.toFixed(2));
    const w = W.toWorld(4, c[0], c[1]);
    ok(W.keepClear(w.x, w.z) && W.keepClear(w.x + 9, w.z - 7), 'Jade Jungle: things could grow on balance ' + (j + 1));
  });
  let ringSlope = 0, spurSlope = 0, low = Infinity;
  for (let a = 0; a < 360; a += 0.5) {
    const p0 = W.polarOn(4, a, 70), p1 = W.polarOn(4, a + 0.5, 70);
    ringSlope = Math.max(ringSlope, Math.abs(g(p1.x, p1.z) - g(p0.x, p0.z)) / Math.hypot(p1.x - p0.x, p1.z - p0.z));
  }
  for (let z = 97; z > 3; z -= 0.25) spurSlope = Math.max(spurSlope, Math.abs(loc(0, z - 0.25) - loc(0, z)) / 0.25);
  for (let a = 0; a < 360; a += 2) for (let r = 0; r <= 95; r += 1) { const p = W.polarOn(4, a, r); low = Math.min(low, g(p.x, p.z)); }
  console.log('steepest ring path slope', ringSlope.toFixed(2), '| steepest spur slope', spurSlope.toFixed(2), '| lowest ground inland', low.toFixed(2));
  ok(ringSlope < 0.8 && spurSlope < 0.88, 'Jade Jungle: a path has a slope that needs climbing');
  ok(low > 1.5, 'Jade Jungle: the sea gets in under the trees');
  ok(!W.inChannel(-900, -70, 9) && !W.lavaAt(-900, 20) && W.onPath(W.toWorld(4, 0, 30).x, W.toWorld(4, 0, 30).z) && W.onPath(W.polarOn(4, 200, 70).x, W.polarOn(4, 200, 70).z), 'Jade Jungle: channels, lava or paths are wrong');
  /* The pool under the falls: a level hollow beside the ring path, clear of the path and of the two balances either side of it. */
  let plo = Infinity, phi = -Infinity;
  for (let a = 0; a < 360; a += 30) for (let r = 0; r <= W.POOL.r; r += 1.1) { const h = g(W.POOL.x + Math.cos(a) * r, W.POOL.z + Math.sin(a) * r); plo = Math.min(plo, h); phi = Math.max(phi, h); }
  const poolR = Math.hypot(W.POOL.x - W.ISLES[4].cx, W.POOL.z - W.ISLES[4].cz);
  ok(phi - plo < 0.02 && Math.abs(plo - W.POOL.h) < 0.02 && poolR - W.POOL.r > W.DECK_R + 3.4 && !W.onPath(W.POOL.x, W.POOL.z), 'Jade Jungle: the pool is not level, or lies on the ring path');
  ok(g(W.PARROT.x, W.PARROT.z) - W.POOL.h > 14 && Math.hypot(W.POOL.x - W.PARROT.x, W.POOL.z - W.PARROT.z) < 15, 'Jade Jungle: the falls have no height to fall from');
  const G = W.GREENS[4]; let bank = 0, lo = Infinity, hi = -Infinity;
  for (let a = 0; a < 360; a += 5) for (let r = 0; r <= 19.5; r += 0.5) {
    const x = G.x + Math.cos(a * Math.PI / 180) * r, z = G.z + Math.sin(a * Math.PI / 180) * r, h = g(x, z);
    bank = Math.max(bank, W.gradAt(x, z).mag);
    if (r <= 8) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
  }
  console.log('village green', G.h, '| level to within', (hi - lo).toFixed(2), '| steepest bank', bank.toFixed(2));
  ok(hi - lo < 0.05 && bank < 0.8 && W.keepClear(G.x, G.z) && W.keepClear(G.x + 12, G.z + 12), 'Jade Jungle: the village green is not level, has a steep bank, or could be planted');
  const R4 = W.ROAD4;
  console.log('fourth road ends: ground', g(R4.ax, R4.az).toFixed(2), g(R4.bx, R4.bz).toFixed(2), 'deck', R4.y, '| 3 m out', g(R4.ax + 3, 0).toFixed(2), g(R4.bx - 3, 0).toFixed(2), '| mid', g(-750, 0).toFixed(2));
  ok(g(R4.ax, R4.az) >= R4.y && g(R4.bx, R4.bz) >= R4.y, 'the fourth road ends hang in the air');
  ok(g(R4.ax + 3, 0) < R4.y && g(R4.bx - 3, 0) < R4.y && g(R4.ax + 3, 0) > 0 && g(R4.bx - 3, 0) > 0 && g(-750, 0) < -4, 'the fourth road does not meet the beaches cleanly');
  ok(W.isleOf(-751) === 4 && W.isleOf(-749) === 3 && W.isleOf(-1049) === 4 && W.isleOf(-1051) === 6 && W.splitNear(-748) === W.SPLIT_J && W.splitNear(-452) === W.SPLIT_S && W.splitNear(-140) === W.SPLIT_W && W.splitNear(160) === W.SPLIT_X, 'isleOf, furthest west, or the line nearest a walker');
  ok(Math.abs(W.toWorld(4, 0, 99).x + 801) < 1e-9 && Math.abs(W.toWorld(4, 0, 99).z) < 1e-9, 'Jade Jungle does not face the road');
  const back4 = W.toLocal(4, W.toWorld(4, 12, -34).x, W.toWorld(4, 12, -34).z);
  ok(Math.abs(back4.x - 12) < 1e-9 && Math.abs(back4.z + 34) < 1e-9, 'toLocal and toWorld do not undo each other in Jade Jungle');
  ok(W.X0 + W.NX * W.CELL === W.ISLES[5].cx + 165 && W.X0 === W.ROW[0].cx - 165 && W.ROW[0].id === 8 && W.NXW === 200 * W.WEST.length && W.WEST.length === 3 && W.X0 + W.NXW * W.CELL === -1065 && W.X0 + (W.NXW + W.NX0) * W.CELL === 465, 'the sampled ground does not reach from the far side of Cairn Moor to the far side of Frostfell, or the corners the first five isles had are not where they were');
  /* The far spur of Saffron Sands: from its third court down to the beach where the fourth road begins. */
  let farSlope = 0, onIt = true, wasNot = true;
  for (let lz = -78.5; lz > -100.5; lz -= 0.5) {
    const p = W.toWorld(3, -Math.sin(lz * 0.3) * 0.5, lz), q = W.toWorld(3, -Math.sin((lz - 0.5) * 0.3) * 0.5, lz - 0.5);
    farSlope = Math.max(farSlope, Math.abs(g(q.x, q.z) - g(p.x, p.z)) / 0.5);
    onIt = onIt && W.onPath(p.x, p.z); wasNot = wasNot && !W.onPathSand0(p.x, p.z);
  }
  let sameElsewhere = true;
  for (let lx = -104; lx <= 104; lx += 2) for (let lz = -104; lz <= 104; lz += 2) {
    const p = W.toWorld(3, lx, lz), q = W.toWorld(2, lx, lz);
    if (!(Math.abs(lx) < 2.5 && lz < -78 && lz > -101.5) && W.onPath(p.x, p.z) !== W.onPathSand0(p.x, p.z)) sameElsewhere = false;
    if (!(Math.abs(lx) < 2.5 && lz < -78 && lz > -101.5) && W.onPath(q.x, q.z) !== W.onPathWood0(q.x, q.z)) sameElsewhere = false;
  }
  const farJ = W.toWorld(4, 0, -90);
  console.log('steepest slope on the far spur of Saffron Sands', farSlope.toFixed(2));
  ok(farSlope < 0.8 && onIt && wasNot && sameElsewhere && W.onPath(farJ.x, farJ.z) && !W.onPathFirst(4, farJ.x, farJ.z), 'the far spur of Saffron Sands is not a new path that can be walked, or other paths changed, or Jade Jungle has no far spur of its own');
  /* The ground of the four older isles, sampled every metre and a half, is what it was before Jade Jungle was added. */
  const print = (x0, x1) => {
    const parts = [];
    for (let x = x0; x <= x1; x += 1.5) for (let z = -160; z <= 160; z += 1.5) parts.push(W.groundAt(x, z).toFixed(6) + ',' + W.groundAt0(x, z).toFixed(6));
    return require('crypto').createHash('sha256').update(parts.join(';')).digest('hex').slice(0, 16);
  };
  const sands = print(-760, -440);
  ok(sands === '51ba3942a55f0224', 'the ground of Saffron Sands has moved (' + sands + ')');
})();

// ---------- Frostfell: the road to it from Cinder Isle's far shore, its ground, and proof that the five older isles did not move ----------
(function () {
  const F = W.ISLES[5], loc = (i, lx, lz) => { const p = W.toWorld(i, lx, lz); return g(p.x, p.z); };
  ok(F.name === 'Frostfell' && F.frost && !F.whole && !F.lava && F.cx === 600 && W.isleOf(449.9) === 1 && W.isleOf(450) === 5 && W.isleOf(700) === 5, 'Frostfell is not the sixth isle, a ring isle east of Cinder Isle');
  ok(W.ROW.map(I => I.id).join() === '8,7,6,4,3,2,0,1,5' && W.SPLITS.join() === '-1650,-1350,-1050,-750,-450,-150,150,450', 'the isles do not stand in their row, with a line half way between neighbours');
  ok(Math.abs(g(W.ROAD5.ax, 0) - W.ROAD5.y) < 0.35 && Math.abs(g(W.ROAD5.bx, 0) - W.ROAD5.y) < 0.35, 'the fifth road does not meet dry land at both ends');
  // Cinder Isle's far spur: down from the ring path beside the lava channel, then along the beach to the dam where the road begins
  const spur = [];
  for (let lz = -66; lz >= -96.4; lz -= 0.5) spur.push([W.DAM_X - Math.sin(lz * 0.3) * 0.5, lz]);
  for (let lx = W.DAM_X; lx >= 0; lx -= 0.5) spur.push([lx, -101.6 + 5.2 * lx / W.DAM_X]);
  let low = Infinity, worst = 0, prev = null;
  spur.forEach(q => {
    const p = W.toWorld(1, q[0], q[1]), h = g(p.x, p.z);
    ok(W.onPath(p.x, p.z), 'Cinder Isle: the far spur is not a path at ' + q[0].toFixed(1) + ', ' + q[1].toFixed(1));
    low = Math.min(low, h);
    if (prev) worst = Math.max(worst, Math.abs(h - prev.h) / Math.hypot(p.x - prev.x, p.z - prev.z));
    prev = { x: p.x, z: p.z, h: h };
  });
  console.log('--- the way to Frostfell ---');
  console.log('Cinder Isle far spur: lowest', low.toFixed(2), 'steepest', worst.toFixed(2), '| road ends', g(W.ROAD5.ax, 0).toFixed(2), g(W.ROAD5.bx, 0).toFixed(2));
  ok(low > W.LAVA_Y + 0.9, 'Cinder Isle: the far spur dips towards the lava');
  ok(worst < 0.8, 'Cinder Isle: the far spur has a slope that needs climbing');
  ok(spur.every(q => { const p = W.toWorld(1, q[0], q[1]); return !W.inChannel(p.x, p.z, 4.2) || q[1] < -100.4; }), 'Cinder Isle: the far spur runs into the lava channel');
  ok(W.ROAD5.via.length === 2 && W.ROAD5.via.every(v => W.onPath(v.x, v.z)) && W.ROAD5.via[0].x < W.ROAD5.via[1].x && W.ROAD5.via[1].x < W.ROAD5.ax, 'the way to the fifth road is not marked in steps along the spur');
  ok(!W.onPathCinder0(W.ROAD5.via[0].x + 10, W.ROAD5.via[0].z) && W.onPathCinder0(300, 70), 'Cinder Isle\'s paths as first laid out have changed');
  // Frostfell's village green is level, with gentle banks
  const G = W.GREENS[5];
  let glo = Infinity, ghi = -Infinity, bank = 0;
  for (let a = 0; a < 360; a += 15) {
    for (let r = 0; r <= G.r0 - 0.5; r += 2) { const h = g(G.x + Math.cos(a * Math.PI / 180) * r, G.z + Math.sin(a * Math.PI / 180) * r); glo = Math.min(glo, h); ghi = Math.max(ghi, h); }
    for (let r = G.r0; r < G.r1; r += 1) {
      const x0 = G.x + Math.cos(a * Math.PI / 180) * r, z0 = G.z + Math.sin(a * Math.PI / 180) * r, x1 = G.x + Math.cos(a * Math.PI / 180) * (r + 1), z1 = G.z + Math.sin(a * Math.PI / 180) * (r + 1);
      bank = Math.max(bank, Math.abs(g(x1, z1) - g(x0, z0)));
    }
  }
  console.log('Frostfell green: height', G.h, 'level to within', (ghi - glo).toFixed(3), '| steepest bank', bank.toFixed(2));
  ok(ghi - glo < 0.12, 'Frostfell: the village green is not level');
  ok(bank < 0.9, 'Frostfell: the banks of the village green are too steep to walk');      // a ring isle's green lies on the slope up to the rim, as Meadow Isle's and Cinder Isle's do
  ok(g(W.ICEHORN.x, W.ICEHORN.z) > 30, 'Frostfell: the Icehorn is not a tall horn of ice');
  // the ground of the five older isles, as it is and as it was before the greens were levelled
  const parts = [];
  for (let x = -1060; x <= 460; x += 1.5) for (let z = -160; z <= 160; z += 1.5) parts.push(W.groundAt(x, z).toFixed(6) + ',' + W.groundAt0(x, z).toFixed(6));
  const print = require('crypto').createHash('sha256').update(parts.join(';')).digest('hex').slice(0, 16);
  ok(print === '2a8821e6048ff369', 'the ground of one of the five older isles has moved (' + print + ')');
})();

// ---------- Longstrand: the road to it from Jade Jungle's far shore, its ground, its pools, and proof that the six older isles did not move ----------
(function () {
  const L = W.ISLES[6], P = W.PIER, loc = (i, lx, lz) => { const p = W.toWorld(i, lx, lz); return g(p.x, p.z); }, feel = (i, lx, lz) => { const p = W.toWorld(i, lx, lz); return W.gradAt(p.x, p.z).mag; };
  ok(L.name === 'Longstrand' && L.strand && L.whole && !L.lava && L.cx === -1200 && W.isleOf(-1050.1) === 6 && W.isleOf(-1049.9) === 4 && W.isleOf(-1300) === 6, 'Longstrand is not the seventh isle, a whole isle west of Jade Jungle');
  ok(Math.abs(W.toWorld(6, 0, 99).x + 1101) < 1e-9 && Math.abs(W.toWorld(6, 0, 99).z) < 1e-9, 'Longstrand does not face the road');
  const back6 = W.toLocal(6, W.toWorld(6, 12, -34).x, W.toWorld(6, 12, -34).z);
  ok(Math.abs(back6.x - 12) < 1e-9 && Math.abs(back6.z + 34) < 1e-9, 'toLocal and toWorld do not undo each other in Longstrand');
  const R6 = W.ROAD6;
  ok(R6.isle === 6 && R6.from === 4 && W.ROADS[5] === R6 && g(R6.ax, 0) >= R6.y && g(R6.bx, 0) >= R6.y, 'the sixth road ends hang in the air');
  ok(g(R6.ax + 3, 0) < R6.y && g(R6.bx - 3, 0) < R6.y && g(R6.ax + 3, 0) > 0 && g(R6.bx - 3, 0) > 0 && g(-1050, 0) < -4, 'the sixth road does not meet the beaches cleanly');
  // Jade Jungle's far spur: from its third balance down to the beach where the sixth road begins. It is steep where it
  // comes down off the balance's level floor, but nowhere does it need climbing (a slope of 0.9, as a walker feels it).
  let steep = 0, onIt = true, wasNot = true;
  for (let lz = -78.5; lz > -100.5; lz -= 0.25) for (const off of [-1.1, 0, 1.1]) {
    const p = W.toWorld(4, off - Math.sin(lz * 0.3) * 0.5, lz);
    steep = Math.max(steep, W.gradAt(p.x, p.z).mag);
    if (!off) { onIt = onIt && W.onPath(p.x, p.z); wasNot = wasNot && !W.onPathFirst(4, p.x, p.z); }
  }
  let sameElsewhere = true, plain = true;
  for (let lx = -104; lx <= 104; lx += 2) for (let lz = -104; lz <= 104; lz += 2) {
    const p = W.toWorld(4, lx, lz), q = W.toWorld(6, lx, lz);
    if (!(Math.abs(lx) < 2.5 && lz < -78 && lz > -101.5) && W.onPath(p.x, p.z) !== W.onPathFirst(4, p.x, p.z)) sameElsewhere = false;
    if (!(Math.abs(lx) < 2.5 && lz < -78 && lz > -101.5) && W.onPath(q.x, q.z) !== W.onPathFirst(6, q.x, q.z)) sameElsewhere = false;      // Longstrand's only new path is its own far spur, laid when Patchwork Downs was found
    if (typeof W.onPath(p.x, p.z) !== 'boolean' || typeof W.onPath(q.x, q.z) !== 'boolean') plain = false;
  }
  console.log('--- the way to Longstrand ---');
  console.log('steepest slope on Jade Jungle\'s far spur, as a walker feels it', steep.toFixed(2), '| road ends', g(R6.ax, 0).toFixed(2), g(R6.bx, 0).toFixed(2));
  ok(steep < 0.9 && onIt && wasNot && sameElsewhere && plain, 'Jade Jungle\'s far spur is not a new path that can be walked without climbing, or other paths changed, or a path is neither there nor not there');
  ok(W.ISLES.filter(I => I.onward).map(I => I.id).join() === '2,3,4,6,7' && W.onPath(W.toWorld(6, 0, -90).x, W.toWorld(6, 0, -90).z) && W.onPath(W.toWorld(7, 0, -90).x, W.toWorld(7, 0, -90).z) && !W.onPath(W.toWorld(8, 0, -90).x, W.toWorld(8, 0, -90).z), 'the isles with a far spur are not the whole isles a road leaves from, or Cairn Moor has a far spur to nowhere');
  // Longstrand's own ground: the way in, the ring path and the way up the dune can all be walked without climbing
  let walk = 0;
  for (let lz = 99; lz >= 11; lz -= 0.25) for (const off of [-1.1, 0, 1.1]) walk = Math.max(walk, feel(6, off - Math.sin(lz * 0.3) * 0.5, lz));
  for (let d = 0; d < 360; d += 0.5) [-1.1, 0, 1.1].forEach(off => { walk = Math.max(walk, feel(6, Math.cos(d * Math.PI / 180) * (W.DECK_R + off), Math.sin(d * Math.PI / 180) * (W.DECK_R + off))); });
  ok(W.poolWalk.length > 60 && W.poolWalk.every(q => { const p = W.toWorld(6, q[0], q[1]); walk = Math.max(walk, W.gradAt(p.x, p.z).mag); return W.onPoolWalk(q[0], q[1]) && W.onPath(p.x, p.z) && Math.abs(Math.hypot(q[2], q[3]) - 1) < 1e-9; }), 'the walk round the Great Pier\'s pool is not a path all the way round');
  ok(!W.onPoolWalk(W.GREAT.x, W.GREAT.z - P.MID) && !W.onPoolWalk(W.GREAT.x + P.POOL - 1, W.GREAT.z - P.MID) && W.onPoolWalk(W.GREAT.x + P.POOL + 1.4, W.GREAT.z - P.MID) && W.onPoolWalk(W.GREAT.x, W.GREAT.z - P.MID - P.BANK - 1.4), 'the walk round the pool crosses the pool');
  console.log('Longstrand: steepest slope on its paths', walk.toFixed(2), '| beach', loc(6, 0, 99).toFixed(2), 'ring', loc(6, 0, 70).toFixed(2), 'terrace', loc(6, 0, 27).toFixed(2), 'top', loc(6, 0, 0).toFixed(2), '| Gull Rock', g(W.GULL.x, W.GULL.z).toFixed(1));
  ok(walk < 0.8, 'Longstrand: a path has a slope that needs climbing (' + walk.toFixed(2) + ')');
  ok(Math.abs(loc(6, 0, 0) - W.RIM_H) < 0.01 && Math.abs(loc(6, 0, 27) - 10) < 0.01 && loc(6, 0, 99) > 1.5 && loc(6, 0, 99) < 2.6 && loc(6, 0, 125) < -4, 'Longstrand: the hilltop, the terrace, the beach or the sea bed is not where it should be');
  ok(g(W.GULL.x, W.GULL.z) > 15, 'Longstrand: Gull Rock is not a tall rock');
  // every pier lies on level ground with its pool, and leaves the ring path in front of it clear
  const sites = W.CH.map(c => ({ x: c.cx * W.DECK_R, z: c.cz * W.DECK_R, fx: -c.cx, fz: -c.cz, h: L.pads[0].h })).concat([{ x: W.GREAT.x, z: W.GREAT.z, fx: 0, fz: -1, h: 10 }]);
  sites.forEach((s, k) => {
    let lo = Infinity, hi = -Infinity;
    for (let u = -P.POOL - 0.6; u <= P.POOL + 0.6; u += 0.5) for (let v = P.MID - P.BANK - 0.6; v <= P.MID + P.BANK + 0.6; v += 0.5) {
      const h = loc(6, s.x - s.fz * u + s.fx * v, s.z + s.fx * u + s.fz * v);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    ok(hi - lo < 0.08 && Math.abs(lo - s.h) < 0.08, 'Longstrand: the pool at place ' + k + ' does not lie level (' + lo.toFixed(2) + ' to ' + hi.toFixed(2) + ')');
    const stand = loc(6, s.x - s.fz * 0.95 + s.fx * -9.05, s.z + s.fx * 0.95 + s.fz * -9.05);
    ok(Math.abs(stand - s.h) < 0.5, 'Longstrand: the child does not stand level with the pier at place ' + k);
  });
  ok(P.HALF < P.POOL && P.MID - P.BANK - 0.2 >= 1.5 && P.WIDE / 2 < P.BANK && 2 * P.HALF / (H.LINE.MARKS - 1) >= 0.12 && P.DECK > 0.3, 'a pier does not fit its pool, or its pool lies across the ring path, or its planks are too thin to see');
  // the village green is level, with gentle banks
  const G = W.GREENS[6];
  let glo = Infinity, ghi = -Infinity, bank = 0;
  for (let a = 0; a < 360; a += 15) {
    for (let r = 0; r <= G.r0 - 0.5; r += 2) { const h = g(G.x + Math.cos(a * Math.PI / 180) * r, G.z + Math.sin(a * Math.PI / 180) * r); glo = Math.min(glo, h); ghi = Math.max(ghi, h); }
    for (let r = G.r0; r < G.r1; r += 1) {
      const x0 = G.x + Math.cos(a * Math.PI / 180) * r, z0 = G.z + Math.sin(a * Math.PI / 180) * r, x1 = G.x + Math.cos(a * Math.PI / 180) * (r + 1), z1 = G.z + Math.sin(a * Math.PI / 180) * (r + 1);
      bank = Math.max(bank, Math.abs(g(x1, z1) - g(x0, z0)));
    }
  }
  console.log('Longstrand green: height', G.h, 'level to within', (ghi - glo).toFixed(3), '| steepest bank', bank.toFixed(2));
  ok(ghi - glo < 0.12 && G.h > 2.6, 'Longstrand: the village green is not level, or lies too near the sea');
  ok(bank < 0.7, 'Longstrand: the banks of the village green are too steep to walk');
  // the ground of the six older isles, as it is and as it was before the greens were levelled. This print was the same
  // from the code as it stood before Longstrand was added.
  const parts = [];
  for (let x = -1060; x <= 760; x += 1.5) for (let z = -160; z <= 160; z += 1.5) parts.push(W.groundAt(x, z).toFixed(6) + ',' + W.groundAt0(x, z).toFixed(6));
  const print = require('crypto').createHash('sha256').update(parts.join(';')).digest('hex').slice(0, 16);
  ok(print === 'e51f4a02beb38663', 'the ground of one of the six older isles has moved (' + print + ')');
})();

// ---------- Patchwork Downs: the road to it from Longstrand's far shore, its ground, its fields, and proof that the seven older isles did not move ----------
(function () {
  const D = W.ISLES[7], F = W.FIELD, loc = (i, lx, lz) => { const p = W.toWorld(i, lx, lz); return g(p.x, p.z); }, feel = (i, lx, lz) => { const p = W.toWorld(i, lx, lz); return W.gradAt(p.x, p.z).mag; };
  ok(D.name === 'Patchwork Downs' && D.downs && D.whole && !D.lava && D.cx === -1500 && W.isleOf(-1350.1) === 7 && W.isleOf(-1349.9) === 6 && W.isleOf(-1600) === 7, 'Patchwork Downs is not the eighth isle, a whole isle west of Longstrand');
  ok(Math.abs(W.toWorld(7, 0, 99).x + 1401) < 1e-9 && Math.abs(W.toWorld(7, 0, 99).z) < 1e-9, 'Patchwork Downs does not face the road');
  const back7 = W.toLocal(7, W.toWorld(7, 12, -34).x, W.toWorld(7, 12, -34).z);
  ok(Math.abs(back7.x - 12) < 1e-9 && Math.abs(back7.z + 34) < 1e-9, 'toLocal and toWorld do not undo each other on Patchwork Downs');
  const R7 = W.ROAD7;
  ok(R7.isle === 7 && R7.from === 6 && W.ROADS[6] === R7 && W.ROADS.length >= 7 && g(R7.ax, 0) >= R7.y && g(R7.bx, 0) >= R7.y, 'the seventh road ends hang in the air');
  ok(g(R7.ax + 3, 0) < R7.y && g(R7.bx - 3, 0) < R7.y && g(R7.ax + 3, 0) > 0 && g(R7.bx - 3, 0) > 0 && g(-1350, 0) < -4, 'the seventh road does not meet the beaches cleanly');
  // Longstrand's far spur: from its third pier down to the beach where the seventh road begins
  let steep = 0, onIt = true, wasNot = true;
  for (let lz = -78.5; lz > -100.5; lz -= 0.25) for (const off of [-1.1, 0, 1.1]) {
    const p = W.toWorld(6, off - Math.sin(lz * 0.3) * 0.5, lz);
    steep = Math.max(steep, W.gradAt(p.x, p.z).mag);
    if (!off) { onIt = onIt && W.onPath(p.x, p.z); wasNot = wasNot && !W.onPathFirst(6, p.x, p.z); }
  }
  let sameElsewhere = true, plain = true;
  for (let lx = -104; lx <= 104; lx += 2) for (let lz = -104; lz <= 104; lz += 2) {
    const q = W.toWorld(7, lx, lz);
    if (!(Math.abs(lx) < 2.5 && lz < -78 && lz > -101.5) && W.onPath(q.x, q.z) !== W.onPathFirst(7, q.x, q.z)) sameElsewhere = false;      // the only new path on Patchwork Downs is its own far spur, laid when Cairn Moor was found
    if (typeof W.onPath(q.x, q.z) !== 'boolean') plain = false;
  }
  console.log('--- the way to Patchwork Downs ---');
  console.log('steepest slope on Longstrand\'s far spur, as a walker feels it', steep.toFixed(2), '| road ends', g(R7.ax, 0).toFixed(2), g(R7.bx, 0).toFixed(2));
  ok(steep < 0.9 && onIt && wasNot && sameElsewhere && plain, 'Longstrand\'s far spur is not a new path that can be walked without climbing, or other paths changed, or a path is neither there nor not there');
  // the Downs' own ground: the way in, the ring path and the way up the hill, round the Great Field, can all be walked without climbing
  let walk = 0;
  for (let lz = 99; lz >= 27.5; lz -= 0.25) for (const off of [-1.1, 0, 1.1]) walk = Math.max(walk, feel(7, off - Math.sin(lz * 0.3) * 0.5, lz));
  for (let lz = 13.4; lz >= 11; lz -= 0.25) for (const off of [-1.1, 0, 1.1]) walk = Math.max(walk, feel(7, off - Math.sin(lz * 0.3) * 0.5, lz));
  for (let d = 0; d < 360; d += 0.5) [-1.1, 0, 1.1].forEach(off => { walk = Math.max(walk, feel(7, Math.cos(d * Math.PI / 180) * (W.DECK_R + off), Math.sin(d * Math.PI / 180) * (W.DECK_R + off))); });
  ok(W.fieldWalk.length > 80 && W.fieldWalk.every(q => { const p = W.toWorld(7, q[0], q[1]); walk = Math.max(walk, W.gradAt(p.x, p.z).mag); return W.onFieldWalk(q[0], q[1]) && W.onPath(p.x, p.z) && Math.abs(Math.hypot(q[2], q[3]) - 1) < 1e-9; }), 'the walk round the Great Field is not a path all the way round');
  const mid = W.GREAT.z - F.NEAR - F.SIDE / 2, half = F.SIDE / 2 + F.WALL;
  ok(!W.onFieldWalk(W.GREAT.x, mid) && !W.onFieldWalk(W.GREAT.x + half - 0.2, mid) && W.onFieldWalk(W.GREAT.x + half + 1.4, mid) && W.onFieldWalk(W.GREAT.x, mid - half - 1.4) && W.onFieldWalk(W.GREAT.x, mid + half + 1.4), 'the walk round the Great Field crosses the field');
  console.log('Patchwork Downs: steepest slope on its paths', walk.toFixed(2), '| beach', loc(7, 0, 99).toFixed(2), 'ring', loc(7, 0, 70).toFixed(2), 'terrace', loc(7, 0, 27).toFixed(2), 'top', loc(7, 0, 0).toFixed(2), '| Chalk Tor', g(W.TOR.x, W.TOR.z).toFixed(1));
  ok(walk < 0.8, 'Patchwork Downs: a path has a slope that needs climbing (' + walk.toFixed(2) + ')');
  ok(Math.abs(loc(7, 0, 0) - W.RIM_H) < 0.01 && Math.abs(loc(7, 0, 27) - 10) < 0.01 && loc(7, 0, 99) > 1.5 && loc(7, 0, 99) < 2.6 && loc(7, 0, 125) < -4, 'Patchwork Downs: the hilltop, the terrace, the beach or the sea bed is not where it should be');
  let topLo = Infinity;
  for (let a = 0; a < 360; a += 10) for (const r of [0, 2.5, 5]) topLo = Math.min(topLo, loc(7, Math.cos(a * Math.PI / 180) * r, Math.sin(a * Math.PI / 180) * r));
  ok(topLo > W.RIM_H - 0.12 && Math.abs(loc(7, 6.4, 2.2) - W.RIM_H) < 0.05, 'Patchwork Downs: the terrace of the Great Field has cut into the hilltop where the Elder sleeps (' + topLo.toFixed(2) + ')');
  ok(g(W.TOR.x, W.TOR.z) > 15, 'Patchwork Downs: Chalk Tor is not a tall rock');
  // every field lies on level ground inside its wall, with its near wall clear of the ring path and the child standing level with it
  const sites = W.CH.map(c => ({ x: c.cx * W.DECK_R, z: c.cz * W.DECK_R, fx: -c.cx, fz: -c.cz, h: D.pads[0].h })).concat([{ x: W.GREAT.x, z: W.GREAT.z, fx: 0, fz: -1, h: 10 }]);
  sites.forEach((s, k) => {
    let lo = Infinity, hi = -Infinity;
    for (let u = -half; u <= half + 0.01; u += 0.4) for (let v = F.NEAR - F.WALL; v <= F.NEAR + F.SIDE + F.WALL + 0.01; v += 0.4) {
      const h = loc(7, s.x - s.fz * u + s.fx * v, s.z + s.fx * u + s.fz * v);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    ok(hi - lo < 0.08 && Math.abs(lo - s.h) < 0.08, 'Patchwork Downs: the field at place ' + k + ' does not lie level (' + lo.toFixed(2) + ' to ' + hi.toFixed(2) + ')');
    const stand = loc(7, s.x - s.fz * 0.95 + s.fx * -9.05, s.z + s.fx * 0.95 + s.fz * -9.05);
    ok(Math.abs(stand - s.h) < 0.5, 'Patchwork Downs: the child does not stand level with the field at place ' + k + ' (' + (stand - s.h).toFixed(2) + ')');
  });
  ok(F.NEAR - F.WALL >= 1.5 && F.SIDE / 12 >= 0.7 && F.SIDE / 6 <= 1.7 && H.PLOT.MAX === 12, 'a field lies across the ring path, or its beds are too small to count or too big to fit');
  // the quilt: every spot is in a field of some crop or on a margin, and no two fields that touch grow the same
  const Q = W.QUILT, seen = new Set();
  let touching = true, margins = 0, spots = 0;
  for (let lx = -100; lx <= 100; lx += 1) for (let lz = -100; lz <= 100; lz += 1) {
    const a = W.patchOf(lx, lz), b = W.patchOf(lx + 2 * Q.MARGIN + 0.2, lz), c = W.patchOf(lx, lz + 2 * Q.MARGIN + 0.2);
    spots++;
    if (a < 0) { margins++; continue; }
    seen.add(a);
    if (!(Number.isInteger(a) && a < Q.CROPS)) touching = false;
    // a step over a margin lands in another field: a step that stays in the same colour has not crossed one
    if (b >= 0 && b === a && W.patchOf(lx + Q.MARGIN + 0.1, lz) < 0) touching = false;
    if (c >= 0 && c === a && W.patchOf(lx, lz + Q.MARGIN + 0.1) < 0) touching = false;
  }
  console.log('the quilt:', seen.size, 'crops,', (100 * margins / spots).toFixed(1), 'percent of the ground is margin');
  ok(seen.size === Q.CROPS && Q.CROPS === 7 && touching && margins / spots > 0.08 && margins / spots < 0.25, 'the quilt of fields has a crop missing, two fields that touch and grow the same, or margins that are too wide or too narrow');
  // the village green is level, with gentle banks
  const G = W.GREENS[7];
  let glo = Infinity, ghi = -Infinity, bank = 0;
  for (let a = 0; a < 360; a += 15) {
    for (let r = 0; r <= G.r0 - 0.5; r += 2) { const h = g(G.x + Math.cos(a * Math.PI / 180) * r, G.z + Math.sin(a * Math.PI / 180) * r); glo = Math.min(glo, h); ghi = Math.max(ghi, h); }
    for (let r = G.r0; r < G.r1; r += 1) {
      const x0 = G.x + Math.cos(a * Math.PI / 180) * r, z0 = G.z + Math.sin(a * Math.PI / 180) * r, x1 = G.x + Math.cos(a * Math.PI / 180) * (r + 1), z1 = G.z + Math.sin(a * Math.PI / 180) * (r + 1);
      bank = Math.max(bank, Math.abs(g(x1, z1) - g(x0, z0)));
    }
  }
  console.log('Patchwork Downs green: height', G.h, 'level to within', (ghi - glo).toFixed(3), '| steepest bank', bank.toFixed(2));
  ok(ghi - glo < 0.12 && G.h > 2.6, 'Patchwork Downs: the village green is not level, or lies too near the sea');
  ok(bank < 0.7, 'Patchwork Downs: the banks of the village green are too steep to walk');
  // the ground of the seven older isles, as it is and as it was before the greens were levelled. This print was the same
  // from the code as it stood before Patchwork Downs was added.
  const parts = [];
  for (let x = -1360; x <= 760; x += 1.5) for (let z = -160; z <= 160; z += 1.5) parts.push(W.groundAt(x, z).toFixed(6) + ',' + W.groundAt0(x, z).toFixed(6));
  const print = require('crypto').createHash('sha256').update(parts.join(';')).digest('hex').slice(0, 16);
  ok(print === '3ea5d5e0bac0ba52', 'the ground of one of the seven older isles has moved (' + print + ')');
  const html = require('fs').readFileSync(path.join(dir, 'index.html'), 'utf8');
  ok(/Longstrand teaches adding and subtracting/.test(html) && /In Longstrand level 1 keeps to numbers up to 100/.test(html), 'the page does not tell of Longstrand');
  ok(/fields to sow/.test(html) && /Patchwork Downs teaches area and perimeter/.test(html) && /On Patchwork Downs level 1 keeps to fields of 6 beds by 6/.test(html) && /then to Patchwork Downs/.test(html) && /Tidemark, Hurdlewick/.test(html) && /two sheep pens of 12 hurdles each/.test(html) && /a sandcastle, a scarecrow/.test(html), 'the page does not tell of Patchwork Downs');
  // every field can be sown by the rules' own solver with no miss, which is how a finished field is shown in the world
  let fields = 0, rects = 0;
  H.densOn(7).forEach(den => den.beats.forEach((beat, bi) => beat.variants.forEach((v, li) => {
    const steps = H.plotSolve(v), m = new H.PlotModel(v), tag = den.name + ' problem ' + (bi + 1) + ' at level ' + (li + 1);
    fields++;
    if (!steps) { ok(false, tag + ': the solver finds no way to sow it'); return; }
    steps.forEach(st => {
      ok((st.tw || []).every(t => m.add('w', t).ok) && (st.th || []).every(t => m.add('h', t).ok) && m.w === st.w && m.h === st.h, tag + ': the tiles do not add up to the rectangle');
      ok(m.sow().ok, tag + ': a rectangle from the solver is a miss');
      rects++;
    });
    ok(m.done && m.mistakes === 0 && steps.length <= H.PLOT.RECTS, tag + ': it is not sown, or not without a miss');
    ok(v.field[0] === 6 || v.field[0] === 12, tag + ': the field is neither 6 beds across nor 12, so its beds would not fit the wall');
  })));
  console.log('Patchwork Downs:', H.densOn(7).length, 'fields,', fields, 'variants sown by the solver in', rects, 'rectangles');
  ok(H.densOn(7).length === 6 && fields === 65 && H.densOn(7).every(d => d.power === 'sow') && H.ISLE_TEXT[7].flag === 'sow' && H.ISLE_TEXT[7].use && H.BREATHS.indexOf('sow') === 6, 'Patchwork Downs does not have six fields of 65 variants, or its words are not wired');
})();

// ---------- Cairn Moor: the road to it from the far shore of Patchwork Downs, its ground, its rows of cairns, and proof that the eight older isles did not move ----------
(function () {
  const M = W.ISLES[8], C = W.CAIRNROW, loc = (i, lx, lz) => { const p = W.toWorld(i, lx, lz); return g(p.x, p.z); }, feel = (i, lx, lz) => { const p = W.toWorld(i, lx, lz); return W.gradAt(p.x, p.z).mag; };
  ok(M.name === 'Cairn Moor' && M.moor && M.whole && !M.lava && M.cx === -1800 && W.isleOf(-1650.1) === 8 && W.isleOf(-1649.9) === 7 && W.isleOf(-1900) === 8, 'Cairn Moor is not the ninth isle, a whole isle west of Patchwork Downs');
  ok(Math.abs(W.toWorld(8, 0, 99).x + 1701) < 1e-9 && Math.abs(W.toWorld(8, 0, 99).z) < 1e-9, 'Cairn Moor does not face the road');
  const back8 = W.toLocal(8, W.toWorld(8, 12, -34).x, W.toWorld(8, 12, -34).z);
  ok(Math.abs(back8.x - 12) < 1e-9 && Math.abs(back8.z + 34) < 1e-9, 'toLocal and toWorld do not undo each other on Cairn Moor');
  const R8 = W.ROAD8;
  ok(R8.isle === 8 && R8.from === 7 && W.ROADS[7] === R8 && W.ROADS.length === 8 && g(R8.ax, 0) >= R8.y && g(R8.bx, 0) >= R8.y, 'the eighth road ends hang in the air');
  ok(g(R8.ax + 3, 0) < R8.y && g(R8.bx - 3, 0) < R8.y && g(R8.ax + 3, 0) > 0 && g(R8.bx - 3, 0) > 0 && g(-1650, 0) < -4, 'the eighth road does not meet the beaches cleanly');
  // the far spur of Patchwork Downs: from its third field down to the beach where the eighth road begins
  let steep = 0, onIt = true, wasNot = true;
  for (let lz = -78.5; lz > -100.5; lz -= 0.25) for (const off of [-1.1, 0, 1.1]) {
    const p = W.toWorld(7, off - Math.sin(lz * 0.3) * 0.5, lz);
    steep = Math.max(steep, W.gradAt(p.x, p.z).mag);
    if (!off) { onIt = onIt && W.onPath(p.x, p.z); wasNot = wasNot && !W.onPathFirst(7, p.x, p.z); }
  }
  let sameElsewhere = true, plain = true;
  for (let lx = -104; lx <= 104; lx += 2) for (let lz = -104; lz <= 104; lz += 2) {
    const q = W.toWorld(8, lx, lz);
    if (W.onPath(q.x, q.z) !== W.onPathFirst(8, q.x, q.z)) sameElsewhere = false;                 // Cairn Moor has no path yet that it did not begin with
    if (typeof W.onPath(q.x, q.z) !== 'boolean') plain = false;
  }
  console.log('--- the way to Cairn Moor ---');
  console.log('steepest slope on the far spur of Patchwork Downs, as a walker feels it', steep.toFixed(2), '| road ends', g(R8.ax, 0).toFixed(2), g(R8.bx, 0).toFixed(2));
  ok(steep < 0.9 && onIt && wasNot && sameElsewhere && plain, 'the far spur of Patchwork Downs is not a new path that can be walked without climbing, or other paths changed, or a path is neither there nor not there');
  // the moor's own ground: the way in, the ring path and the way up the hill can all be walked without climbing
  let walk = 0;
  for (let lz = 99; lz >= 11; lz -= 0.25) for (const off of [-1.1, 0, 1.1]) walk = Math.max(walk, feel(8, off - Math.sin(lz * 0.3) * 0.5, lz));
  for (let d = 0; d < 360; d += 0.5) [-1.1, 0, 1.1].forEach(off => { walk = Math.max(walk, feel(8, Math.cos(d * Math.PI / 180) * (W.DECK_R + off), Math.sin(d * Math.PI / 180) * (W.DECK_R + off))); });
  console.log('Cairn Moor: steepest slope on its paths', walk.toFixed(2), '| beach', loc(8, 0, 99).toFixed(2), 'ring', loc(8, 0, 70).toFixed(2), 'terrace', loc(8, 0, 27).toFixed(2), 'top', loc(8, 0, 0).toFixed(2), '| the Outlier', g(W.OUTLIER.x, W.OUTLIER.z).toFixed(1));
  ok(walk < 0.8, 'Cairn Moor: a path has a slope that needs climbing (' + walk.toFixed(2) + ')');
  ok(Math.abs(loc(8, 0, 0) - W.RIM_H) < 0.01 && Math.abs(loc(8, 0, 27) - 10) < 0.01 && loc(8, 0, 99) > 1.5 && loc(8, 0, 99) < 2.6 && loc(8, 0, 125) < -4, 'Cairn Moor: the hilltop, the terrace, the beach or the sea bed is not where it should be');
  let topLo = Infinity;
  for (let a = 0; a < 360; a += 10) for (const r of [0, 2.5, 5]) topLo = Math.min(topLo, loc(8, Math.cos(a * Math.PI / 180) * r, Math.sin(a * Math.PI / 180) * r));
  ok(topLo > W.RIM_H - 0.12 && Math.abs(loc(8, 6.4, 2.2) - W.RIM_H) < 0.05, 'Cairn Moor: the terrace of the Great Cairns has cut into the hilltop where the Elder sleeps (' + topLo.toFixed(2) + ')');
  const others = [W.NEEDLE, W.PARROT, W.GULL, W.TOR].map(r => g(r.x, r.z));
  ok(g(W.OUTLIER.x, W.OUTLIER.z) > 15 && others.every(h => g(W.OUTLIER.x, W.OUTLIER.z) > h), 'Cairn Moor: the Outlier does not stand above the tall rocks of the other isles');
  // every row of cairns stands on level ground: its floor, the board behind it, the place the child stands, and the den stone.
  // A site is given in the isle's own frame: where its middle is, and which way is away from whoever looks at the row.
  const sites = W.CH.map(c => ({ x: c.cx * W.DECK_R, z: c.cz * W.DECK_R, fx: -c.cx, fz: -c.cz, h: M.pads[0].h })).concat([{ x: W.GREAT.x - C.SIDE, z: W.GREAT.z, fx: -1, fz: 0, h: 10 }]);
  sites.forEach((s, k) => {
    const at = (u, v) => loc(8, s.x - s.fz * u + s.fx * v, s.z + s.fx * u + s.fz * v);
    let lo = Infinity, hi = -Infinity;
    for (let u = C.LEFT - 0.4; u <= C.RIGHT + 0.41; u += 0.4) for (let v = C.MID - 1.4; v <= C.MID + C.BOARD + 0.41; v += 0.4) { const h = at(u, v); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    ok(hi - lo < 0.08 && Math.abs(lo - s.h) < 0.08, 'Cairn Moor: the row of cairns at place ' + k + ' does not stand level (' + lo.toFixed(2) + ' to ' + hi.toFixed(2) + ')');
    ok(Math.abs(at(6.9, 0.4) - s.h) < 0.3 && Math.abs(at(3.63, -9) - s.h) < 0.5, 'Cairn Moor: the child does not stand level with the row at place ' + k + ', or its stone stands on a slope');
  });
  // the Great Cairns stand beside the way up the hill, not across it: the floor, and the child looking at it, are clear of the path
  const great = sites[5], along = lz => W.onPath(W.toWorld(8, -Math.sin(lz * 0.3) * 0.5, lz).x, W.toWorld(8, -Math.sin(lz * 0.3) * 0.5, lz).z);
  ok(C.SIDE + C.MID - 1.2 > 2.2 && along(27) && along(20) && along(33) && Math.abs(great.x - C.MID) - 1.2 > 1.5 + 0.5, 'the Great Cairns stand across the path up Beacon Hill');
  ok(C.MID - 1.2 >= 1.5 && (H.CAIRN.ROW - 1) / 2 * C.GAP + C.R < C.RIGHT - 1.4 && C.PILE - 0.8 > C.LEFT && C.PILE + 0.8 < -(H.CAIRN.ROW - 1) / 2 * C.GAP - C.R && C.BOARD_LO * Math.cos(0.42) + C.BOARD * Math.sin(0.42) > 0.2 + H.CAIRN.MAX * C.STONE * Math.cos(0.42),
    'a row of six cairns, its spare pile and the hatchling\'s stone do not fit on the floor, or the tallest cairn would hide the tally board');
  // the waymarks: nine small cairns beside the ring path, one at every tenth, with as many stones as tenths going left
  const cross = W.toWorld(8, 0, W.DECK_R), a0 = Math.atan2(cross.z - M.cz, cross.x - M.cx);
  ok(W.WAYMARKS.length === 9 && W.WAYMARKS.every((m, k) => {
    const p = W.toWorld(8, m.x, m.z), den = H.densOn(8, 'den').find(d => 2 * d.slot + 1 === m.n);
    const turn = (((Math.atan2(p.z - M.cz, p.x - M.cx) - a0) / (2 * Math.PI) * 10) % 10 + 10) % 10;      // tenths of the ring from the crossing, one way round
    const tenths = Math.min(Math.abs(turn - m.n), Math.abs(10 - turn - m.n)) < 0.5 ? m.n : -1;
    const near = !den || Math.hypot(p.x - W.toWorld(8, W.CH[den.slot].cx * W.DECK_R, W.CH[den.slot].cz * W.DECK_R).x, p.z - W.toWorld(8, W.CH[den.slot].cx * W.DECK_R, W.CH[den.slot].cz * W.DECK_R).z) < 12;
    return m.n === k + 1 && tenths === m.n && near && !W.onPath(p.x, p.z) && Math.abs(Math.hypot(m.x, m.z) - W.DECK_R) < 3.4 && g(p.x, p.z) > 4;
  }), 'the waymark cairns do not stand beside the ring path, one at every tenth with as many stones as tenths, each den\'s near its row');
  // what grows where: every spot of the moor is heather, grass, bracken, peat or moss, and there is some of each
  const seen = [0, 0, 0, 0, 0];
  let spots = 0;
  for (let lx = -100; lx <= 100; lx += 2) for (let lz = -100; lz <= 100; lz += 2) if (Math.hypot(lx, lz) < 96) { const k = W.heathOf(lx, lz); ok(Number.isInteger(k) && k >= 0 && k < 5, 'a spot of the moor grows nothing known'); seen[k]++; spots++; }
  console.log('the moor:', seen.map((n, k) => ['heather', 'grass', 'bracken', 'peat', 'moss'][k] + ' ' + (100 * n / spots).toFixed(0) + '%').join(', '));
  ok(seen.every(n => n / spots > 0.02) && seen[0] / spots > 0.25 && seen[3] / spots < 0.25, 'the moor is not mostly heather with some of everything else, or too much of it is bare peat');
  // the village green is level, with gentle banks
  const G = W.GREENS[8];
  let glo = Infinity, ghi = -Infinity, bank = 0;
  for (let a = 0; a < 360; a += 15) {
    for (let r = 0; r <= G.r0 - 0.5; r += 2) { const h = g(G.x + Math.cos(a * Math.PI / 180) * r, G.z + Math.sin(a * Math.PI / 180) * r); glo = Math.min(glo, h); ghi = Math.max(ghi, h); }
    for (let r = G.r0; r < G.r1; r += 1) {
      const x0 = G.x + Math.cos(a * Math.PI / 180) * r, z0 = G.z + Math.sin(a * Math.PI / 180) * r, x1 = G.x + Math.cos(a * Math.PI / 180) * (r + 1), z1 = G.z + Math.sin(a * Math.PI / 180) * (r + 1);
      bank = Math.max(bank, Math.abs(g(x1, z1) - g(x0, z0)));
    }
  }
  console.log('Cairn Moor green: height', G.h, 'level to within', (ghi - glo).toFixed(3), '| steepest bank', bank.toFixed(2));
  ok(W.GREENS.length === 9 && W.GREEN.rise.length === 9 && ghi - glo < 0.12 && G.h > 2.6, 'Cairn Moor: the village green is not level, or lies too near the sea');
  ok(bank < 0.7, 'Cairn Moor: the banks of the village green are too steep to walk');
  // the ground of the eight older isles, as it is and as it was before the greens were levelled. This print was the same
  // from the code as it stood before Cairn Moor was added.
  const parts = [];
  for (let x = -1660; x <= 760; x += 1.5) for (let z = -160; z <= 160; z += 1.5) parts.push(W.groundAt(x, z).toFixed(6) + ',' + W.groundAt0(x, z).toFixed(6));
  const print = require('crypto').createHash('sha256').update(parts.join(';')).digest('hex').slice(0, 16);
  ok(print === '65c68417b2861e80', 'the ground of one of the eight older isles has moved (' + print + ')');
  // the page says what it is in fewer than 600 characters
  const html = require('fs').readFileSync(path.join(dir, 'index.html'), 'utf8'), about = (html.match(/<meta name="claude:search" content="([^"]*)">/) || [])[1] || '';
  ok(about.length > 300 && about.length < 600 && /nine islands/.test(about) && /area and perimeter/.test(about) && /graphs and averages/.test(about) && /educational/.test(about) && about.indexOf(String.fromCharCode(8212)) < 0, 'the page\'s description of itself is too long, or out of date (' + about.length + ' characters)');
  ok(/follow the black roads to eight more isles/.test(html) && /fields to sow and cairns to stack/.test(html) && /Cairn Moor teaches data/.test(html) && /On Cairn Moor level 1 keeps to small rows/.test(html) && /and then to Cairn Moor/.test(html) && /Hurdlewick and Tallystone/.test(html) &&
    /five rain cairns with a stone for every wet day of the last five weeks: 20 stones, or 4 a week/.test(html) && /a scarecrow and a little cairn/.test(html), 'the page does not tell of Cairn Moor');
  // the dens, and the words that go with them
  const dens = H.densOn(8);
  let rows = 0;
  dens.forEach(den => den.beats.forEach((beat, bi) => beat.variants.forEach((v, li) => {
    const tag = den.name + ' problem ' + (bi + 1) + ' at level ' + (li + 1), e = H.cairnEnd(v), moves = v.moves || [];
    rows++;
    ok(v.h.length >= 2 && v.h.length <= H.CAIRN.ROW && v.names.length === v.h.length && v.names.every(n => n.length <= 6), tag + ': the row has too many cairns for its floor, or a name too long for its plaque');
    ok(e.h.length === v.h.length && e.h.every(n => n >= 0 && n <= H.CAIRN.MAX) && e.spare >= 0 && e.spare <= 36 && (v.spare || 0) <= 36, tag + ': as it stands when it is done, a cairn is too tall or the spare pile too big to be drawn');
    ok(!(moves.indexOf('swap') >= 0 && moves.length > 1), tag + ': a tap on two cairns would mean two things');
    ok(!v.tiles || (v.tiles.length >= 2 && v.tiles.length <= 4), tag + ': there are more number tiles than keys to add them with');
    ok(typeof beat.rune === 'function' && beat.rune(v).length > 0 && beat.rune(v).length <= 30, tag + ': the rune does not fit the bench');
  })));
  console.log('Cairn Moor:', dens.length, 'rows of cairns,', rows, 'variants');
  ok(dens.length === 6 && rows === 65 && dens.every(d => d.power === 'stack' && d.dreams.length === d.beats.length && d.dreamsWords.length === d.beats.length) && H.ISLE_TEXT[8].flag === 'stack' && H.ISLE_TEXT[8].use && H.BREATHS.indexOf('stack') === 7 && H.ISLE_TEXT[8].did === 'stacked',
    'Cairn Moor does not have six rows of cairns of 65 variants, each with its worked examples, or its words are not wired');
  ok(dens.every(d => d.dreams.concat(d.dreamsWords).every(frames => frames.length === 3 && frames.every(f => f.cairns && f.cairns.names.length === f.cairns.h.length && f.cairns.h.every(n => n <= 10) && f.cairns.names.length <= 5))), 'a picture in a worked example has more cairns or taller ones than the picture has room for');
})();

// ---------- Lantern Wood: the rules of a ring ----------
(function () {
  ok(H.tilesFor([90, 30], 120) === 2 && H.tilesFor([90], 45) === 0 && H.tilesFor([90, 30, 10, 5], 115) === 4 && H.tilesFor([50, 10, 2], 72) === 4 && H.tilesFor([30], 0) === 0, 'tilesFor');
  ok(H.turnWords(45) === 'half a quarter turn' && H.turnWords(90) === 'a quarter turn' && H.turnWords(135) === '1 and a half quarter turns' && H.turnWords(180) === 'a half turn' && H.turnWords(225) === '2 and a half quarter turns', 'turns in words');
  ok(H.turnName(120, false) === '120°' && H.turnName(90, true) === 'a quarter turn' && H.turnWrap(270) === -90 && H.turnNorm(-30) === 330, 'turn names and angles');
  let m = new H.RingModel({ tiles: [90], lanterns: [{ at: 90 }, { at: 270 }] }), r;
  r = m.send(180);
  ok(!r.ok && r.why === 'miss' && Math.abs(r.off) === 90 && m.mistakes === 1 && m.a === 0, 'a beam that lands between lanterns is a miss, and the hatchling swings back');
  r = m.send(-90);
  ok(r.ok && r.i === 1 && m.a === 270 && m.left() === 1, 'a quarter turn left lights the lantern on the left, and the hatchling stays facing it');
  r = m.send(360);
  ok(!r.ok && r.why === 'lit' && m.mistakes === 1, 'landing on a lantern that is alight costs nothing');
  r = m.send(90);
  ok(!r.ok && r.why === 'miss' && r.i === 0 && r.off === 90 && Math.abs(r.need) === 180 && m.mistakes === 2, 'a miss says which way the nearest dark lantern lies');
  r = m.send(180);
  ok(r.ok && r.i === 0 && m.left() === 0 && m.a === 90, 'turns add on from where the hatchling faces');
  m = new H.RingModel({ tiles: [30, 10], mirror: { d: 4 }, lanterns: [{ turn: -30, t: 4 }, { turn: 50, t: 4 }] });
  r = m.send(30);
  ok(!r.ok && r.why === 'miss' && r.i === 1 && r.need === 50 && r.off === 20 && m.mistakes === 1 && m.a === 0, 'a mirror that has not turned far enough misses, and swings back');
  ok(m.send(-30).ok && m.a === -30 && m.send(80).ok && m.left() === 0, 'a mirror turns on from where it faces');
  ok(m.send(100).why === 'blocked' && m.mistakes === 2, 'a mirror with its back to the beam sends nothing');
  const lay = H.ringLayout({ mirror: { d: 4 }, lanterns: [{ turn: 35, t: 4.6 }, { turn: -20, t: 3 }] });
  ok(Math.abs(H.ringAngle(lay.mirror, [0, 0], lay.lanterns[0]) - 70) < 1e-6 && Math.abs(H.ringAngle(lay.mirror, [0, 0], lay.lanterns[1]) - 40) < 1e-6, 'light leaves a mirror at twice the mirror\'s turn');
  ok(H.ringXY(lay.lanterns[0]).r < 0 && H.ringXY(lay.lanterns[1]).r > 0, 'a mirror turned clockwise sends its light to the left');
})();

// ---------- Lantern Wood: every ring, every level ----------
(function () {
  const DASH = String.fromCharCode(8212), DEGREE = '°';
  const WORD_DEG = { 'a quarter turn': 90, 'half a quarter': 45, 'a half turn': 180, 'a full turn': 360 };
  const dist = (p, q) => { const a = H.ringXY(p), b = H.ringXY(q); return Math.hypot(a.f - b.f, a.r - b.r); };
  const rings = H.DENS.filter(d => d.power === 'beam');
  let variants = 0, labels = 0;
  // every carved label must be true to what is drawn
  function carvings(marks, tag, wordsOnly) {
    const sides = [];
    (marks || []).forEach(mk => {
      ['at', 'a', 'b'].forEach(k => { if (mk[k]) ok(mk[k][1] <= 7.61, tag + ': a carving runs off the floor'); });
      if (mk.k === 'sq') ok(Math.abs(H.ringAngle(mk.at, mk.a, mk.b) - 90) < 0.2, tag + ': a square corner that is not square');
      if (mk.k === 'same') sides.push(dist(mk.a, mk.b));
      if (mk.k !== 'ang') return;
      const real = H.ringAngle(mk.at, mk.a, mk.b);
      let said = null;
      if (mk.is != null) said = mk.is;
      else if (new RegExp('^\\d+' + DEGREE + '$').test(mk.label)) said = parseInt(mk.label, 10);
      else if (WORD_DEG[mk.label] != null) said = WORD_DEG[mk.label];
      else if (mk.label !== '?') ok(false, tag + ': a label that cannot be checked: ' + mk.label);
      if (said != null) { labels++; ok(Math.abs(real - said) < 0.2, tag + ': carved ' + mk.label + ' but drawn ' + real.toFixed(1)); }
      ok(mk.label.length <= 16 && mk.label.indexOf(DASH) < 0, tag + ': a label too long to carve');
      if (wordsOnly) ok(!/\d/.test(mk.label), tag + ': degrees carved at level 1');
    });
    if (sides.length) ok(Math.max.apply(null, sides) - Math.min.apply(null, sides) < 0.02, tag + ': sides marked as equal are not');
  }
  ok(rings.length === 6 && rings.filter(d => d.kind === 'den').length === 5, 'Lantern Wood needs five rings and the Great Ring');
  rings.forEach(den => {
    ok(den.isle === 2 && (den.kind === 'elder' || (den.slot >= 0 && den.slot <= 4)), den.id + ' is on the wrong isle or slot');
    ok(den.beats.every(b => b.variants.length === H.LEVELS), den.id + ' needs one variant for each of the ' + H.LEVELS + ' levels');
    ok(den.name && den.skill && den.detail && den.grade && den.claws >= 1, den.id + ' lacks its words');
    [den.dreams, den.dreamsWords].forEach((set, k) => {
      if (k === 1 && !set) { ok(den.id === 'ring1', den.id + ' has no worked example in quarter turns'); return; }
      ok(set && set.length >= 1, den.id + ' has no worked example');
      (set || []).forEach(frames => {
        ok(frames.length === 3, den.id + ': a worked example has three pictures');
        frames.forEach((f, n) => {
          ok(f.text.length > 30 && f.text.indexOf(DASH) < 0 && f.ring && f.ring.lanterns.length >= 1, den.id + ': worked example picture ' + (n + 1));
          if (k === 1) ok(!/\d\d/.test(f.text), den.id + ': a worked example for level 1 speaks of degrees');
          carvings(f.ring.marks, den.id + ' worked example', k === 1);
        });
      });
    });
    for (let level = 0; level < H.LEVELS; level++) {
      const posts = [];         // every lantern of this level, from every beat: they all stand in the ring together
      den.beats.forEach((beat, bi) => {
        const v = beat.variants[level], tag = den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1), lay = H.ringLayout(v), m = new H.RingModel(v);
        variants++;
        ['ask', 'hint1'].forEach(key => {
          const t = v[key] || beat[key], text = typeof t === 'function' ? t(v) : t;
          ok(typeof text === 'string' && text.length > 20 && text.indexOf(DASH) < 0, tag + ': ' + key + ' is missing');
          if (v.words) ok(!/\d\d/.test(text), tag + ': ' + key + ' speaks of degrees at level 1');
        });
        ok(v.tiles.length >= 1 && v.tiles.length <= 4 && v.tiles.every(t => Number.isInteger(t) && t > 0 && t <= 180), tag + ': bad tiles');
        ok((level === 0) === !!v.words, tag + ': level 1, and only level 1, speaks in quarter turns');
        if (v.words) ok(v.tiles.every(t => t === 90 || t === 45), tag + ': level 1 knows only quarter turns and half quarters');
        ok(lay.lanterns.length >= 1 && lay.lanterns.length <= 8, tag + ': ' + lay.lanterns.length + ' lanterns');
        lay.lanterns.forEach((p, i) => {
          ok(p[1] >= 2.4 && p[1] <= 7.3, tag + ': lantern ' + i + ' stands ' + p[1].toFixed(2) + ' m from the middle');
          ok(dist(p, [0, 7.5]) > 1.5, tag + ': lantern ' + i + ' crowds the sun stone');
          if (lay.mirror) ok(dist(p, lay.mirror) > 1.5, tag + ': lantern ' + i + ' crowds the mirror');
          posts.push({ p, tag: tag + ' lantern ' + i });
        });
        // every lantern can be reached from wherever the pointer may be, by a sum of the tiles one way round or the other
        [0].concat(m.goals).forEach(from => m.goals.forEach(to => {
          const cw = H.turnNorm(to - from);
          if (cw === 0) return;
          const best = Math.min(H.tilesFor(v.tiles, cw) || 99, H.tilesFor(v.tiles, 360 - cw) || 99);
          ok(best <= 6, tag + ': from ' + from + ' to ' + to + ' takes ' + (best === 99 ? 'no sum of the tiles' : best + ' tiles'));
        }));
        if (v.mirror) ok(v.lanterns.every(l => Math.abs(l.turn) < 90 && l.turn !== 0), tag + ': a lantern the mirror cannot face');
        // play it through by the short way, with no mistakes
        m.goals.forEach((goal, i) => { const res = m.send(H.turnWrap(goal - m.a)); ok(res.ok && res.i === i, tag + ': lantern ' + i + ' did not light'); });
        ok(m.left() === 0 && m.mistakes === 0, tag + ': not every lantern lit');
        carvings(v.marks, tag, !!v.words);
        // a question mark sits on an angle that the child must find: a turn to a lantern, or twice a mirror's turn
        (v.marks || []).filter(mk => mk.k === 'ang' && (mk.label === '?' || /x/.test(mk.label))).forEach(mk => {
          const real = H.ringAngle(mk.at, mk.a, mk.b), wanted = v.lanterns.map(l => v.mirror ? Math.abs(l.turn) * 2 : Math.abs(H.turnWrap(l.at)));
          const steps = wanted.concat(v.lanterns.map((l, i) => i ? Math.abs(H.turnWrap((v.mirror ? l.turn : l.at) - (v.mirror ? v.lanterns[i - 1].turn : v.lanterns[i - 1].at))) : -1));
          if (mk.label === '?' || mk.label === '2x') ok(steps.some(w => Math.abs(w - real) < 0.2), tag + ': the angle asked for, ' + real.toFixed(1) + ', lights nothing');
        });
        // rings that are solved by reasoning have no dial, and rings with a dial have nothing else carved to read
        if (v.ticks && v.ticks < 45) ok(!(v.marks || []).some(mk => mk.k === 'ang'), tag + ': a dial and carved angles together');
      });
      for (let i = 0; i < posts.length; i++) for (let j = i + 1; j < posts.length; j++) ok(dist(posts[i].p, posts[j].p) > 1.6, posts[i].tag + ' and ' + posts[j].tag + ' stand too close together');
    }
  });
  console.log('Lantern Wood:', rings.length, 'rings,', variants, 'variants,', labels, 'carved angles measured against their labels');
  ok(H.ISLE_TEXT.length === W.ISLES.length && H.ISLE_TEXT[2].power === 'Beam', 'the journal does not know Lantern Wood');
})();

// ---------- Saffron Sands: the rules of a tile court ----------
(function () {
  const M = H.RatioModel, v = { pat: [4, 6], ops: [2, 3, -2, -3], goal: { sky: 6 } };
  let m = new M(v);
  ok(m.a === 4 && m.b === 6 && !m.fits() && m.have() === 4, 'a court starts with its pattern on the slab');
  ok(m.can(-3).ok === false && m.can(-3).why === 'uneven' && m.apply(-3).ok === false && m.a === 4 && m.b === 6 && m.mistakes === 0 && m.trail.length === 0, 'a share that does not come out whole is refused, changes nothing and is not a miss');
  ok(m.apply(5).ok === false && m.apply(5).why === 'none' && m.apply(1).ok === false, 'a change that is not on offer is refused');
  ok(m.apply(-2).ok && m.a === 2 && m.b === 3 && m.apply(3).ok && m.a === 6 && m.b === 9 && m.fits(), 'shrink, then grow: both colours change by the same number');
  ok(m.factor().join() === '3,2' && m.trail.join() === '-2,3', 'the changes so far are 3 times, shared by 2');
  ok(m.undo() && m.a === 2 && m.b === 3 && m.undo() && m.a === 4 && m.b === 6 && !m.undo(), 'changes can be taken back, one at a time');
  let res = m.lay();
  ok(!res.ok && res.why === 'fewer' && res.what === 'sky' && res.have === 4 && res.need === 6 && m.mistakes === 1 && !m.laid, 'laying too few tiles is a miss, and says so');
  m.apply(3); res = m.lay();
  ok(!res.ok && res.why === 'more' && res.have === 12 && m.mistakes === 2, 'laying too many is a miss as well');
  m.reset(); ok(m.a === 4 && m.b === 6 && m.trail.length === 0 && m.mistakes === 2, 'starting again keeps the misses');
  m.apply(-2); m.apply(3); res = m.lay();
  ok(res.ok && m.laid && !m.apply(2).ok && !m.undo() && !m.lay().ok && m.mistakes === 2, 'tiles that fit are laid, and then nothing more changes');
  m = new M({ pat: [30, 20], ops: [2, 3], goal: { all: 100 } });
  ok(m.apply(3).ok === false && m.apply(3).why === 'full' && m.a === 30 && m.apply(2).ok && m.a + m.b === 100 && m.fits() && !m.apply(2).ok, 'the slab holds a hundred tiles and no more');
  ok(H.ratioGoal({ all: 9 }).what === 'all' && H.ratioGoal({ sun: 4 }).what === 'sun' && H.ratioGoal({ sky: 1 }).need === 1, 'a court counts one colour, or all the tiles');
  ok(H.ratioUnit(8, 12).join() === '2,3,4' && H.ratioUnit(7, 1).join() === '7,1,1' && H.gcd(84, 16) === 4, 'the smallest pattern with the same mix');
  const cells = H.ratioCells(4, 6, false), sorted = H.ratioCells(4, 6, true);
  ok(cells.map(c => c.c).join('') === '0011100111' && cells.map(c => c.k).join('') === '0000011111', 'tiles are laid copy by copy of the smallest pattern');
  ok(sorted.map(c => c.c).join('') === '0000111111' && sorted.every(c => c.k === 0), 'or sorted, with the sky tiles first');
  ok(H.ratioSolve(v).length === 2 && H.ratioSolve(v).slice().sort().join() === '-2,3' && H.ratioSolve({ pat: [2, 3], ops: [2], goal: { sky: 7 } }) === null, 'the shortest way is found, and no way is found where there is none');
  ok(H.opText(3) === '×3' && H.opText(-2) === '÷2' && /3 times/.test(H.opWords(3)) && /by 2/.test(H.opWords(-2)), 'a change is written with a times or a share sign');
  ok(H.tilesText(1, 'sky') === '1 sky tile' && H.tilesText(6, 'sun') === '6 sun tiles' && H.tilesText(20) === '20 tiles', 'tiles are counted in words');
  ok(H.ratioMix(1, 2) === 'For every sky tile there are 2 sun tiles.' && H.ratioMix(2, 1) === 'For every 2 sky tiles there is 1 sun tile.', 'a mix is said as for every');
})();

// ---------- Saffron Sands: every court, every level ----------
(function () {
  const courts = H.densOn(3), LONG = '\u2014';
  ok(courts.length === 6 && courts.map(d => d.id).join() === 'court1,court2,court3,court4,court5,sandElder' && courts[5].kind === 'elder' && courts.every(d => d.power === 'scale' && d.isle === 3), 'Saffron Sands has five courts and the Great Court');
  ok(H.densOn(3, 'den').every((d, k) => d.slot === k) && courts.every(d => d.name && d.skill && d.detail && d.grade && d.claws >= 1 && d.claws <= 3), 'every court has a place, a name and something it teaches');
  let variants = 0, changes = 0, longest = 0;
  const text = (t, v) => typeof t === 'function' ? t(v) : t;
  courts.forEach(den => {
    ok(den.beats.length === (den.kind === 'elder' ? 3 : 2), den.id + ': a court has two floors, and the Great Court three');
    den.beats.forEach((beat, bi) => {
      ok(beat.variants.length === H.LEVELS, den.id + ' beat ' + (bi + 1) + ': one variant for each level');
      beat.variants.forEach((v, level) => {
        const tag = den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1), goal = H.ratioGoal(v.goal), sol = H.ratioSolve(v);
        variants++;
        ok(v.pat.length === 2 && v.pat.every(n => Number.isInteger(n) && n >= 1) && v.pat[0] + v.pat[1] <= H.RATIO.CAP, tag + ': the pattern is whole tiles and fits the slab');
        ok(v.ops.length >= 2 && v.ops.length <= 5 && new Set(v.ops).size === v.ops.length && v.ops.every(n => Number.isInteger(n) && Math.abs(n) >= 2 && Math.abs(n) <= 10), tag + ': between two and five different changes are on offer');
        ok(Object.keys(v.goal).length === 1 && goal.need >= 1 && goal.need <= H.RATIO.CAP, tag + ': the court counts one thing');
        ok(!new H.RatioModel(v).fits(), tag + ': the pattern already fits');
        ok(!!sol && sol.length >= 1 && sol.length <= 4, tag + ': it can be solved in four changes or fewer' + (sol ? ' (' + sol.length + ')' : ''));
        if (!sol) return;
        changes += sol.length; longest = Math.max(longest, sol.length);
        const m = new H.RatioModel(v);
        sol.forEach(op => ok(m.apply(op).ok, tag + ': a change of the shortest way was refused'));
        ok(m.lay().ok && m.mistakes === 0 && m.a * v.pat[1] === m.b * v.pat[0], tag + ': the shortest way lays the tiles with no miss, and keeps the mix');
        ok(v.ops.some(op => sol.indexOf(op) < 0), tag + ': every change on offer is needed, so there is nothing to choose between');
        /* what each level may ask for */
        ok((level === 0) === !!v.words, tag + ': only level 1 does without the word percent');
        if (level === 0) ok(v.ops.every(op => op > 0 || op === -2), tag + ': level 1 only grows a pattern, or halves it');
        /* what each court is meant to teach must be forced by its numbers */
        const shrinks = sol.some(op => op < 0), grows = sol.some(op => op > 0), single = v.ops.some(op => { const t = new H.RatioModel(v); return t.apply(op).ok && t.fits(); });
        if (den.id === 'court1') ok(v.ops.every(op => op > 0) && goal.what !== 'all', tag + ': Caravan Court only grows a pattern, to fit one colour');
        if (den.id === 'court2') ok(v.ops.every(op => op > 0) && goal.what === 'all', tag + ': Weavers\' Court grows a pattern to a number of tiles in all');
        if (den.id === 'court3') ok(shrinks, tag + ': Wellside Court must shrink a pattern');
        if (v.says === 'each') ok(H.gcd(m.a, m.b) === 1 && !grows, tag + ': a pattern said to be at its smallest is');
        if (v.two) ok(!single && shrinks && grows && sol[0] < 0, tag + ': a pattern said to need shrinking first does');
        else if (den.id === 'court3' && bi === 1) ok(single, tag + ': one change is enough');
        if (den.id === 'court4' && bi === 0) ok(v.says === 'pct' && v.sort && goal.what === 'all' && goal.need === (level === 0 ? 10 : 100), tag + ': Hundred Court grows a pattern to a hundred');
        if (v.says === 'in') ok(v.pat[0] + v.pat[1] === 100 && v.sort && H.gcd(m.a, m.b) === 1 && !grows, tag + ': a percent is shrunk to its smallest pattern');
        if (v.says === 'of') ok(v.sort && goal.what === 'all' && (v.words || (v.pat[0] + v.pat[1] === 100 && goal.need < 100)), tag + ': a percent of a number starts from a hundred floor');
        if (v.says === 'whole') ok(v.sort && goal.what === 'sun' && (v.words || v.pat[0] + v.pat[1] === 100), tag + ': the whole is found from a percent and a part');
        if (den.id === 'court5' && level >= 2) ok(shrinks && grows, tag + ': Merchants\' Court must shrink the hundred and grow it again');
        /* the words */
        const ask = text(beat.ask, v), hint = text(beat.hint1, v), after = H.ratioAfter(v, m.a, m.b);
        [ask, hint, after].forEach((t, k) => ok(typeof t === 'string' && t.length > 20 && t.length <= (k === 0 ? 230 : 150) && t.indexOf(LONG) < 0 && !/undefined|NaN|\s\s/.test(t) && /[.?]$/.test(t), tag + ': ' + ['what is asked', 'the hint', 'what is said after'][k] + ' is not plain words (' + (t && t.length) + ')'));
        ok(ask.indexOf(String(goal.need)) >= 0, tag + ': what is asked does not say how much room there is');
        ok(/\{name\}/.test(hint) || /One pattern is/.test(hint), tag + ': the hint is not the hatchling\'s');
        if (v.words) ok(!/percent|%/.test(ask + hint + after), tag + ': level 1 speaks of percent');
        /* what is said after is true */
        const all = m.a + m.b, startAll = v.pat[0] + v.pat[1], pct = v.pat[1] * 100 / startAll;
        if (v.says === 'pct' && !v.words) ok(all === 100 && after.indexOf(m.b + ' percent') > 0, tag + ': the percent read off the hundred floor is wrong');
        if ((v.says === 'of' || v.says === 'whole' || v.says === 'in') && !v.words) ok(Number.isInteger(pct) && m.b * 100 === pct * all && after.indexOf(pct + ' percent') >= 0 && after.indexOf(String(m.b)) >= 0 && after.indexOf(String(all)) >= 0, tag + ': the percent, the part and the whole do not agree');
        if (v.says === 'each') ok(after.indexOf(String(m.a === 1 ? m.b : m.a)) >= 0, tag + ': what is said after does not give the number for each one');
        /* refusals and misses have words */
        const t2 = new H.RatioModel(v), miss = t2.lay();
        ok(!miss.ok && H.ratioMiss(miss).length > 30 && H.ratioMiss(miss).indexOf(String(goal.need)) > 0, tag + ': a miss has nothing to say');
      });
    });
    /* worked examples */
    [den.dreams, den.dreamsWords].forEach((dreams, wordsOnly) => {
      if (!dreams) { ok(!wordsOnly || !den.dreams.some(d => d.some(f => /percent/.test(f.text))), den.id + ': a worked example speaks of percent, and there is none for level 1'); return; }
      ok(dreams.length >= 1 && dreams.length <= den.beats.length, den.id + ': worked examples, one for each floor at most');
      dreams.forEach((frames, n) => {
        const tag = den.id + ' example ' + (n + 1) + (wordsOnly ? ' for level 1' : ''), first = frames[0].tiles, last = frames[frames.length - 1].tiles, goal = H.ratioGoal(first.goal);
        ok(frames.length === 3 && !first.laid && !first.op && last.laid, tag + ': three pictures, ending with the tiles laid');
        frames.forEach(f => {
          const t = f.tiles;
          ok(f.text.length > 20 && f.text.length <= 170 && f.text.indexOf(LONG) < 0 && /[.?]$/.test(f.text), tag + ': a picture\'s words are too long or not plain (' + f.text.length + ')');
          ok(JSON.stringify(t.goal) === JSON.stringify(first.goal) && t.pat[0] * first.pat[1] === t.pat[1] * first.pat[0] && !!t.sort === !!first.sort, tag + ': the court or the mix changes between pictures');
          ok(f.text.indexOf(String(t.pat[0])) >= 0 || f.text.indexOf(String(t.pat[1])) >= 0, tag + ': a picture\'s words do not name its numbers');
          if (wordsOnly) ok(!/percent|%/.test(f.text), tag + ': level 1 speaks of percent');
        });
        const have = goal.what === 'all' ? last.pat[0] + last.pat[1] : (goal.what === 'sky' ? last.pat[0] : last.pat[1]);
        ok(have === goal.need, tag + ': the last picture does not fit its court');
        /* a worked example has other numbers than the floors it helps with */
        den.beats.forEach(beat => beat.variants.forEach(v => ok(v.pat.join() !== first.pat.join() || JSON.stringify(v.goal) !== JSON.stringify(first.goal), tag + ': it is one of the court\'s own floors')));
      });
    });
    /* level 1 never meets an example that speaks of percent */
    den.beats.forEach((beat, bi) => {
      const dreams = den.dreamsWords || den.dreams, frames = dreams[Math.min(bi, dreams.length - 1)];
      ok(!frames.some(f => /percent|%/.test(f.text)), den.id + ' floor ' + (bi + 1) + ': the example shown at level 1 speaks of percent');
    });
  });
  console.log('Saffron Sands:', courts.length, 'courts,', variants, 'variants, solved in', changes, 'changes in all, at most', longest, 'for one');
  ok(H.ISLE_TEXT.length === W.ISLES.length && H.ISLE_TEXT[3].power === 'Scale' && H.ISLE_TEXT[3].name === W.ISLES[3].name, 'the journal does not know Saffron Sands');
})();

// ---------- Jade Jungle: the rules of a balance ----------
(function () {
  const M = H.BalanceModel, v = { x: 4, L: [3, 1], R: [1, 9], ops: ['p1', 's1', 's2', 'd2', 'u'], tiles: [1, 2, 5] };
  let m = new M(v);
  ok(m.L.join() === '3,1' && m.R.join() === '1,9' && m.bags === 0 && m.alone() === null && !m.solved, 'a balance starts with its pods and stones on the pans');
  ok(m.can('s2').ok === false && m.can('s2').why === 'few' && m.can('s2').side === 'left' && m.can('s2').have === 1 && m.apply('s2').ok === false && m.L.join() === '3,1' && m.mistakes === 0 && m.trail.length === 0, 'more stones than a pan holds cannot be lifted: nothing changes and it is not a miss');
  ok(m.can('d2').why === 'uneven' && m.can('d2').count === 3 && m.can('d2').what === 'pods' && m.can('u').why === 'loose' && m.can('p2').why === 'none' && m.can('s5').why === 'none', 'a share that does not come out whole, an untying with nothing tied, and a change not on offer are all refused');
  ok(m.apply('p1').ok && m.L.join() === '2,1' && m.R.join() === '0,9' && m.can('p1').why === 'nopod' && m.can('p1').side === 'right', 'a pod is lifted from each pan, and then the right pan has none left to lift');
  ok(m.apply('s1').ok && m.L.join() === '2,0' && m.R.join() === '0,8' && m.alone() === null && m.apply('d2').ok && m.L.join() === '1,0' && m.R.join() === '0,4' && m.alone() === 4, 'lift a stone from each, share each by 2, and a pod is alone against 4 stones');
  ok(m.trail.join() === 'p1,s1,d2' && m.undo() && m.L.join() === '2,0' && m.undo() && m.undo() && m.L.join() === '3,1' && m.R.join() === '1,9' && !m.undo(), 'changes can be put back, one at a time');
  let res = m.weigh(6);
  ok(!res.ok && res.why === 'heavy' && res.left === 19 && res.right === 15 && m.mistakes === 1 && !m.solved, 'naming too heavy a pod is a miss, and says what each pan would weigh');
  res = m.weigh(2);
  ok(!res.ok && res.why === 'light' && res.left === 7 && res.right === 11 && m.mistakes === 2, 'naming too light a pod is a miss as well');
  m.apply('p1'); m.reset();
  ok(m.L.join() === '3,1' && m.trail.length === 0 && m.mistakes === 2, 'starting again keeps the misses');
  res = m.weigh(4);
  ok(res.ok && res.left === 13 && res.right === 13 && m.solved && !m.apply('p1').ok && !m.undo() && !m.weigh(4).ok && m.mistakes === 2, 'the right weight can be named at any time: the pods open, and then nothing more changes');
  /* every pan weighs the same at every step, whatever is done */
  const level = t => t.L[0] * t.v.x + t.L[1] === t.R[0] * t.v.x + t.R[1];
  m = new M(v);
  ok(['p1', 's1', 'd2'].every(op => m.apply(op).ok && level(m)), 'whatever is done to both pans, they still weigh the same');
  /* baskets */
  const b = { x: 3, L: [4, 8], R: [2, 14], bags: 4, ops: ['d2', 'd4', 'u', 'p1', 's2', 's4'], tiles: [1, 2, 5, 10] };
  m = new M(b);
  ok(m.bags === 4 && m.can('s2').why === 'tied' && m.can('p1').why === 'tied' && m.can('d4').why === 'uneven' && m.can('d4').what === 'pods' && m.alone() === null, 'nothing is lifted out of a basket, and baskets share only if the other pan does');
  ok(m.apply('d2').ok && m.bags === 2 && m.L.join() === '2,4' && m.R.join() === '1,7' && level(m), 'four baskets shared by 2 are two baskets');
  ok(m.apply('u').ok && m.bags === 0 && m.L.join() === '2,4' && m.apply('p1').ok && m.apply('s4').ok && m.alone() === 3 && level(m), 'untied, their pods and stones lie loose and can be lifted');
  m = new M({ x: 3, L: [2, 2], R: [0, 8], bags: 2, ops: ['d2', 'd3', 's1'] });
  ok(m.can('d3').why === 'uneven' && m.can('d3').what === 'baskets' && m.apply('d2').ok && m.bags === 0 && m.L.join() === '1,1' && m.apply('s1').ok && m.alone() === 3, 'sharing down to one basket tips it out');
  ok(H.balanceSolve(v).join() === 'p1,s1,d2' && H.balanceSolve(b).length === 4 && H.balanceSolve({ x: 4, L: [2, 1], R: [0, 9], ops: ['d2'] }) === null && H.balanceSolve(v, { L: [2, 0], R: [0, 8], bags: 0 }).join() === 'd2', 'the shortest way is found, from the start or from where the pans stand, and none where there is none');
  /* words */
  ok(H.balPan(1, 3) === 'a pod and 3 stones' && H.balPan(2, 0) === '2 pods' && H.balPan(0, 1) === '1 stone' && H.balPan(2, 6, 2) === '2 baskets, each with a pod and 3 stones', 'a pan is said in words');
  ok(H.balTag(2, 5) === '2 pods + 5 stones' && H.balTag(1, 0) === '1 pod' && H.balTag(4, 2, 2) === '2 baskets of 2 pods + 1 stone', 'and in fewer words over the pan');
  ok(H.balEq([2, 5], [0, 11]) === '2x + 5 = 11' && H.balEq([1, 0], [0, 4]) === 'x = 4' && H.balEq([2, 6], [1, 8], 2) === '2(x + 3) = x + 8' && H.balEq([0, 9], [3, 0]) === '9 = 3x' && H.balEq([2, 1], [0, 7], 0, '@', ' ') === '2 @ + 1 = 7', 'a balance is written as an equation');
  ok(H.balOpText('s3') === '\u22123' && H.balOpText('d2') === '\u00f72' && H.balOpText('u') === 'Untie' && /3 stones from each/.test(H.balOpWords('s3')) && /a pod from each/.test(H.balOpWords('p1')) && /by 2/.test(H.balOpWords('d2')), 'a change is written with a minus or a share sign');
  ok(H.balAfter({ x: 4, L: [3, 1], R: [1, 9] }).indexOf('3 \u00d7 4 + 1 = 13, and 4 + 9 = 13') > 0 && H.balAfter({ x: 3, L: [2, 1], R: [0, 7], words: true }).indexOf('3 + 3 + 1 = 7, the same as the 7 stones') > 0, 'the check is written out, and at level 1 with adding only');
  /* where things lie on a pan */
  const lay = H.balanceLayout(H.BAL.PODS, H.BAL.STONES, 0), inPan = p => Math.abs(p[0]) <= H.PAN.W / 2 - 0.1 && Math.abs(p[1]) <= H.PAN.D / 2 - 0.1;
  ok(lay.pods.length === 8 && lay.stones.length === 40 && lay.mats.length === 0 && lay.pods.concat(lay.stones).every(inPan), 'a full pan holds 8 pods and 40 stones within its edges');
  ok(lay.stones[0][0] < lay.stones[9][0] && lay.stones[10][1] < lay.stones[0][1] && lay.stones[0][1] > lay.pods[0][1], 'stones lie in rows of ten, read like a page, behind the pods');
  const apart = list => list.every((p, i) => list.every((q, j) => i === j || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.3));
  ok(apart(lay.stones) && apart(lay.pods), 'nothing on a full pan lies on top of anything else');
})();

// ---------- Jade Jungle: every balance, every level ----------
(function () {
  const bals = H.densOn(4), LONG = '\u2014';
  ok(bals.length === 6 && bals.map(d => d.id).join() === 'bal1,bal2,bal3,bal4,bal5,jungleElder' && bals[5].kind === 'elder' && bals.every(d => d.power === 'balance' && d.isle === 4), 'Jade Jungle has five balances and the Great Balance');
  ok(H.densOn(4, 'den').every((d, k) => d.slot === k) && bals.every(d => d.name && d.skill && d.detail && d.grade && d.claws >= 1 && d.claws <= 3), 'every balance has a place, a name and something it teaches');
  let variants = 0, changes = 0, longest = 0;
  const text = (t, v) => typeof t === 'function' ? t(v) : t, seen = new Set();
  bals.forEach(den => {
    ok(den.beats.length === (den.kind === 'elder' ? 3 : 2), den.id + ': a balance has two weighings, and the Great Balance three');
    den.beats.forEach((beat, bi) => {
      ok(beat.variants.length === H.LEVELS, den.id + ' beat ' + (bi + 1) + ': one variant for each level');
      beat.variants.forEach((v, level) => {
        const tag = den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1), sol = H.balanceSolve(v), bags = v.bags || 0, key = v.L.join() + '|' + v.R.join() + '|' + bags;
        variants++;
        ok(!seen.has(key), tag + ': the same balance is set twice'); seen.add(key);
        ok(Number.isInteger(v.x) && v.x >= 2 && v.x <= (level === 0 ? 10 : 25), tag + ': a pod weighs a whole number that suits the level');
        ok(v.L.concat(v.R).every(n => Number.isInteger(n) && n >= 0) && Math.max(v.L[0], v.R[0]) <= H.BAL.PODS && Math.max(v.L[1], v.R[1]) <= H.BAL.STONES && v.L[0] + v.R[0] >= 1, tag + ': the pans hold more than they can');
        ok(v.L[0] * v.x + v.L[1] === v.R[0] * v.x + v.R[1], tag + ': the balance is not level');
        ok(v.L[0] !== v.R[0], tag + ': the pods on the two pans cancel, and nothing can be found');
        ok(v.ops.length >= 2 && v.ops.length <= 5 && new Set(v.ops).size === v.ops.length && v.ops.every(op => /^(u|[spd]\d+)$/.test(op) && (op === 'u' || (H.balOp(op).n >= (op[0] === 'd' ? 2 : 1) && H.balOp(op).n <= 10))), tag + ': between two and five different changes are on offer');
        ok(new H.BalanceModel(v).alone() === null, tag + ': a pod is alone before anything is done');
        ok(!!sol && sol.length >= 1 && sol.length <= 4, tag + ': it can be solved in four changes or fewer' + (sol ? ' (' + sol.length + ')' : ''));
        if (!sol) return;
        changes += sol.length; longest = Math.max(longest, sol.length);
        const m = new H.BalanceModel(v);
        sol.forEach(op => ok(m.apply(op).ok && m.L[0] * v.x + m.L[1] === m.R[0] * v.x + m.R[1], tag + ': a change of the shortest way was refused, or tipped the balance'));
        ok(m.alone() === v.x && m.weigh(v.x).ok && m.mistakes === 0, tag + ': the shortest way leaves a pod alone against its own weight in stones');
        ok(v.ops.some(op => sol.indexOf(op) < 0), tag + ': every change on offer is needed, so there is nothing to choose between');
        /* naming the weight */
        ok(v.tiles.join() === (level === 0 ? '1,2,5' : '1,2,5,10') && v.x <= H.BAL.MAX, tag + ': the numbers to add up do not suit the level');
        const t2 = new H.BalanceModel(v), low = t2.weigh(v.x - 1), high = t2.weigh(v.x + 1);
        ok(!low.ok && low.why === 'light' && !high.ok && high.why === 'heavy' && t2.mistakes === 2 && low.left !== low.right && high.left !== high.right, tag + ': a weight that is one out does not tip the balance');
        ok(H.balMiss(low).indexOf('more than ' + (v.x - 1)) > 0 && H.balMiss(high).indexOf('less than ' + (v.x + 1)) > 0 && H.balMiss(low).length <= 150, tag + ': a miss does not say which way the pod is out');
        /* what each level may ask for */
        ok((level === 0) === !!v.words && (level >= 3) === !!v.sym, tag + ': level 1 speaks only of pods and stones, and levels 4 and 5 write the balance with x');
        if (level === 0) ok(Math.max(v.L[1], v.R[1]) <= 12 && Math.max(v.L[0], v.R[0]) <= 3 && bags <= 3, tag + ': level 1 has small numbers');
        /* what each balance is meant to teach must be forced by its numbers */
        const kinds = sol.map(op => op[0]), has = k => kinds.indexOf(k) >= 0, offers = k => v.ops.some(op => op[0] === k);
        if (den.id === 'bal1') ok(v.L[0] + v.R[0] === 1 && v.ops.every(op => op[0] === 's') && !bags, tag + ': Mango Balance has one pod, and only stones to lift');
        if (den.id === 'bal2') ok(v.ops.every(op => op[0] === 'd') && Math.min(v.L[0], v.R[0]) === 0 && Math.max(v.L[0], v.R[0]) >= 2 && (v.L[0] ? v.L[1] : v.R[1]) === 0 && !bags, tag + ': Twin Vine Balance has pods on one pan and stones on the other, and only shares');
        if (den.id === 'bal3') ok(has('s') && has('d') && Math.min(v.L[0], v.R[0]) === 0 && !bags && !offers('p'), tag + ': Waterfall Balance needs a lift and a share');
        if (den.id === 'bal4') ok(Math.min(v.L[0], v.R[0]) >= 1 && has('p') && !bags && (bi === 0 ? v.L[0] > v.R[0] : v.R[0] > v.L[0]), tag + ': Monkey Balance has pods on both pans, and one must be lifted from each');
        if (den.id === 'bal5') ok(bags >= 2 && v.L[0] % bags === 0 && v.L[1] % bags === 0 && v.L[1] > 0 && offers('u'), tag + ': Basket Balance ties the left pan in equal baskets');
        if (den.id === 'bal5' && bi === 0) ok(sol[0][0] === 'd' && !has('u') && v.R[0] === 0, tag + ': the first weighing can be shared basket by basket');
        if (den.id === 'bal5' && bi === 1 && level > 0) ok(has('u') && v.R[0] >= 1, tag + ': the second weighing has a pod on the other pan, and the baskets must be untied');
        if (den.id === 'jungleElder') ok(bi === 0 ? has('s') && has('d') && !bags : (bi === 1 ? has('p') && Math.min(v.L[0], v.R[0]) >= 1 && !bags : bags >= 2), tag + ': the Great Balance asks for two steps, then pods on both pans, then baskets');
        if (bags) ok(H.balanceLayout(v.L[0], v.L[1], bags).mats.length === bags && bags <= 5, tag + ': the baskets do not fit on the pan');
        /* the words */
        const ask = text(v.ask || beat.ask, v), hint = text(v.hint1 || beat.hint1, v), after = H.balAfter(v);
        [ask, hint, after].forEach((t, k) => ok(typeof t === 'string' && t.length > 20 && t.length <= (k === 0 ? 215 : 150) && t.indexOf(LONG) < 0 && !/undefined|NaN|\s\s/.test(t) && /[.?]$/.test(t), tag + ': ' + ['what is asked', 'the hint', 'what is said after'][k] + ' is not plain words (' + (t && t.length) + ')'));
        ok(ask.indexOf(H.balPan(v.L[0], v.L[1], bags)) > 0 && ask.indexOf(H.balPan(v.R[0], v.R[1])) > 0, tag + ': what is asked does not say what lies on each pan');
        ok(/\{name\}/.test(hint), tag + ': the hint is not the hatchling\'s');
        ok(!!v.sym === (ask.indexOf('In writing: ' + H.balEq(v.L, v.R, bags) + '.') > 0) && (v.sym || !/\bx\b/.test(ask + hint + after)), tag + ': the equation is written at levels 4 and 5, and only there');
        ok(ask.indexOf(' ' + v.x + ' ') < 0 || v.L.concat(v.R).indexOf(v.x) >= 0 || bags === v.x, tag + ': what is asked gives the weight away');
        ok(after.indexOf('One pod weighs ' + v.x + '.') === 0 && after.indexOf((bags ? 'baskets hold ' : '= ') + (v.L[0] * v.x + v.L[1])) > 0, tag + ': what is said after does not check the weight on the pans as they began');
        if (v.words) ok(after.indexOf('\u00d7') < 0, tag + ': level 1 is checked with adding only');
        /* every refusal has something to say */
        v.ops.forEach(op => { const r = new H.BalanceModel(v).can(op); if (!r.ok) ok(H.balRefused(r).length > 30 && H.balRefused(r).length <= 150 && /Nothing changes\.$|first\.$/.test(H.balRefused(r)), tag + ': a refusal of ' + op + ' has nothing to say'); });
      });
    });
    /* worked examples: every picture is a level balance for one weight of pod, and the last shows a pod alone */
    ok(den.dreams.length >= 1 && den.dreams.length <= den.beats.length && !den.dreamsWords, den.id + ': worked examples, one for each weighing at most, in words that suit every level');
    den.dreams.forEach((frames, n) => {
      const tag = den.id + ' example ' + (n + 1), first = frames[0].pans, last = frames[frames.length - 1].pans, x = last.done;
      ok(frames.length === 3 && !first.op && !first.done && Number.isInteger(x) && x >= 2, tag + ': three pictures, ending with the weight of a pod');
      ok((last.L.join() === '1,0' && last.R.join() === '0,' + x) && !last.bags, tag + ': the last picture does not show a pod alone against its weight in stones');
      frames.forEach(f => {
        const p = f.pans;
        ok(f.text.length > 20 && f.text.length <= 170 && f.text.indexOf(LONG) < 0 && /[.?]$/.test(f.text) && !/\bx\b/.test(f.text), tag + ': a picture\'s words are too long, not plain, or speak of x (' + f.text.length + ')');
        ok(p.L[0] * x + p.L[1] === p.R[0] * x + p.R[1], tag + ': a picture is not level for a pod of ' + x);
        ok(!p.bags || (p.L[0] % p.bags === 0 && p.L[1] % p.bags === 0), tag + ': a picture has unequal baskets');
        ok([p.L[0], p.L[1], p.R[0], p.R[1], x].some(k => k > 1 && f.text.indexOf(String(k)) >= 0), tag + ': a picture\'s words do not name its numbers');
      });
      /* a worked example has other numbers than the weighings it helps with */
      den.beats.forEach(beat => beat.variants.forEach(v => ok(v.L.join() !== first.L.join() || v.R.join() !== first.R.join(), tag + ': it is one of the balance\'s own weighings')));
    });
  });
  console.log('Jade Jungle:', bals.length, 'balances,', variants, 'variants, solved in', changes, 'changes in all, at most', longest, 'for one');
  ok(H.ISLE_TEXT.length === W.ISLES.length && H.ISLE_TEXT[4].power === 'Balance' && H.ISLE_TEXT[4].name === W.ISLES[4].name, 'the journal does not know Jade Jungle');
})();

// ---------- the music: every note it can ever play is one of C D E G A, and every chord is in C major ----------
[H.music.MEADOW, H.music.CINDER, H.music.WOOD, H.music.SAND, H.music.JUNGLE, H.music.FROST, H.music.STRAND, H.music.DOWNS, H.music.MOOR].forEach(P => {
  const five = [0, 2, 4, 7, 9], seven = [0, 2, 4, 5, 7, 9, 11];
  if (!P.bell) ok(P.scale[0] - 12 >= 40 && P.scale[P.scale.length - 1] <= 84, P.name + ': the harp goes too low or too high');
  ok(P.scale.every(m => five.includes(m % 12)) && P.scale.every((m, i) => i === 0 || m > P.scale[i - 1]), P.name + ': the scale has a note outside C D E G A, or is out of order');
  ok(P.chords.concat(P.den, [P.glow]).every(c => c.every(m => seven.includes(m % 12) && m >= 41 && m <= 76)), P.name + ': a chord has a note outside C major, or out of range');
  ok(P.from >= 0 && P.from < P.scale.length && P.gap[0] > 3 && P.gap[1] > P.gap[0], P.name + ': bad run or gap');
  P.phrases.forEach((ph, i) => {
    ok(ph[0] >= 0 && ph[0] < P.chords.length, P.name + ' phrase ' + i + ': no such chord');
    ok(ph.length >= 3 && ph.slice(1).every(n => n[0] >= 0 && n[0] < P.scale.length && n[1] >= 1 && n[1] <= 7), P.name + ' phrase ' + i + ': a note is off the scale or has a bad length');
    const len = ph.slice(1).reduce((s, n) => s + n[1], 0) * P.unit;
    ok(len >= 2 && len <= 9, P.name + ' phrase ' + i + ': ' + len.toFixed(1) + ' s is not a short phrase');
  });
});
const lowest = Math.min.apply(null, H.music.MEADOW.scale), highest = Math.max.apply(null, H.music.MEADOW.scale);
console.log('music: Meadow', H.music.MEADOW.phrases.length, 'phrases, Cinder', H.music.CINDER.phrases.length, 'phrases, Lantern Wood', H.music.WOOD.phrases.length, 'phrases, Saffron Sands', H.music.SAND.phrases.length, 'phrases, Jade Jungle', H.music.JUNGLE.phrases.length, 'phrases, Frostfell', H.music.FROST.phrases.length, 'phrases, Longstrand', H.music.STRAND.phrases.length, 'phrases, Patchwork Downs', H.music.DOWNS.phrases.length, 'phrases, Cairn Moor', H.music.MOOR.phrases.length, 'phrases, harp range', lowest - 12, 'to', highest);
ok(lowest - 12 >= 40 && highest <= 84, 'the harp goes too low or too high');

// ---------- the traders' stalls: the stock, and the rules of buying ----------
(function () {
  const S = H.shop, kinds = S.KINDS.map(k => k.id), ids = new Set(), total = S.STOCK.reduce((s, it) => s + it.price, 0);
  S.STOCK.forEach(it => {
    ok(!ids.has(it.id), 'two things in the shop share the name ' + it.id); ids.add(it.id);
    ok(kinds.includes(it.kind) && it.slot && it.name && it.note.length > 8 && it.note.indexOf(String.fromCharCode(8212)) < 0, it.id + ': bad kind, slot or words');
    ok(Number.isInteger(it.price) && it.price >= 5 && it.price <= 80, it.id + ': the price must be from 5 to 80 sparks');
    ok(it.at === null || (Number.isInteger(it.at) && it.at >= 0 && it.at < W.ISLES.length), it.id + ': sold on no isle');
    ok(typeof it.hex === 'number', it.id + ': no colour for its swatch');
  });
  // what can be earned: 50 sparks lie about each isle, each den pays up to 10, each wonder 2 and each Elder 25
  const LYING = 50 * W.ISLES.length, count = k => S.STOCK.filter(it => it.kind === k).length, earnable = LYING + 10 * H.DENS.length + S.EARN.wonder * H.folk.WONDERS + S.EARN.elder * W.ISLES.length;
  console.log('shop:', S.STOCK.length, 'things,', total, 'sparks in all, of', earnable, 'that can be earned | by kind', kinds.map(k => k + ' ' + count(k)).join(', '));
  ok(S.STOCK.length === 72 && count('clothes') === 20 && count('glider') === 9 && count('dragon') === 12 && count('fire') === 9 && count('familiar') === 10 && count('nest') === 12, 'the shop is 20 clothes, 9 gliders, 12 dragon things, 9 fires, 10 familiars and 12 things for the nest');
  ok(total > earnable && total - earnable >= 1, 'the shop must cost more than can be earned, so that there is a choice to make');
  ok(total - earnable <= 40, 'but not much more: a child who does everything can afford nearly all of it (short by ' + (total - earnable) + ')');
  ok(S.EARN.wonder === 2 && S.EARN.elder === 25 && H.folk.WONDERS === 108 && LYING === 450 && H.DENS.length === 54 && earnable === 1431, 'the sums on the page: 450 + 540 + 216 + 225 = 1431');
  ok(require('fs').readFileSync(path.join(dir, 'index.html'), 'utf8').indexOf('1 for each of the ' + LYING + ' lying about the isles') > 0, 'the grown-ups are told how many sparks lie about');
  ok(require('fs').readFileSync(path.join(dir, 'index.html'), 'utf8').indexOf('That is ' + earnable + ' in all') > 0, 'the grown-ups are told the same total');

  // what a game has earned is counted from what it holds, so an older saved game is paid for its wonders and Elders
  const older = { sparks: [3, 4, 9], bonus: 26, awake: [true, true, false], folk: { met: ['hobb'], wonders: ['a', 'b', 'c', 'd', 'e'] }, shop: S.fresh() };
  ok(S.earned(older) === 3 + 26 + 5 * 2 + 2 * 25 && S.gifts(older) === 60, 'three sparks, 26 from dens, five wonders and two Elders make 89, of which 60 are new');
  ok(S.earned({ sparks: [], bonus: 0 }) === 0 && S.earned({}) === 0 && S.gifts({}) === 0, 'a new game, or an empty one, has earned nothing');
  ok(S.earned({ sparks: [1], bonus: -5, awake: 'yes', folk: { wonders: 7 } }) === 1, 'a damaged game is counted, not trusted');
  ok(S.earned({ awake: [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true] }) === W.ISLES.length * S.EARN.elder, 'there are only as many Elders to be paid for as there are isles');
  const full = { sparks: Array.from({ length: LYING }, (x, i) => i), bonus: 10 * H.DENS.length, awake: W.ISLES.map(() => true), folk: { wonders: Array.from({ length: H.folk.WONDERS }, (x, i) => 'w' + i) } };
  ok(S.earned(full) === earnable, 'a game with everything found, every den gold, every wonder heard and every Elder awake has earned it all');
  ok(S.STOCK.filter(it => it.perk).length === 1 && S.STOCK.every(it => it.perk || it.price < S.byId.moth.price), 'the helper familiar is the dearest thing');
  ok(S.where(0) === 'on Meadow Isle' && S.where(1) === 'on Cinder Isle' && S.where(2) === 'in Lantern Wood' && S.where(3) === 'in Saffron Sands' && S.where(4) === 'in Jade Jungle' && S.where(5) === 'in Frostfell' && S.where(6) === 'in Longstrand' && S.where(7) === 'on Patchwork Downs' && S.where(8) === 'on Cairn Moor', 'an isle, the Downs or a moor is on, a wood or a desert or a jungle or a fell is in');
  const STALLS = W.ISLES.map(I => I.id);                                                                  // every isle has a trader's stall
  ok(STALLS.join() === '0,1,2,3,4,5,6,7,8', 'nine isles, nine stalls');
  STALLS.forEach(isle => ok(S.STOCK.filter(it => S.soldAt(it, isle)).length >= 7 && S.STOCK.some(it => S.soldAt(it, isle) && it.price <= 8), 'each stall needs a good spread, and something cheap'));
  ok(S.STOCK.every(it => it.at == null || STALLS.includes(it.at)) && S.STOCK.filter(it => it.kind === 'fire').every(it => !!S.FIRE[it.id]), 'everything is sold at a stall that exists, and every fire has its colours');
  ok(kinds.every(k => STALLS.every(isle => S.STOCK.some(it => it.kind === k && S.soldAt(it, isle)))), 'each stall sells something of every kind');
  ok(new Set(Object.keys(S.FIRE).map(k => S.FIRE[k].halo)).size === Object.keys(S.FIRE).length, 'no two fires are the same colour');
  const wood = S.STOCK.filter(it => it.at === 2);
  ok(wood.length === 7 && new Set(wood.map(it => it.kind)).size === kinds.length && wood.filter(it => it.kind === 'clothes').length === 2, 'Lantern Wood sells seven things: two to wear, and one of every other kind');
  ok(/three quarters of a full turn/.test(S.byId.owl.note) && /an eighth of a turn/.test(S.byId['nest-vane'].note), 'the wood\'s owl and its vane speak of turns, as the wood does');
  ok(S.byId['tail-lantern'].slot === S.byId.ribbon.slot, 'the tail lantern hangs where the tail ribbon would be tied');
  const frostWares = S.STOCK.filter(it => it.at === 5), strandWares = S.STOCK.filter(it => it.at === 6), downsWares = S.STOCK.filter(it => it.at === 7), moorWares = S.STOCK.filter(it => it.at === 8);
  ok(frostWares.length === 7 && new Set(frostWares.map(it => it.kind)).size === kinds.length && frostWares.filter(it => it.kind === 'clothes').length === 2 && S.byId.icicles.slot === S.byId.scarf.slot && /Ten small icicles/.test(S.byId.icicles.note), 'Frostfell sells seven things: two to wear, and one of every other kind');
  ok(strandWares.length === 7 && new Set(strandWares.map(it => it.kind)).size === kinds.length && strandWares.filter(it => it.kind === 'clothes').length === 2 && S.byId.shells.slot === S.byId.scarf.slot && /Seven shells/.test(S.byId.shells.note) && /3 pink ones and 4 white/.test(S.byId.shells.note) && /three steps on, one step back/.test(S.byId.crab.note) && /3 patches/.test(S.byId['leaf-sail'].note), 'Longstrand sells seven things: two to wear, and one of every other kind, and their numbers add up');
  ok(downsWares.length === 7 && new Set(downsWares.map(it => it.kind)).size === kinds.length && downsWares.filter(it => it.kind === 'clothes').length === 2 && S.byId.daisies.slot === S.byId.scarf.slot && /Twelve daisies/.test(S.byId.daisies.note) &&
    /4 rows of 4 squares/.test(S.byId['leaf-kite'].note) && /three bows/.test(S.byId['leaf-kite'].note) && /three poppies/.test(S.byId['hat-harvest'].note) && /four sides, all the same/.test(S.byId.lamb.note) && S.FIRE['fire-poppy'] && downsWares.reduce((t, it) => t + it.price, 0) === 158,
    'Patchwork Downs sells seven things for 158 sparks: two to wear, and one of every other kind, and their numbers add up');
  ok(moorWares.length === 7 && new Set(moorWares.map(it => it.kind)).size === kinds.length && moorWares.filter(it => it.kind === 'clothes').length === 2 && S.byId.pebbles.slot === S.byId.scarf.slot && /Nine moor pebbles/.test(S.byId.pebbles.note) && /The fifth is the middle one/.test(S.byId.pebbles.note) &&
    /two gates of five and two strokes more, which makes 12/.test(S.byId['leaf-tally'].note) && 2 * 5 + 2 === 12 && /two grouse feathers/.test(S.byId['hat-tweed'].note) && /four stamps of a hoof, and a little jump for five/.test(S.byId.calf.note) && /Seven flat stones/.test(S.byId['nest-cairn'].note) &&
    S.FIRE['fire-tarn'] && new Set(Object.keys(S.FIRE).map(k => S.FIRE[k].halo)).size === Object.keys(S.FIRE).length && moorWares.reduce((t, it) => t + it.price, 0) === 160,
    'Cairn Moor sells seven things for 160 sparks: two to wear, and one of every other kind, their numbers add up, and no two fires are the same colour');

  const st = S.fresh();
  ok(S.whyNot(st, 'cloak-green', 0, 4) === 'poor' && S.whyNot(st, 'cloak-green', 1, 99) === 'elsewhere' && S.whyNot(st, 'cloak-green', null, 99) === 'elsewhere' && S.whyNot(st, 'nothing', 0, 99) === 'unknown', 'whyNot');
  ok(!S.buy(st, 'cloak-green', 0, 4) && st.spent === 0, 'nothing is sold to a player who cannot pay');
  ok(S.buy(st, 'cloak-green', 0, 5) && st.spent === 5 && st.owned['cloak-green'] && st.worn.cloak === 'cloak-green', 'buying takes the sparks and puts the thing on');
  ok(!S.buy(st, 'cloak-green', 0, 99) && st.spent === 5, 'nothing is sold twice');
  ok(S.buy(st, 'cloak-blue', 0, 6) && st.worn.cloak === 'cloak-blue' && st.owned['cloak-green'], 'a second cloak replaces the first, which is kept');
  ok(S.toggle(st, 'cloak-green') && st.worn.cloak === 'cloak-green' && S.toggle(st, 'cloak-green') && !st.worn.cloak, 'owned things go on and come off');
  ok(!S.toggle(st, 'saddle') && !st.worn.back, 'a thing not owned cannot be worn');
  ok(S.buy(st, 'moth', 0, 80) && S.buy(st, 'bug', 0, 35) && st.worn.familiar === 'bug' && st.spent === 126, 'only one familiar comes along at a time; the moth is sold at both stalls');
  const back = S.mend(JSON.parse(JSON.stringify(st)));
  ok(JSON.stringify(back) === JSON.stringify(st), 'a saved shop comes back as it was');
  const odd = S.mend({ spent: -4, owned: { ghost: true, scarf: true }, worn: { neck: 'scarf', hat: 'hat-straw', tail: 'scarf' } });
  ok(odd.spent === 0 && !odd.owned.ghost && odd.worn.neck === 'scarf' && !odd.worn.hat && !odd.worn.tail, 'a damaged save is mended, not trusted');
  ok(JSON.stringify(S.mend(undefined)) === JSON.stringify(S.fresh()), 'an old save with no shop gets an empty one');

  // things for the nest: each stands in a place of its own, so all of them can be out at once
  const nest = S.STOCK.filter(it => it.kind === 'nest'), sn = S.fresh();
  ok(new Set(nest.map(it => it.slot)).size === nest.length && nest.every(it => it.id.indexOf('nest-') === 0 && it.slot.indexOf('nest-') === 0 && !it.perk), 'every thing for the nest has a slot of its own');
  ok(nest.filter(it => it.at === 0).length === 4 && [1, 2, 3, 4, 5, 6, 7, 8].every(isle => nest.filter(it => it.at === isle).length === 1), 'four things for the nest are sold beside it on Meadow Isle, and one at each of the other stalls');
  ok(S.nestOwned(sn) === 0, 'a new game owns nothing for the nest');
  nest.forEach(it => ok(S.buy(sn, it.id, it.at, it.price) && sn.worn[it.slot] === it.id, it.id + ' can be bought where it is sold, and is put out'));
  ok(S.nestOwned(sn) === 12 && Object.keys(sn.worn).length === 12 && sn.spent === nest.reduce((t, it) => t + it.price, 0), 'all twelve stand at the nest together');
  ok(S.toggle(sn, 'nest-rug') && !sn.worn['nest-rug'] && sn.owned['nest-rug'] && S.toggle(sn, 'nest-rug') && sn.worn['nest-rug'] === 'nest-rug', 'a thing for the nest can be packed away and put out again');
  ok(JSON.stringify(S.mend(JSON.parse(JSON.stringify(sn)))) === JSON.stringify(sn), 'a saved nest comes back as it was');
  ok(S.buy(sn, 'scarf', 0, 99) && S.nestOwned(sn) === 12, 'clothes are not counted as things for the nest');
  console.log('nest:', nest.length, 'things,', nest.reduce((t, it) => t + it.price, 0), 'sparks in all:', nest.map(it => it.name + ' ' + it.price).join(', '));

  // the scale shelf shows what the saved game holds
  const game = { awake: [true, false, true], dens: {} };
  H.densOn(0, 'den').forEach((d, k) => { game.dens[d.id] = { medal: ['gold', 'silver', 'bronze', null, 'gold'][k] }; });
  game.dens[H.densOn(3, 'den')[2].id] = { medal: 'silver' };
  game.dens[H.densOn(0, 'elder')[0].id] = { medal: 'gold' };
  const rows = S.shelf(game);
  ok(rows.length === W.ISLES.length && rows.every((r, i) => r.isle === i && r.name === W.ISLES[i].name && r.medals.length === 5), 'the shelf has a row of five for every isle, under the isle\'s own name');
  ok(rows[0].medals.join() === 'gold,silver,bronze,,gold' && rows[3].medals.join() === ',,silver,,' && rows[1].medals.every(m => m === null), 'the shelf shows each den\'s scale in its place, and nothing for an Elder\'s causeway');
  ok(rows[0].awake && !rows[1].awake && rows[2].awake && !rows[3].awake && !rows[4].awake && !rows[5].awake && !rows[6].awake, 'the shelf knows which Elders are awake, and takes a short list from an old save');
  ok(S.shelf({}).every(r => !r.awake && r.medals.every(m => m === null)), 'an empty game gives an empty shelf');

  // the shelf has room for every isle there is and for more to come: up to sixteen rows, in one bay or two
  for (let n = 1; n <= 16; n++) {
    const pl = S.shelfPlan(n), places = Array.from({ length: n }, (x, r) => S.shelfRow(pl, r));
    ok(pl.bays * pl.per >= n && pl.per <= 8 && (n <= 8) === (pl.bays === 1), n + ' rows: the shelf has too few places, or too many rows in a bay');
    ok(0.2576 * pl.size <= pl.step + 1e-9 && 0.23 * pl.size <= 0.3 * pl.fx + 1e-9 && pl.size >= 0.7 && pl.size <= 1, n + ' rows: a scale touches the one beside it or below it, or is too small to tell gold from silver');
    ok(places.every(q => q.y > 0.35 && q.y < 1.87 && Math.abs(q.x) + 1.1 * pl.fx <= pl.half + 1e-9) && new Set(places.map(q => q.x + ',' + q.y.toFixed(3))).size === n, n + ' rows: a row is off the board, or two rows share a place');
  }
  ok(JSON.stringify(S.shelfPlan(5)) === JSON.stringify({ rows: 5, bays: 1, per: 5, step: 0.31, fx: 1, half: 1.1, size: 1 }) && S.shelfRow(S.shelfPlan(5), 4).y === 1.86 - 4 * 0.31, 'a shelf of five rows is the shelf it always was');
  ok(S.shelfPlan(8).bays === 1 && S.shelfPlan(W.ISLES.length).bays === 2 && W.ISLES.length === 9 && S.shelfRow(S.shelfPlan(9), 4).x < 0 && S.shelfRow(S.shelfPlan(9), 5).x > 0 && S.shelfRow(S.shelfPlan(9), 5).y === 1.86 && S.shelfRow(S.shelfPlan(11), 5).x < 0 && S.shelfRow(S.shelfPlan(11), 6).x > 0 && S.shelfRow(S.shelfPlan(11), 6).y === 1.86, 'eight isles fit in one bay, and a ninth starts a second bay from the top');
  ok(S.mendAway({ x: -1290, z: 10 }) !== null && S.mendAway({ x: -1590, z: 10 }) !== null && S.mendAway({ x: -1890, z: 10 }) !== null && S.mendAway({ x: 690, z: -5 }) !== null && S.mendAway({ x: -2000, z: 0 }) === null && S.mendAway({ x: 800, z: 0 }) === null, 'a way back to Longstrand, to Patchwork Downs, to Cairn Moor or to Frostfell is kept, and one past the last shore is dropped');

  // the rug: 2 sky squares for every 3 sun squares, as its label says
  let sky = 0, sun = 0;
  for (let r = 0; r < S.RUG.rows; r++) {
    let inRow = 0;
    for (let c = 0; c < S.RUG.cols; c++) { if (S.rugSky(c, r)) { sky++; inRow++; } else sun++; }
    ok(inRow === 2, 'row ' + r + ' of the rug has 2 sky squares in 5');
  }
  ok(sky * 3 === sun * 2 && sky + sun === S.RUG.cols * S.RUG.rows && /2 sky squares for every 3 sun squares/.test(S.byId['nest-rug'].note), 'the rug is woven 2 sky to 3 sun, and says so');
  ok([0, 1, 2, 3].some(r => S.rugSky(0, r) !== S.rugSky(0, 0)), 'the rug\'s rows are not all alike');

  // the way back from the nest: a damaged one is dropped, not trusted
  ok(S.mendAway(null) === null && S.mendAway(undefined) === null && S.mendAway({}) === null && S.mendAway({ x: 'far', z: 3 }) === null && S.mendAway({ x: NaN, z: 3 }) === null, 'no way back, or a broken one, is no way back');
  ok(S.mendAway({ x: -5000, z: 0 }) === null && S.mendAway({ x: 0, z: 400 }) === null, 'a way back to somewhere off the map is dropped');
  const way = S.mendAway({ x: -810.4, z: 6.2, f: 1.2, extra: 1 }), plain = S.mendAway({ x: 300, z: -20 });
  ok(way.x === -810.4 && way.z === 6.2 && way.f === 1.2 && Object.keys(way).length === 3 && plain.f === Math.PI, 'a good way back is kept, with a way to face');
  ok(W.isleOf(way.x) === 4 && W.isleOf(plain.x) === 1, 'a way back knows its isle');
})();

// ---------- the ending: when it is owed, what it says, and where a ride sets the child down ----------
{
  const E = H.ending, LONG = '\u2014', n = W.ISLES.length;
  ok(E.isles() === n && n === 9, 'an Elder for each of the nine isles');
  ok(H.ISLE_TEXT.every(t => typeof t.did === 'string' && t.did.length > 3), 'every isle says what the child did with its breath, for the Elders\' words');
  const none = { awake: W.ISLES.map(() => false) }, four = { awake: W.ISLES.map((I, i) => i < n - 1) }, five = { awake: W.ISLES.map(() => true) };      // none awake, all but the last, and all
  ok(!E.all(none) && !E.all(four) && E.all(five) && !E.all({}) && !E.all({ awake: [true, true] }) && !E.all({ awake: [true, true, true, true, true] }), 'every Elder must be awake, however short an old save\'s list');
  ok(!E.due(four) && E.due(five) && E.due(Object.assign({ ended: 0 }, five)) && !E.due(Object.assign({ ended: n }, five)), 'the Gathering is owed once, when the last Elder wakes');
  ok(E.due(Object.assign({ ended: n - 1 }, five)) && E.seen({ ended: 4 }) && !E.seen({}) && !E.seen({ ended: 0 }), 'a game that saw an ending with fewer isles is owed the next one, and keeps its rides meanwhile');
  const woke = k => Array.from({ length: k }, () => true);              // the first k Elders awake, as an older game would have saved them
  ok([5, 6, 7, 8].every(k => !E.due({ ended: k, awake: woke(k).concat([false]) }) && E.seen({ ended: k, awake: woke(k) }) && !E.due({ ended: k, awake: woke(k) }) && !E.due({ ended: k, awake: woke(n - 1) }) && E.due({ ended: k, awake: woke(n) })),
    'a game that saw the Gathering of five isles, of six, of seven or of eight owes nothing until the newer Elders wake too, and then owes the Gathering of nine');
  // from the journal: before the Gathering, back to the isles already set foot on; after it, to every isle
  ok(E.rides({}).join() === '0' && E.rides({ ended: 0, awake: [] }).join() === '0' && E.rides({ forge: true, leap: true }).join() === '0,1,6' && E.rides({ beam: false, frost: true, scale: true }).join() === '0,3,5' &&
    E.rides({ ended: 6 }).join() === W.ISLES.map(I => I.id).join() && E.rides({ ended: 1, forge: false }).length === n && E.rides(Object.assign({}, five)).length === 1,
    'before the Gathering the hatchling knows the way to Meadow Isle and to every isle whose breath is awake, however many Elders are awake; after it the dragon carries the child to them all');
  ok(/lists every isle the child has set foot on/.test(require('fs').readFileSync(path.join(dir, 'index.html'), 'utf8')), 'the grown-ups are told that the journal leads back to isles already visited');
  ok(E.mend(undefined) === 0 && E.mend('5') === 0 && E.mend(-2) === 0 && E.mend(NaN) === 0 && E.mend(3.7) === 3 && E.mend(99) === n, 'a saved count of Elders is mended, not trusted');
  // the card adds up from the saved game
  const game = { name: 'Zuzu', time: 5400, awake: W.ISLES.map(() => true), sparks: [1, 2, 3], bonus: 20, dens: {}, folk: { wonders: ['a', 'b'] } };
  H.DENS.forEach((d, i) => { game.dens[d.id] = { medal: d.kind === 'den' ? ['gold', 'silver', 'bronze'][i % 3] : 'gold', beatsDone: d.beats.length }; });
  const t = E.tally(game), allBeats = H.DENS.reduce((a, d) => a + d.beats.length, 0);
  ok(t.of === 5 * n && t.scales === 5 * n && t.gold + t.silver + t.bronze === 5 * n && t.problems === allBeats && t.wonders === 2 && t.wondersOf === H.folk.WONDERS && t.minutes === 90 && t.sparks === H.shop.earned(game), 'the tally counts scales, problems, wonders, sparks and minutes');
  ok(E.tally({}).scales === 0 && E.tally({}).problems === 0 && E.tally({ dens: { den1: { beatsDone: 99, medal: 'platinum' } } }).problems === H.DENS[0].beats.length && E.tally({ dens: { den1: { medal: 'platinum' } } }).scales === 0, 'an empty or damaged game is counted, not trusted');
  const w = E.words(game), said = [w.coming, w.praise, w.gift, w.after, w.title, w.card];
  ok(said.every(x => typeof x === 'string' && x.length > 10 && x.indexOf(LONG) < 0 && !/undefined|NaN|  /.test(x)), 'the words of the Gathering read cleanly');
  ok(w.praise === 'Nine isles. Nine breaths. One dragon. You cut and joined, forged, aimed, measured, weighed, ' + H.ISLE_TEXT[5].did + ', ' + H.ISLE_TEXT[6].did + ', ' + H.ISLE_TEXT[7].did + ' and ' + H.ISLE_TEXT[8].did + ', and every answer was your own.' && H.ISLE_TEXT[7].did === 'sowed' && H.ISLE_TEXT[8].did === 'stacked', 'the Elders name what was done with each breath, in the order of the isles');
  ok(w.gift.indexOf('Zuzu') === 0 && w.after.indexOf('Zuzu') > 0 && w.card.indexOf(allBeats + ' problems') > 0 && w.card.indexOf('45 of 45 scales') > 0 && w.card.indexOf('90 minutes') > 0, 'the card carries the hatchling\'s name and the real numbers');
  ok(w.rows.length === n && w.rows.every((r, i) => r.name === W.ISLES[i].name && r.medals.length === 5 && r.awake && r.power && r.line), 'the card has a row for every isle');
  ok(E.words({ name: 'Pip', awake: [], dens: {} }).card.indexOf('1 problems') < 0 && /0 problems/.test(E.words({ name: 'Pip', awake: [], dens: {} }).card), 'the card counts nothing without stumbling');
  console.log('ending: the Elders say "' + w.praise + '"');
  const page = require('fs').readFileSync(path.join(dir, 'index.html'), 'utf8');
  ok(page.indexOf('js/ending.js') > page.indexOf('js/nest.js') && page.indexOf('js/ending.js') < page.indexOf('js/main.js'), 'the page loads the ending after the nest and before the game starts');
}

// ---------- playing a den again: which level comes next, how a mark is kept, and what is never touched ----------
{
  const R = H.replay, LONG = String.fromCharCode(8212), L = H.LEVELS, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const skill = H.DENS.filter(d => d.kind === 'den'), elders = H.DENS.filter(d => d.kind === 'elder'), den1 = skill[0];
  const rec = (level, medal) => ({ level, beatsDone: 2, mistakes: 1, maxHint: 0, medal, fills: [[0, 1, 2]] });
  // a whole saved game, as far as sparks, scales and the ending's sums look at it
  const gameWith = (level, medal) => {
    const g = { name: 'Zuzu', time: 600, level: 3, math: 2, awake: [true, false, false, false, false], sparks: [1, 2, 3, 4], bonus: 37, dens: {}, folk: { met: [], wonders: ['a'] }, shop: H.shop.fresh(), marks: R.fresh() };
    H.DENS.forEach(d => { g.dens[d.id] = rec(level, medal); });
    return g;
  };
  // everything a replay must leave alone, as one string: the den records, the sparks, the shelf of scales, the ending's sums, the level of the next den
  const earnedPrint = g => JSON.stringify([g.dens, H.shop.earned(g), H.shop.shelf(g), H.ending.tally(g), g.level, g.math, g.bonus, g.sparks, g.awake]);

  // one rule for scales and for marks
  ok(H.medalFor(0, 0) === 'gold' && H.medalFor(1, 0) === 'silver' && H.medalFor(2, 0) === 'silver' && H.medalFor(0, 1) === 'silver' && H.medalFor(2, 1) === 'silver', 'gold is no misses and no hints, silver a miss or two or one nudge');
  ok(H.medalFor(3, 0) === 'bronze' && H.medalFor(0, 2) === 'bronze' && H.medalFor(2, 2) === 'bronze' && H.medalFor(0, 3) === 'bronze' && H.medalFor(9, 3) === 'bronze', 'bronze is anything solved with more help');
  ok(/H\.medalFor\(ds\.mistakes, ds\.maxHint\)/.test(require('fs').readFileSync(path.join(dir, 'js', 'main.js'), 'utf8')), 'a scale is given by the same rule as a mark');

  // which dens can be played again
  ok(skill.length === 45 && elders.length === 9 && skill.every(d => d.beats.length === 2 && d.beats.every(b => b.variants.length === L)), 'every skill den has two problems, each written at all five levels');
  ok(skill.every(d => R.can(d, rec(2, 'gold')) && R.can(d, rec(0, 'bronze')) && R.can(d, rec(4, 'silver'))), 'any skill den with its scale can be played again');
  ok(elders.every(d => !R.can(d, rec(2, 'gold')) && R.next(d, rec(2, 'gold')) === -1 && R.label(d, rec(2, 'gold')) === null && R.keep({}, d, rec(2, 'gold'), 3, 'gold') === null), 'an Elder\'s den is never played again');
  ok([rec(2, null), rec(null, 'gold'), rec(undefined, 'gold'), rec(7, 'gold'), rec(-1, 'gold'), rec(1.5, 'gold'), rec('2', 'gold'), rec(NaN, 'gold'), rec(2, 'platinum'), rec(2, true), undefined, null, {}]
    .every(ds => !R.can(den1, ds) && R.next(den1, ds) === -1 && R.label(den1, ds) === null), 'a den without its scale, or with a damaged record, is not offered');

  // the order of the levels: above the one first played, nearest first, then below, nearest first, and the first one last
  ok(same(R.order(0), [1, 2, 3, 4, 0]) && same(R.order(1), [2, 3, 4, 0, 1]) && same(R.order(2), [3, 4, 1, 0, 2]) && same(R.order(3), [4, 2, 1, 0, 3]) && same(R.order(4), [3, 2, 1, 0, 4]), 'the levels come in the promised order');

  // every den, from every first level, with every scale: four replays take the four other levels in order, and nothing earned moves
  let runs = 0, longest = '';
  skill.forEach(den => {
    for (let first = 0; first < L; first++) ['gold', 'silver', 'bronze'].forEach((scale, si) => {
      const g = gameWith(first, scale), ds = g.dens[den.id], order = R.order(first), was = earnedPrint(g), tag = den.name + ' first played at level ' + (first + 1) + ' for ' + scale;
      let bad = '';
      for (let k = 0; k < L - 1 && !bad; k++) {
        const level = R.next(den, ds, g.marks[den.id]), label = R.label(den, ds, g.marks[den.id]), medal = ['gold', 'silver', 'bronze'][(k + si) % 3];
        if (label && label.length > longest.length) longest = label;
        if (level !== order[k] || level === first) bad = 'replay ' + (k + 1) + ' uses level ' + (level + 1);
        else if (!den.beats.every(b => b.variants[level])) bad = 'level ' + (level + 1) + ' has no numbers';
        else if (label !== 'Play ' + den.name + ' again with new numbers') bad = 'the offer reads "' + label + '"';
        else {
          const res = R.keep(g.marks, den, ds, level, medal);
          if (!res || res.kind !== 'first' || res.medal !== medal || res.best !== medal || res.before !== null || res.left !== L - 2 - k || res.level !== level) bad = 'a first mark is reported as ' + JSON.stringify(res);
          else if (g.marks[den.id].levels[level] !== medal || g.marks[den.id].last !== level) bad = 'the mark is not kept';
          else if (earnedPrint(g) !== was) bad = 'a replay changed something that was earned';
        }
      }
      // all five beaten now: the first-played level has waited longest, so it is next unless it is gold and another is not
      const best = R.best(ds, g.marks[den.id]), next = R.next(den, ds, g.marks[den.id]), label = R.label(den, ds, g.marks[den.id]);
      if (!bad && !best.every(Boolean)) bad = 'not every level counts as beaten';
      if (!bad && best[first] !== scale) bad = 'the scale does not count for the level it was won at';
      if (!bad && (next < 0 || best[next] === 'gold' && best.some(m => m !== 'gold'))) bad = 'with every level beaten it offers level ' + (next + 1) + ' although others are not yet gold';
      if (!bad && scale !== 'gold' && next !== first) bad = 'with every level beaten it should begin the round at the level first played';
      if (!bad && label !== 'Play ' + den.name + ' again' + (best[next] === 'gold' ? '' : ' for a better mark')) bad = 'with every level beaten the offer reads "' + label + '"';
      if (!bad && Object.keys(g.marks).join() !== den.id) bad = 'marks were written for another den';
      ok(!bad, tag + ': ' + bad);
      runs++;
    });
  });

  // once every level is beaten and gold, the levels simply take turns, the first-played one first
  {
    const g = gameWith(1, 'gold'), ds = g.dens.den1, turns = [];
    [2, 3, 4, 0].forEach(level => R.keep(g.marks, den1, ds, level, 'gold'));
    for (let k = 0; k < 11; k++) { const level = R.next(den1, ds, g.marks.den1); turns.push(level); R.keep(g.marks, den1, ds, level, 'gold'); }
    ok(same(turns, [1, 2, 3, 4, 0, 1, 2, 3, 4, 0, 1]), 'all gold: the levels take turns in the same order, round and round (got ' + turns.join(' ') + ')');
    ok(R.label(den1, ds, g.marks.den1) === 'Play Halfway Crossing again', 'all gold: the offer promises neither new numbers nor a better mark');
  }
  // levels not yet gold come round first, and a better result replaces a worse one but never the other way
  {
    const g = gameWith(1, 'gold'), ds = g.dens.den1, was = earnedPrint(g), play = (level, medal) => R.keep(g.marks, den1, ds, level, medal), next = () => R.next(den1, ds, g.marks.den1);
    play(2, 'silver'); play(3, 'gold'); play(4, 'bronze'); play(0, 'gold');
    ok(next() === 2, 'the round passes over the gold levels to the first that is not gold');
    let r = play(2, 'silver');
    ok(r.kind === 'same' && r.best === 'silver' && r.before === 'silver' && r.left === 0 && next() === 4, 'the same result again changes nothing, and the next level not yet gold has its turn');
    r = play(4, 'gold');
    ok(r.kind === 'better' && r.best === 'gold' && r.before === 'bronze' && g.marks.den1.levels[4] === 'gold' && next() === 2, 'a better result replaces the mark');
    r = play(2, 'bronze');
    ok(r.kind === 'same' && r.medal === 'bronze' && r.best === 'silver' && g.marks.den1.levels[2] === 'silver' && next() === 2, 'a worse result never lowers a mark, and the one level not yet gold is offered until it is');
    r = play(2, 'gold');
    ok(r.kind === 'better' && R.best(ds, g.marks.den1).every(m => m === 'gold') && next() === 3, 'and once it is gold the turns go on from there');
    ok(earnedPrint(g) === was, 'none of that touched the scale, the sparks or the level of the next den');
  }
  // the level first played: its scale counts as its result, a replay there can better the mark but never the scale
  {
    const g = gameWith(3, 'bronze'), ds = g.dens.den1, was = earnedPrint(g);
    [4, 2, 1, 0].forEach(level => R.keep(g.marks, den1, ds, level, 'gold'));
    ok(R.next(den1, ds, g.marks.den1) === 3 && R.label(den1, ds, g.marks.den1) === 'Play Halfway Crossing again for a better mark', 'a bronze scale\'s own level is offered once the others are beaten');
    let r = R.keep(g.marks, den1, ds, 3, 'silver');
    ok(r.kind === 'better' && r.before === 'bronze' && r.best === 'silver' && ds.medal === 'bronze' && earnedPrint(g) === was, 'a better mark at the scale\'s level leaves the scale as it was');
    const h = gameWith(3, 'gold'), hs = h.dens.den1;
    r = R.keep(h.marks, den1, hs, 3, 'bronze');
    ok(r.kind === 'same' && r.best === 'gold' && R.best(hs, h.marks.den1)[3] === 'gold' && hs.medal === 'gold', 'a poor replay at a gold scale\'s level still shows gold there');
  }
  // nonsense is refused and writes nothing
  {
    const marks = {}, ds = rec(2, 'gold');
    ok(R.keep(marks, den1, ds, 5, 'gold') === null && R.keep(marks, den1, ds, -1, 'gold') === null && R.keep(marks, den1, ds, 1.5, 'gold') === null && R.keep(marks, den1, ds, 3, 'platinum') === null &&
      R.keep(marks, den1, rec(2, null), 3, 'gold') === null && R.keep(null, den1, ds, 3, 'gold') === null && R.keep(marks, null, ds, 3, 'gold') === null && same(marks, {}), 'a mark for no level, no medal or no finished den is not kept');
    // a damaged entry is rebuilt, not trusted
    const odd = { den1: { levels: 'gold', last: 9 } };
    const r = R.keep(odd, den1, ds, 3, 'silver');
    ok(r && r.kind === 'first' && same(odd.den1, { levels: [null, null, null, 'silver', null], last: 3 }), 'a damaged entry is rebuilt when a mark is kept');
  }

  // mending what a saved game holds
  {
    const dens = {}; H.DENS.forEach(d => { dens[d.id] = rec(1, 'gold'); });
    dens.den2 = rec(null, null);                                    // not finished
    const good = { den1: { levels: [null, 'silver', null, 'gold', 'bronze'], last: 4 }, ring3: { levels: ['gold', null, null, null, null], last: 0 } };
    const back = R.mend(JSON.parse(JSON.stringify(good)), dens);
    ok(same(back, good) && back.den1 !== good.den1 && same(R.mend(back, dens), good), 'saved marks come back as they were, however often they are mended');
    ok([undefined, null, 0, 7, 'marks', true, [], [good], () => 1].every(x => same(R.mend(x, dens), {})) && same(R.mend(good, undefined), {}) && same(R.mend(good, {}), {}), 'a game saved before replays, or with no dens, has no marks');
    const junk = JSON.parse('{"den1":{"levels":["gold","platinum",3,null,"bronze","gold","gold"],"last":9},"den2":{"levels":["gold",null,null,null,null],"last":0},"den3":{"levels":{"0":"gold"},"last":0},' +
      '"den4":{"levels":[null,null,null,null,null],"last":2},"den5":"gold","elder":{"levels":["gold","gold","gold","gold","gold"],"last":1},"nowhere":{"levels":["gold"],"last":0},' +
      '"forge1":{"levels":[null,"silver"],"last":"1"},"forge2":{"levels":["bronze",null,null,null,null],"last":3},"forge3":{"levels":[null,null,"gold"],"last":2.5},"forge4":[["gold"]],"__proto__":{"levels":["gold"]},"constructor":{"levels":["gold"]}}');
    const mended = R.mend(junk, dens);
    ok(same(mended, {
      den1: { levels: ['gold', null, null, null, 'bronze'], last: null },
      forge1: { levels: [null, 'silver', null, null, null], last: null },
      forge2: { levels: ['bronze', null, null, null, null], last: null },
      forge3: { levels: [null, null, 'gold', null, null], last: null }
    }), 'damaged marks are mended, not trusted: ' + JSON.stringify(mended));
    ok(Object.keys(mended).every(id => mended[id].levels.length === L && R.next(H.denById(id), dens[id], mended[id]) >= 0), 'and what is left can be played on from');
  }

  // how far the replays have got, for the journal
  {
    const g = gameWith(2, 'silver');
    ok(same(R.count(g), { beaten: 45, of: 225, marks: 0 }) && R.sum(g) === '' && same(R.count({}), { beaten: 0, of: 225, marks: 0 }) && R.sum({}) === '' && R.sum(undefined) === '', 'before any den is played again the journal says nothing of it');
    R.keep(g.marks, den1, g.dens.den1, 3, 'gold'); R.keep(g.marks, den1, g.dens.den1, 4, 'bronze'); R.keep(g.marks, skill[7], g.dens[skill[7].id], 3, 'silver'); R.keep(g.marks, den1, g.dens.den1, 3, 'silver');
    ok(same(R.count(g), { beaten: 48, of: 225, marks: 3 }) && R.sum(g) === 'With dens played again, 48 of 225 levels of numbers are beaten.', 'levels beaten are counted once each, scales included');
    ok(H.cloud.print(g) !== H.cloud.print(gameWith(2, 'silver')), 'a mark changes the saved game\'s fingerprint, so it is saved');
    const full = gameWith(0, 'gold');
    skill.forEach(d => { for (let i = 1; i < L; i++) R.keep(full.marks, d, full.dens[d.id], i, 'gold'); });
    ok(R.count(full).beaten === 225 && R.count(full).marks === 180 && H.shop.earned(full) === H.shop.earned(gameWith(0, 'gold')), 'every level of every den beaten earns no sparks: the shop stays in balance');
  }

  // the words
  {
    const res = (kind, medal, best, left, level) => ({ kind, medal, best, left, level, before: null });
    const said = [R.hello(den1, true), R.hello(den1, false), R.note(3), R.said(['gold', null, 'silver', null, 'bronze']), R.sum(gameWith(1, 'gold'))];
    skill.forEach(d => {
      said.push(R.back(d), R.hello(d, true), R.hello(d));
      ['gold', 'silver', 'bronze'].forEach(m => { for (let left = 0; left < L - 1; left++) said.push(R.told('Zuzu', d, res('first', m, m, left, left))); said.push(R.told('Zuzu', d, res('better', m, m, 0, 2)), R.told('Zuzu', d, res('same', 'bronze', m, 0, 4))); });
      said.push(R.label(d, rec(0, 'gold')), R.label(d, rec(4, 'bronze'), { levels: ['gold', 'gold', 'gold', 'gold', null], last: 0 }), R.label(d, rec(4, 'gold'), { levels: ['gold', 'gold', 'gold', 'gold', null], last: 0 }));
    });
    ok(said.every(x => typeof x === 'string' && x.indexOf(LONG) < 0 && !/undefined|NaN|null|  /.test(x)), 'everything said about playing again reads cleanly');
    ok(R.note(0) === ', again at level 1' && R.note(4) === ', again at level 5', 'the den\'s tools name the level being played again');
    ok(R.hello(den1, true) === 'Halfway Crossing can be played again with new numbers. Your scales are safe: playing again only adds a mark for that level.' &&
      R.hello(den1, false) === 'Halfway Crossing can be played again. Your scales are safe: playing again only adds a mark for that level.', 'the first offer of a sitting says that the scales are safe, and promises new numbers only when they are new');
    ok(R.told('Zuzu', den1, res('first', 'gold', 'gold', 3, 2)) === 'Zuzu earned a gold mark at Halfway Crossing, for level 3 numbers! Three more levels are still to try here.' &&
      R.told('Zuzu', den1, res('first', 'silver', 'silver', 1, 0)) === 'Zuzu earned a silver mark at Halfway Crossing, for level 1 numbers! One more level is still to try here.' &&
      R.told('Zuzu', den1, res('first', 'bronze', 'bronze', 0, 4)) === 'Zuzu earned a bronze mark at Halfway Crossing, for level 5 numbers! Every level here is beaten.', 'a first mark names the den, the level and what is left');
    ok(R.told('Zuzu', den1, res('better', 'gold', 'gold', 0, 1)) === 'A better mark! Level 2 at Halfway Crossing is gold now.' &&
      R.told('Zuzu', den1, res('same', 'bronze', 'silver', 0, 1)) === 'Solved again! The best for level 2 at Halfway Crossing is still silver.', 'a later replay says whether the mark got better');
    ok(R.back(den1) === 'Halfway Crossing is just as it was: the bridge is whole.' && /the ring is alight\.$/.test(R.back(H.denById('ring1'))) && /its fountain runs\.$/.test(R.back(H.denById('court1'))) && /the balance is in flower\.$/.test(R.back(H.denById('bal1'))) && /the bridge is whole\.$/.test(R.back(H.denById('forge1'))),
      'leaving early says that the den is as it was, in the words of its isle');
    ok(R.said(['gold', null, 'silver', null, 'bronze']) === 'Best at each level of numbers: level 1 gold, level 2 not played yet, level 3 silver, level 4 not played yet, level 5 bronze', 'the journal\'s coins can be read out');
  }
  const page = require('fs').readFileSync(path.join(dir, 'index.html'), 'utf8');
  ok(page.indexOf('js/replay.js') > page.indexOf('js/weigh.js') && page.indexOf('js/replay.js') < page.indexOf('js/main.js'), 'the page loads the replay rules before the game starts');
  ok(/Any finished den, except an Elder's, can be played again from its stone/.test(page) && /it never changes the scale, the sparks or the dragon/.test(page), 'the grown-ups are told how playing again works');
  console.log('playing again:', runs, 'runs of four replays (' + skill.length + ' dens, 5 first levels, 3 scales), each in the promised order with nothing earned changed | longest offer: "' + longest + '" (' + longest.length + ' letters)');
}

// ---------- the villages: who lives where, what they say, and the ways they point ----------
{
  const K = H.folk, LONG = '\u2014', HATS = ['puff', 'straw', 'cap', 'hood', 'band', 'wrap', 'leaf', 'tall'];
  ok(K.VILLAGES.length === W.ISLES.length && K.VILLAGES.length === 9 && K.VILLAGES.every((V, i) => V.isle === i && V.name.length > 3 && V.sign.indexOf(V.name + '. ') === 0 && V.sign.indexOf(LONG) < 0), 'nine villages, one on each isle, each with a sign that begins with its name');
  ok(K.FOLK.length === 54 && new Set(K.FOLK.map(v => v.id)).size === 54 && new Set(K.FOLK.map(v => v.name)).size === 54 && new Set(K.FOLK.map(v => v.craft)).size === 54, '54 villagers, no two alike');
  W.ISLES.map(I => I.id).forEach(isle => {
    const mine = K.FOLK.filter(v => v.isle === isle), dens = H.densOn(isle, 'den');
    ok(mine.length === 6 && mine.filter(v => !v.den).length === 1 && !mine[5].den, 'isle ' + isle + ' has five watchers and one keeper of the green, listed last');
    ok(dens.length === 5 && dens.every((d, k) => mine[k].den === d.id && d.slot === k), 'every den on isle ' + isle + ' has a watcher of its own, in the order of the dens');
  });
  // what they say
  const texts = [];
  K.FOLK.forEach(v => {
    ok(v.wonders.length === 2, v.id + ' has two wonders');
    [v.work, v.work1].concat(v.wonders).filter(Boolean).forEach(t => texts.push([v.id, t]));
    ok(/^(the |keeper of )/.test(v.craft), v.id + "'s craft reads well after a name");
    ok(Array.isArray(v.look) && v.look.length === 4 && HATS.includes(v.look[1]) && (v.look[1] === 'tall') === !v.den, v.id + ' has a look, and only keepers wear the tall hat');
    ok(K.byId[v.id] === v, v.id + ' can be found by name');
  });
  ok(K.WONDERS === 108, '108 wonders in all');
  ok(new Set(texts.map(t => t[1])).size === texts.length, 'no two things said are the same');
  texts.forEach(([id, t]) => ok(t.length >= 70 && t.length <= 240 && t.indexOf(LONG) < 0 && /[.!?]$/.test(t) && !/\s\s|undefined/.test(t), id + ': "' + t.slice(0, 34) + '..." is plain and fits the panel (' + t.length + ')'));
  K.FOLK.filter(v => v.isle === 2).forEach(v => ok(!/degree|\d/.test(K.work(v, true)), v.id + ' can tell of their craft without degrees, for level 1'));
  K.FOLK.filter(v => v.isle === 3).forEach(v => ok(!/percent|%/.test(K.work(v, true)), v.id + ' can tell of their craft without percent, for level 1'));
  K.FOLK.filter(v => v.isle === 4).forEach(v => ok(!v.work1 && !/\bx\b|equation/.test(v.work), v.id + ' tells of their craft in things that can be held, with no x'));
  K.FOLK.forEach(v => ok(K.work(v, false) === v.work && (v.isle === 2 || v.isle === 3 || !v.work1), v.id + ' has one wording of their craft, or two in Lantern Wood and Saffron Sands'));
  // a legend says that it is one
  const legends = texts.filter(t => /^They say/.test(t[1])).map(t => t[0]);
  ok(legends.join() === 'hobb,orla,rosa,zahir,ama,edda,morwen,hazel,greta', 'each keeper of a green tells one legend, and it begins "They say" (' + legends.join() + ')');
  // the numbers in what is said
  ok(/2, 3, 4, 6 and 12/.test(K.byId.hobb.work) && K.FOLD.join() === '2,3,4,6,12' && K.FOLD.every(d => 12 % d === 0), 'the Fold is cut into halves, thirds, quarters, sixths and twelfths, and its keeper says so');
  let together = [];
  for (let b = 1; b <= K.BEATS; b++) if (b % K.BELLS[0] === 0 && b % K.BELLS[1] === 0) together.push(b);
  ok(K.BEATS === 12 && together.join() === '12' && /3rd beat/.test(K.byId.orla.work) && /4th/.test(K.byId.orla.work) && /12th/.test(K.byId.orla.work) && /3rd beat/.test(K.VILLAGES[1].sign) && /4th/.test(K.VILLAGES[1].sign),
    'the Twin Bells ring together on the 12th beat of 12 and on no other, as their warden says');
  ok(K.ROSE === 8 && 360 / K.ROSE === 45 && /eight points/.test(K.byId.rosa.work) && /45 degrees/.test(K.byId.rosa.work) && /eight points/.test(K.VILLAGES[2].sign), 'the Wind Rose has eight points, 45 degrees apart');
  ok(K.POSTS.join() === '1,2,3' && K.SHADOW === 2 && /1, 2 and 3 paces/.test(K.byId.zahir.work) && /2, 4 and 6 paces/.test(K.byId.zahir.work) && /twice as long/.test(K.byId.zahir.work) && /twice as long/.test(K.VILLAGES[3].sign),
    'every Shadow Post has a shadow twice as long as itself, as their keeper says');
  ok(K.BOUGH.baskets === 3 && K.BOUGH.gourds === 12 && K.BOUGH.gourds % K.BOUGH.baskets === 0 && /3 baskets/.test(K.byId.ama.work) && /12 gourds/.test(K.byId.ama.work) && K.byId.ama.work.indexOf('as much as ' + K.BOUGH.gourds / K.BOUGH.baskets + ' gourds') > 0 && /3 baskets/.test(K.VILLAGES[4].sign) && /12 gourds/.test(K.VILLAGES[4].sign),
    'the Bough Balance hangs level with 3 baskets against 12 gourds, and its keeper says what one basket weighs');
  ok(/holds 5\b/.test(K.byId.tavi.work) && /4 paces long/.test(K.byId.mako.work) && /as much as 5 sacks/.test(K.byId.lio.work) && /holds 6 spoonfuls/.test(K.byId.suri.work) && /3 melons and 6 limes/.test(K.byId.benno.work), 'the sums in the crafts of Levelbough come out');
  ok(K.MERE.strips === 10 && K.MERE.squares === 10 && /10 strips/.test(K.byId.edda.work) && /100 squares/.test(K.byId.edda.work) && /0\.1 of the Mere/.test(K.byId.edda.work) && /0\.01 of the Mere/.test(K.byId.edda.work) && /10 strips of 10 squares/.test(K.VILLAGES[5].sign) && /0\.1 of the Mere/.test(K.VILLAGES[5].sign),
    'the Mere is 10 strips of 10 squares, and its keeper says what a strip and a square are worth');
  ok(/0\.7 of it is gone/.test(K.byId.inga.work) && /12 of them/.test(K.byId.aksel.work) && /0\.34 of the way/.test(K.byId.runa.work) && /5 tenths is half of 10 tenths/.test(K.byId.sten.work) && /1\.3 metres deep/.test(K.byId.marit.work), 'the sums in the crafts of Pointmere come out');
  K.FOLK.filter(v => v.isle === 5).forEach(v => ok(!/\d\.\d+[.,]/.test(v.work + ' ' + v.wonders.join(' ')), v.id + ' never ends a decimal with a full stop or a comma, so no child has to wonder which dot is which'));
  ok(K.TIDE.marks === 20 && K.TIDE.low === 4 && K.TIDE.high === 16 && Math.abs(K.tideAt(0) - 4) < 1e-9 && Math.abs(K.tideAt(24) - 16) < 1e-9 && Math.abs(K.tideAt(48) - 4) < 1e-9 && K.tideAt(12) > 4 && K.tideAt(12) < 16 &&
    /20 marks/.test(K.byId.morwen.work) && /4 and 12 make 16/.test(K.byId.morwen.work) && /16 take away 12 leaves 4/.test(K.byId.morwen.work) && /20 marks/.test(K.VILLAGES[6].sign) && /climbs 12 marks/.test(K.VILLAGES[6].sign) && /from 4 up to 16/.test(K.VILLAGES[6].sign),
    'the Tide Staff has 20 marks and its ring goes from 4 up to 16 and down again, and its keeper and its sign say so');
  ok(45 + 32 === 77 && /45 cockles/.test(K.byId.kerra.work) && /32 more/.test(K.byId.kerra.work) && /77 cockles/.test(K.byId.kerra.work) && 64 - 22 === 42 && /64 lamps/.test(K.byId.corin.work) && /lit 22/.test(K.byId.corin.work) && /42 lamps to go/.test(K.byId.corin.work) &&
    /costs 98/.test(K.byId.pell.work) && /adding 100 and then taking 2 away/.test(K.byId.pell.work) && 82 - 47 === 35 && 3 + 30 + 2 === 35 && /mark 47/.test(K.byId.isla.work) && /mark 82/.test(K.byId.isla.work) && /35 marks long/.test(K.byId.isla.work) &&
    90 - 88 === 2 && 88 - 80 === 8 && /88 fish/.test(K.byId.gwen.work) && /only 2 from 90 but 8 from 80/.test(K.byId.gwen.work), 'the sums in the crafts of Tidemark come out');
  ok(8849 + 10900 > 19000 && 8849 + 10900 < 20000 && /nearly 20 kilometres/.test(K.byId.isla.wonders[1]) && /35/.test(K.byId.isla.wonders[0]) && /64 take away 22 is 42/.test(K.byId.corin.wonders[0]), 'the sums in the wonders of Tidemark come out');
  // a saved game's record of them
  ok(JSON.stringify(K.mend({ met: ['bram', 'nobody', 'bram'], wonders: ['bram.0', 'bram.7', 'x.0', 'bram.0'] })) === JSON.stringify({ met: ['bram'], wonders: ['bram.0'] }), 'a saved record keeps only what exists, once');
  ok([undefined, null, 3, { met: 3 }, { wonders: 'x' }].every(x => JSON.stringify(K.mend(x)) === JSON.stringify(K.fresh())), 'a game saved before the villages gets an empty record');
  const bram = K.byId.bram, both = { met: [], wonders: ['bram.0', 'bram.1'] };
  ok(K.nextWonder(K.fresh(), bram, -1) === 0 && K.nextWonder({ met: [], wonders: ['bram.0'] }, bram, 0) === 1 && K.nextWonder({ met: [], wonders: ['bram.1'] }, bram, 1) === 0, 'a wonder not yet heard is told first');
  ok(K.nextWonder(both, bram, 1) === 0 && K.nextWonder(both, bram, 0) === 1 && K.nextWonder(both, bram, -1) === 0 && K.nextWonder(both, bram, null) === 0, 'and once both are heard they take turns');

  // the ways: the dens are where the words say they are
  ok(Math.abs(2 * Math.PI * W.DECK_R - K.ROUND) < 0.5 && K.ROUND === 440, 'the ring path is 440 metres round');
  const game = (isle, done, awake, level) => {
    const st = { dens: {}, awake: W.ISLES.map(() => false), level: level == null ? 1 : level };
    H.DENS.forEach(d => { st.dens[d.id] = { medal: null }; });
    H.densOn(isle, 'den').forEach((d, k) => { if (done >> k & 1) st.dens[d.id].medal = 'gold'; });
    st.awake[isle] = !!awake;
    return st;
  };
  let waysSaid = 0;
  W.ISLES.map(I => I.id).forEach(isle => {
    const I = W.ISLES[isle], dens = H.densOn(isle, 'den'), elder = H.densOn(isle, 'elder')[0];
    // walking in from the beach, or from the black road, towards the middle of the isle
    const from = W.toWorld(isle, W.START.x, W.START.z), cross = W.toWorld(isle, 0, W.DECK_R), fx = cross.x - from.x, fz = cross.z - from.z;
    const leftX = fz, leftZ = -fx;                                    // the walker's left: actors.js has the child's right as (-fz, fx)
    const a0 = Math.atan2(cross.z - I.cz, cross.x - I.cx), turnsLeft = (-Math.sin(a0) * leftX + Math.cos(a0) * leftZ) > 0 ? 1 : -1;
    ok(Math.abs(Math.hypot(cross.x - I.cx, cross.z - I.cz) - W.DECK_R) < 1e-6 && W.onPath(cross.x, cross.z) && W.onPath((from.x + cross.x) / 2, (from.z + cross.z) / 2), 'on isle ' + isle + ' the path in meets the ring path');
    dens.forEach(den => {
      const at = den.power === 'beam' || true ? W.toWorld(isle, W.CH[den.slot].cx * W.DECK_R, W.CH[den.slot].cz * W.DECK_R) : null;
      const a1 = Math.atan2(at.z - I.cz, at.x - I.cx);
      const tenths = (((a1 - a0) * turnsLeft / (2 * Math.PI) * 10) % 10 + 10) % 10, tl = Math.round(tenths);
      ok(Math.abs(tenths - tl) < 1e-6 && tl === 2 * den.slot + 1, den.name + ' is ' + (2 * den.slot + 1) + ' tenths of the way round, going left (' + tenths.toFixed(3) + ')');
      const short = Math.min(tl, 10 - tl), side = tl < 5 ? 'left' : (tl > 5 ? 'right' : 'either way');
      ok(Math.abs(W.DECK_R * short / 10 * 2 * Math.PI - short * 44) < 0.2, den.name + ' is ' + short * 44 + ' metres along the ring path');
      // with every way open
      const g = { den: den, also: null, awake: false, left: true, right: true };
      [false, true].forEach(words => {
        const t = K.way(isle, g, words), said = (t.match(/go (left|right|either way)/) || [])[1];
        ok(t.indexOf(den.name) >= 0 && said === side, den.name + ': the way names the den and goes ' + side + ' (' + said + ')');
        if (isle === 0) ok(t.indexOf(K.TENTHS[short]) >= 0 && (short === 5 || t.indexOf(K.TENTHS[10 - short]) >= 0), den.name + ': the way is said in fractions that make one whole');
        if (isle === 1) ok(t.indexOf(short + ' times 44 is ' + short * 44 + ' metres') >= 0, den.name + ': the way is said in metres');
        if (isle === 2 && !words) ok(t.indexOf(short * 36 + ' degrees') >= 0, den.name + ': the way is said in degrees');
        if (isle === 2 && words) ok(t.indexOf(K.TENTHS[short] + ' of a full turn') >= 0 && !/degree/.test(t), den.name + ': the way is said in turns for level 1');
        if (isle === 3 && !words) ok(t.indexOf(short * 10 + ' percent') >= 0 && (short === 5 || t.indexOf((10 - short) * 10 + ' percent') >= 0), den.name + ': the way is said in percent that make 100');
        if (isle === 3 && words) ok((short === 5 ? /half way/.test(t) : t.indexOf(K.TENTHS[short]) >= 0) && !/percent/.test(t), den.name + ': the way is said in tenths for level 1');
        if (isle === 4 && !words) ok(short === 5 ? /where n \+ n = 10\./.test(t) : t.indexOf('where n + ' + (10 - short) + ' = 10.') > 0 && t.indexOf((10 - short) + ' tenths') > 0 && t.indexOf(' ' + short + ' tenth') < 0, den.name + ': the way is said as a number to find, and is not given away');
        if (isle === 4 && words) ok((short === 5 ? /half way/.test(t) : t.indexOf(K.TENTHS[short]) >= 0) && !/\bn\b/.test(t), den.name + ': the way is said in tenths for level 1');
        if (isle === 5) ok(t.indexOf('0.' + short + ' of the way round') >= 0 && (short === 5 ? /which is one half/.test(t) : t.indexOf('0.' + (10 - short) + ' of the ring') >= 0), den.name + ': the way is said in decimals that make 1');
        if (isle === 7) ok(t.indexOf(den.name + ' is ' + short * 10 + ' hurdles along: the fence round a plot ' + K.FENCES[short * 10][0] + ' by ' + K.FENCES[short * 10][1] + '.') > 0 && 2 * (K.FENCES[short * 10][0] + K.FENCES[short * 10][1]) === short * 10 &&
          /The ring path is 100 hurdles round/.test(t) && (short === 5 || t.indexOf('The other way is ' + (100 - short * 10) + '.') > 0), den.name + ': the way is said in hurdles of fence, as many as go round a plot, and the two ways make 100');
        if (isle === 8) ok(t.indexOf(den.name + ' is by the cairn of ' + (tl === 1 ? '1 stone' : tl + ' stones') + (short === 5 ? ': the middle one.' : '.')) > 0 && W.WAYMARKS[tl - 1].n === tl &&
          (short === 5 ? /from 1 stone to 9\./.test(t) : t.indexOf(tl < 5 ? '1 stone, then 2, then 3.' : '9 stones, then 8, then 7.') > 0), den.name + ': the way is said by the waymark cairn that stands beside it, and by which way their stones count');
        if (isle === 6) ok(t.indexOf(den.name + ' stands at ' + tl * 10) >= 0 && (short === 5 ? /50 on from 0 or 50 back from 100/.test(t) : t.indexOf(tl < 5 ? tl * 10 + ' on from 0. The other way is ' + (100 - tl * 10) + ' back.' : (100 - tl * 10) + ' back from 100. The other way is ' + tl * 10 + ' on.') > 0), den.name + ': the way is said as a mark on a pier of 100, and as a leap on from 0 or back from 100');
      });
    });
    // every state an isle can be in, and some it cannot
    for (let done = 0; done < 32; done++) [false, true].forEach(awake => {
      const st = game(isle, done, awake), g = K.goal(isle, st), open = dens.filter(d => !st.dens[d.id].medal), n = 5 - open.length;
      if (awake) ok(g.den === (open[0] || null) && !g.also, 'isle ' + isle + ' ' + done + ': with the Elder awake, any den left is where to go');
      else if (n >= 4) ok(g.den === elder && g.also === (open[0] || null), 'isle ' + isle + ' ' + done + ': with four scales the Elder is next, and a den left over is named');
      else ok(g.den === open[0] && !g.also, 'isle ' + isle + ' ' + done + ': the first den left is next');
      if (g.den && g.den.kind === 'den') {
        const L = W.ISLES[isle].whole || dens.every(d => d.slot >= g.den.slot || st.dens[d.id].medal), R = W.ISLES[isle].whole || dens.every(d => d.slot <= g.den.slot || st.dens[d.id].medal);      // only an isle with bridges can have a way round closed
        ok(g.left === L && g.right === R && g.left, 'isle ' + isle + ' ' + done + ': which ways round are whole (left ' + g.left + ', right ' + g.right + ')');
      }
      [false, true].forEach(words => {
        const t = K.way(isle, g, words), said = (t.match(/go (left|right|either way)/) || [])[1];
        waysSaid++;                                                  // (an Elder awake with fewer than four scales cannot happen in play: those words may run longer)
        ok(typeof t === 'string' && t.length > 40 && t.length <= (awake && n < 4 ? 300 : 260) && t.indexOf(LONG) < 0 && !/undefined|NaN|\s\s/.test(t) && /[.!]$/.test(t), 'isle ' + isle + ' ' + done + ' ' + awake + ': the way is plain words (' + t.length + ')');
        if (g.den && g.den.kind === 'den') {
          const tl = 2 * g.den.slot + 1, shortSide = tl < 5 ? 'left' : (tl > 5 ? 'right' : null);
          ok(said === 'left' ? g.left : (said === 'right' ? g.right : (said === 'either way' && g.left && g.right)), 'isle ' + isle + ' ' + done + ': the way that is told can be walked (' + said + ')');
          if (shortSide && (shortSide === 'left' ? g.left : g.right)) ok(said === shortSide, 'isle ' + isle + ' ' + done + ': the short way is told when it is whole');
          if (shortSide && !(shortSide === 'left' ? g.left : g.right)) ok(/still broken/.test(t) && said !== shortSide, 'isle ' + isle + ' ' + done + ': a broken bridge on the short way is spoken of');
          ok(!/Mend the nearest one first/.test(t), 'isle ' + isle + ' ' + done + ': there is always a way round');
          if (!shortSide && !(g.left && g.right)) ok(/still broken/.test(t), 'isle ' + isle + ' ' + done + ': half way round, a broken bridge on one side is spoken of');
          ok(awake === /is awake, but one/.test(t), 'isle ' + isle + ' ' + done + ': a den left after the Elder woke is said to be the last');
        } else if (g.den) ok(!said && (g.also ? t.indexOf(g.also.name) > 0 : !/still waiting/.test(t)), 'isle ' + isle + ' ' + done + ': the way to the Elder, and who still waits');
        else ok(!said && /black road/i.test(t), 'isle ' + isle + ' ' + done + ': with nothing left, the black roads are pointed out');
      });
    });
  });
  // from a keeper at a den, the way is the way home; at level 1 in Lantern Wood nobody speaks of degrees
  K.FOLK.forEach(v => {
    const home = K.wayFrom(v, 'den', game(v.isle, 0, false));
    ok(home.indexOf(K.VILLAGES[v.isle].name) === 0 && /stone with the blue light/.test(home) && home.length < 240, v.id + ' at a den tells the way home, and what to do');
    ['done', 'home', 'keeper'].forEach(at => {
      const t = K.wayFrom(v, at, game(v.isle, 3, false, 0));
      ok(v.isle === 2 ? !/degree/.test(t) : (v.isle === 3 ? !/percent/.test(t) : (v.isle === 4 ? !/\bn\b/.test(t) : t === K.wayFrom(v, at, game(v.isle, 3, false, 3)))), v.id + ' ' + at + ': the level changes the words only in Lantern Wood, Saffron Sands and Jade Jungle');
      ok(K.wayFrom(v, at, game(v.isle, 3, false, 2)) === K.way(v.isle, K.goal(v.isle, game(v.isle, 3, false, 2)), false), v.id + ' ' + at + ': anyone not at a den tells the way to the next one');
    });
    // greetings
    const den = v.den ? H.denById(v.den) : null, said = [];
    (v.den ? ['den', 'done', 'home'] : ['keeper']).forEach(at => { for (let n = 0; n <= 5; n++) said.push(K.greet(v, at, den, n)); });
    ok(said.every(t => t.length > 30 && t.length <= 240 && t.indexOf(LONG) < 0 && !/undefined|\s\s/.test(t)), v.id + ' greets in plain words');
    if (den) ok(K.greet(v, 'den', den, 0).indexOf(den.name) > 0 && K.greet(v, 'den', den, 0).indexOf(v.name) > 0 && K.greet(v, 'done', den, 0).indexOf(K.VILLAGES[v.isle].name) > 0, v.id + ' names the den they watch, and the village they go home to');
    else ok(new Set(said).size === 6 && /None of them/.test(said[0]) && /One of the five/.test(said[1]) && /4 of the five/.test(said[4]) && /All five/.test(said[5]), v.id + ' counts the neighbours who are home');
  });
  console.log('villages:', K.FOLK.length, 'villagers,', texts.length, 'things said about crafts and wonders,', waysSaid, 'ways told, every one of them walkable');
}

// ---------- saved games: one nest for each child, kept with the player's account ----------
// The page's host is played by a stand-in store, and the clock is run by hand.
async function savedGameChecks() {
  const C = H.cloud, realClock = C.clock, realRandom = Math.random, DASH = String.fromCharCode(8212);
  const clone = x => JSON.parse(JSON.stringify(x));
  Math.random = () => 0.5;                                          // the wait before a second try is partly chance: here it is always 4 seconds
  const clock = { t: 5000000, q: [], now() { return this.t; },
    set(fn, ms) { const id = { fn, at: this.t + ms }; this.q.push(id); return id; },
    clear(id) { this.q = this.q.filter(x => x !== id); } };
  C.clock = clock;
  const settle = () => new Promise(r => setImmediate(r));          // let every promise that is ready run
  async function pass(ms) {                                         // run the clock forward, firing timers in order
    const end = clock.t + ms;
    for (;;) {
      await settle();
      const next = clock.q.filter(x => x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      clock.q = clock.q.filter(x => x !== next);
      clock.t = Math.max(clock.t, next.at);
      next.fn();
    }
    clock.t = end;
    await settle();
  }
  const game = (id, savedAt, started, more) => Object.assign({ v: 1, id, name: 'Ember', started: started !== false, dens: {}, sparks: [], bonus: 0, time: 0, pos: null, savedAt }, more || {});
  const nest = (id, g, made) => ({ id, made: made || 0, game: g });
  const kept = (g, made) => ({ v: 1, at: g.savedAt, made: made || 0, game: g });
  // the account's store: one document for each nest
  function store(docs) {
    const s = { docs: clone(docs || {}), sets: 0, wrote: [], subs: 0, gets: 0, live: [], fail: [], paths: [], hang: false, uid: 'u_test', db: true, direct: 'cached' };
    const snapOf = cached => {
      const meta = { fromCache: !!cached, hasPendingWrites: false };
      const ds = Object.keys(s.docs).sort().map(id => ({ id, exists: true, data: () => Object.freeze(clone(s.docs[id])), metadata: meta }));
      return { docs: ds, size: ds.length, empty: !ds.length, docChanges: () => [], metadata: meta };
    };
    const coll = {
      // a direct read: by default it only has a copy from an earlier visit, so that each check says when the store answers
      get() { s.gets++; return s.direct === 'fails' ? Promise.reject({ code: 'unavailable', message: 'lost' }) : Promise.resolve(snapOf(s.direct === 'cached')); },
      onSnapshot(next, error) { const l = { next, error }; s.subs++; s.live.push(l); return () => { s.live = s.live.filter(x => x !== l); }; },
      doc(id) { return { id, set(body) {
        s.sets++; s.wrote.push(id);
        const f = s.fail.shift();
        if (f) return Promise.reject({ code: f, message: 'refused' });
        if (s.hang) return new Promise(r => { s.release = () => { s.docs[id] = clone(body); r(); }; });
        s.docs[id] = clone(body);
        return Promise.resolve();
      } }; }
    };
    s.answer = cached => s.live.slice().forEach(l => l.next(snapOf(cached)));
    s.lose = code => s.live.splice(0).forEach(l => l.error({ code, message: 'lost' }));
    s.platform = { use: name => (s.never ? new Promise(() => {}) : Promise.resolve(
      name === 'db' ? (s.db ? { collection(p) { s.paths.push(p); return coll; } } : null) : name === 'user' ? { id: () => Promise.resolve(s.uid) } : null)) };
    return s;
  }
  // the game's side: its nests, which one is on screen, and a small faithful version of how it carries out a plan
  function player(list, cur) {
    const p = { nests: list, cur, egg: false, playing: null, plans: [], changes: 0, ids: 0 };
    const find = id => p.nests.find(n => n.id === id) || null;
    p.hooks = {
      nests: () => p.nests, find, valid: g => !!g && g.v === 1 && !!g.dens && Array.isArray(g.sparks),
      active: () => { const n = find(p.cur); return n && !p.egg ? n : null; },          // egg: a new egg is on screen, not the nest's saved game
      playing: () => p.playing, makeId: () => 'x' + (++p.ids), changed: () => { p.changes++; },
      apply: plan => {
        p.plans.push(plan);
        plan.fork.forEach(f => { const n = find(f.id); n.id = f.to; if (p.cur === f.id) p.cur = f.to; });
        plan.adopt.forEach(r => { const n = find(r.id); if (n) n.game = r.game; else p.nests.push(nest(r.id, r.game, r.made)); });
        plan.drop.forEach(id => { p.nests = p.nests.filter(n => n.id !== id); });
      }
    };
    p.game = () => find(p.cur).game;
    p.ids4 = () => p.nests.map(n => n.id).sort().join(',');
    return p;
  }
  const change = p => { const g = p.game(); g.bonus += 1; g.savedAt = clock.t; C.note(); };
  const begin = async (p, s, answer) => { C.begin(s.platform, p.hooks); await settle(); if (answer !== false) s.answer(false); await settle(); };

  // the rule itself
  let n = 0;
  const M = (local, remote, seen, playing) => { const o = C.merge(local, remote, seen || {}, playing || null, () => 'new' + (++n)); return { adopt: o.adopt.map(r => r.id), push: o.push, fork: o.fork, drop: o.drop, same: o.same }; };
  const is = (got, want) => JSON.stringify(got) === JSON.stringify(Object.assign({ adopt: [], push: [], fork: [], drop: [], same: [] }, want));
  const A = game('a', 200), B = game('b', 300);
  ok(is(M([], []), {}) && is(M([nest('n1', A)], []), { push: ['n1'] }) && is(M([], [nest('n1', A)]), { adopt: ['n1'] }), 'merge: a nest on one side only goes to the other');
  ok(is(M([nest('n1', A)], [nest('n1', game('a', 250))]), { adopt: ['n1'] }) && is(M([nest('n1', A)], [nest('n1', game('a', 150))]), { push: ['n1'] }) &&
    is(M([nest('n1', A)], [nest('n1', game('a', 200))]), { same: ['n1'] }), 'merge: two copies of one game, the newer wins');
  n = 0;
  ok(is(M([nest('n1', A)], [nest('n1', B)]), { adopt: ['n1'], push: ['new1'], fork: [{ id: 'n1', to: 'new1' }] }), 'merge: two different games in one nest are both kept');
  ok(is(M([nest('n1', game('a', 900))], [nest('n1', game('a', 200))], { n1: 200 }, 'n1'), { push: ['n1'] }), 'merge: a game played on while the account was slow is sent');
  n = 0;
  ok(is(M([nest('n1', game('a', 900))], [nest('n1', game('a', 250))], { n1: 200 }, 'n1'), { adopt: ['n1'], push: ['new1'], fork: [{ id: 'n1', to: 'new1' }] }), 'merge: unless the account held a newer save of it, when both are kept');
  ok(is(M([nest('n1', A)], [{ id: 'n1', gone: 500 }]), { drop: ['n1'] }) && is(M([nest('n1', A)], [{ id: 'n1', gone: 100 }]), { push: ['n1'] }) &&
    is(M([nest('n1', A)], [{ id: 'n1', gone: 500 }], {}, 'n1'), { push: ['n1'] }) && is(M([], [{ id: 'n1', gone: 500 }]), {}), 'merge: a nest removed on purpose is forgotten, unless it was played since');
  ok(is(M([nest('n1', A)], [{ id: 'n1', made: 0, game: null }]), { push: ['n1'] }) && is(M([], [{ id: 'n1', made: 0, game: null }]), {}), 'merge: a document that cannot be read is mended, never obeyed');
  ok(is(M([nest('n1', A), nest('n2', B)], [nest('n1', game('a', 250)), nest('n3', game('c', 1))]), { adopt: ['n1', 'n3'], push: ['n2'] }), 'merge: each nest is settled by itself');

  // no host at all: this browser only
  let p = player([nest('save', game('a', 100))], 'save'), s;
  C.begin(undefined, p.hooks);
  ok(C.state === 'local' && !C.waiting(), 'with no host the games are kept in this browser only');
  change(p); C.flush(); C.remove('save'); await pass(5000);
  ok(C.state === 'local', 'saving with no host does nothing and breaks nothing');

  // a first visit: a new egg and an empty account
  p = player([], 'n1'); s = store();
  C.begin(s.platform, p.hooks);
  ok(C.state === 'looking' && C.waiting(), 'the title screen waits while the account is asked');
  await settle();
  ok(s.subs === 1 && s.paths[0] === 'data/users/u_test', 'the games are kept in the player\'s own private place: ' + s.paths[0]);
  s.answer(true);
  ok(C.state === 'looking' && C.waiting(), 'a copy from an earlier visit is not an answer');
  s.answer(false);
  ok(C.state === 'ready' && !C.waiting() && p.plans.length === 1 && s.live.length === 0, 'an empty account: ready, and the listener is closed');
  C.note(); C.flush(); await pass(5000);
  ok(s.sets === 0 && Object.keys(s.docs).length === 0, 'an egg that has not hatched is never written');
  p.nests.push(nest('n1', game('g1', clock.t), 111)); C.note();
  await pass(1000); ok(s.sets === 0, 'a change is given a moment to settle');
  await pass(600);
  ok(s.sets === 1 && s.docs.n1.v === 1 && s.docs.n1.game.id === 'g1' && s.docs.n1.at === p.game().savedAt && s.docs.n1.made === 111, 'the hatched game is written once, to its own nest');
  change(p); await pass(300); change(p); await pass(300); change(p); await pass(2000);
  ok(s.sets === 1, 'writes keep a few seconds apart');
  await pass(3000);
  ok(s.sets === 2 && s.docs.n1.game.bonus === 3, 'a burst of changes is one write, with the last of them in it');
  for (let i = 0; i < 20; i++) { change(p); await pass(1000); }
  ok(s.sets >= 5 && s.sets <= 6, 'a spark every second for twenty seconds is a handful of writes, not twenty: ' + (s.sets - 2));
  await pass(6000); const settled = s.sets;
  ok(s.docs.n1.game.bonus === 23, 'and the last spark is in the account');
  for (let i = 1; i <= 6; i++) { p.game().pos = { x: i, z: 2 }; p.game().time += 8; C.note(); await pass(8000); }
  ok(s.sets === settled, 'walking about is not written every few seconds');
  p.game().pos = { x: 9, z: 2 }; await pass(12000); C.note(); await pass(100);
  ok(s.sets === settled + 1 && s.docs.n1.game.pos.x === 9, 'walking about is written once a minute');
  p.game().time += 500; C.note(); await pass(120000);
  ok(s.sets === settled + 1, 'the play clock alone is never a reason to write');
  p.game().pos = { x: 11, z: 2 }; C.flush(); await pass(10);
  ok(s.sets === settled + 2 && s.docs.n1.game.pos.x === 11, 'putting the page away writes what was not yet written');

  // the one saved game of the earlier version, opened in a browser that has none
  p = player([], 'n2'); s = store({ save: { v: 1, at: 4000, game: game('g1', 4000, true, { bonus: 30 }) } });
  await begin(p, s);
  ok(C.state === 'ready' && p.ids4() === 'save' && p.nests[0].game.bonus === 30 && p.nests[0].made === 0 && !Object.isFrozen(p.nests[0].game) && s.sets === 0, 'the saved game is taken up as the first nest, as a copy that can be played on');
  p.cur = 'save'; change(p); await pass(6000);
  ok(s.sets === 1 && s.docs.save.game.id === 'g1' && s.docs.save.game.bonus === 31, 'and it is saved again as it is played');

  // two children, two nests
  p = player([], 'n3'); s = store({ a: kept(game('ga', 100, true, { name: 'Ada' }), 1), b: kept(game('gb', 200, true, { name: 'Bo' }), 2) });
  await begin(p, s);
  ok(p.ids4() === 'a,b' && s.sets === 0, 'both children\'s games come back');
  const ada = clone(s.docs.a);
  p.cur = 'b'; change(p); await pass(6000); change(p); await pass(6000);
  ok(s.sets === 2 && s.wrote.every(id => id === 'b') && JSON.stringify(s.docs.a) === JSON.stringify(ada) && s.docs.b.game.bonus === 2, 'one child playing writes only that child\'s nest');
  p.cur = 'c9'; p.egg = true; C.note(); C.flush(); await pass(6000);
  ok(s.sets === 2, 'a third child\'s new egg is not written before it hatches');
  p.egg = false; p.nests.push(nest('c9', game('gc', clock.t, true, { name: 'Cy' }), 3)); C.note(); await pass(6000);
  ok(s.sets === 3 && s.docs.c9.game.name === 'Cy' && JSON.stringify(s.docs.a) === JSON.stringify(ada) && s.docs.b.game.bonus === 2, 'and when it hatches it gets a nest of its own, beside the others');

  // one game on two devices
  p = player([nest('save', game('g1', 100))], 'save'); s = store({ save: kept(game('g1', 200, true, { bonus: 7 })) });
  await begin(p, s);
  ok(p.game().bonus === 7 && s.sets === 0, 'an older copy in this browser gives way to the newer one');
  p = player([nest('save', game('g1', 300, true, { bonus: 9 }))], 'save'); s = store({ save: kept(game('g1', 200)) });
  await begin(p, s); await pass(10);
  ok(s.sets === 1 && s.docs.save.game.bonus === 9, 'a newer copy in this browser is sent to the account');
  p = player([nest('save', game('g1', 200))], 'save'); s = store({ save: kept(game('g1', 200)) });
  await begin(p, s); await pass(5000);
  ok(s.sets === 0, 'two copies with the same save need nothing');
  change(p); await pass(6000);
  ok(s.sets === 1, 'then the next change is written');

  // one nest, two different games: both are kept
  p = player([nest('save', game('here', 900, true, { name: 'Spark' }))], 'save'); s = store({ save: kept(game('there', 100, true, { bonus: 40 })) });
  await begin(p, s); await pass(10);
  ok(p.ids4() === 'save,x1' && p.cur === 'x1' && p.game().id === 'here', 'this browser\'s game moves to a nest of its own and stays on screen');
  ok(s.sets === 1 && s.docs.x1.game.id === 'here' && s.docs.save.game.id === 'there' && s.docs.save.game.bonus === 40, 'and the account ends up holding both');

  // a slow account: the player may go on, and still nothing is lost
  p = player([], 'n4'); s = store({ save: kept(game('old', 100, true, { bonus: 50 })) });
  C.begin(s.platform, p.hooks);
  await pass(9000); ok(C.waiting() && !C.late, 'the title screen waits up to ten seconds');
  await pass(1500); ok(C.state === 'looking' && C.late && !C.waiting(), 'after that the player may go on without the answer');
  p.nests.push(nest('n4', game('new', clock.t), 5)); p.playing = 'n4'; change(p); C.flush(); await pass(30000);
  ok(s.sets === 0 && s.docs.save.game.id === 'old', 'a game begun before the account answered is not written yet');
  s.answer(false); await pass(10);
  ok(C.state === 'ready' && p.ids4() === 'n4,save' && s.sets === 1 && s.docs.n4.game.id === 'new' && s.docs.save.game.bonus === 50, 'when the answer comes, the new game gets its own nest and the saved one is untouched');
  p = player([nest('save', game('g1', 200))], 'save'); s = store({ save: kept(game('g1', 200)) });
  C.begin(s.platform, p.hooks); await pass(11000);
  p.playing = 'save'; change(p); await pass(5000); s.answer(false); await pass(10);
  ok(p.ids4() === 'save' && s.sets === 1 && s.docs.save.game.bonus === 1, 'a game continued while the account was slow is sent, when the account held nothing newer');
  p = player([nest('save', game('g1', 200))], 'save'); s = store({ save: kept(game('g1', 200)) });
  C.begin(s.platform, p.hooks); await pass(11000);
  p.playing = 'save'; s.answer(false); await pass(8000);
  ok(s.sets === 0, 'and when nothing changed meanwhile, nothing is written');
  p = player([nest('save', game('g1', 200))], 'save'); s = store({ save: kept(game('g1', 260, true, { bonus: 8 })) });
  C.begin(s.platform, p.hooks); await pass(11000);
  p.playing = 'save'; change(p); await pass(5000); s.answer(false); await pass(10);
  ok(p.ids4() === 'save,x1' && p.cur === 'x1' && p.game().bonus === 1 && s.sets === 1 && s.docs.x1.game.bonus === 1 && s.docs.save.game.bonus === 8, 'but if the account held a newer save of it, both are kept, and the child plays on');

  // start over: a new egg in the same nest, which replaces the saved game only when it hatches
  p = player([nest('save', game('g1', 200))], 'save'); s = store({ save: kept(game('g1', 200)) });
  await begin(p, s);
  p.egg = true; C.note(); C.flush(); await pass(6000);
  ok(s.sets === 0 && s.docs.save.game.id === 'g1', 'a new egg leaves the saved game where it is');
  ok(/kept until the new egg hatches/.test(C.words(false, true, true).title), 'and the title screen says so');
  p.egg = false; p.nests[0].game = game('g2', clock.t); C.note(); await pass(6000);
  ok(s.sets === 1 && s.docs.save.game.id === 'g2' && Object.keys(s.docs).length === 1, 'the saved game is replaced, in the same nest, when the new egg hatches');

  // an egg is never written, whoever asks
  p = player([nest('save', game('g1', 200))], 'save'); s = store({ save: kept(game('g1', 200)) });
  await begin(p, s);
  p.nests.push(nest('e1', game('egg', 0, false), 4)); p.cur = 'e1'; C.note(); C.flush(); await pass(8000);
  ok(s.sets === 0 && !s.docs.e1, 'a nest that held only an egg would not be written either');

  // removing a saved game on purpose
  p = player([], 'n5'); s = store({ a: kept(game('ga', 100), 1), b: kept(game('gb', 200), 2) });
  await begin(p, s);
  p.cur = 'a'; p.nests = p.nests.filter(x => x.id !== 'b'); C.remove('b'); await pass(10);
  ok(s.sets === 1 && s.docs.b.gone === true && s.docs.b.at > 0 && !s.docs.b.game && s.docs.a.game.id === 'ga', 'removing a game leaves a note with the account, and touches no other nest');
  const note = clone(s.docs);
  p = player([nest('a', game('ga', 100), 1), nest('b', game('gb', 200), 2)], 'b'); s = store(note);
  await begin(p, s); await pass(10);
  ok(p.ids4() === 'a' && s.sets === 0, 'another device that still had the removed game forgets it');
  p = player([], 'n6'); s = store(note);
  await begin(p, s);
  ok(p.ids4() === 'a', 'and a clean browser is not handed it');
  p = player([nest('b', game('gb', note.b.at + 50, true, { bonus: 3 }), 2)], 'b'); s = store(note);
  await begin(p, s); await pass(10);
  ok(p.ids4() === 'a,b' && s.sets === 1 && s.docs.b.game.bonus === 3 && !s.docs.b.gone, 'a game played after it was removed elsewhere is kept, not lost');
  p = player([nest('b', game('gb', 200), 2)], 'b'); s = store(note);
  C.begin(s.platform, p.hooks); await pass(11000); p.playing = 'b'; change(p); s.answer(false); await pass(10);
  ok(p.ids4() === 'a,b' && !s.docs.b.gone, 'and a game is never taken away from a child who is playing it');
  p = player([nest('save', game('g1', 200))], 'save'); s = store({ save: kept(game('g1', 200)) });
  await begin(p, s);
  p.cur = 'n7'; p.nests.push(nest('n7', game('g7', clock.t), 9)); C.note();
  p.nests = p.nests.filter(x => x.id !== 'n7'); p.cur = 'save'; C.remove('n7'); await pass(8000);
  ok(s.sets === 0 && !s.docs.n7, 'a game removed before it ever reached the account leaves nothing behind');
  s.hang = true; change(p); await pass(5100);
  ok(s.sets === 1, 'a write is under way');
  p.nests = []; p.cur = 'n8'; C.remove('save'); await pass(1000); s.hang = false; s.release(); await pass(10);
  ok(s.sets === 2 && s.docs.save.gone === true, 'a game removed while it was being written still gets its note');
  p = player([nest('save', game('g1', 200))], 'save'); s = store({ save: kept(game('g1', 200)) });
  C.begin(s.platform, p.hooks); await settle();
  p.nests = []; p.cur = 'n9'; C.remove('save'); s.answer(false); await pass(10);
  ok(p.nests.length === 0 && s.sets === 1 && s.docs.save.gone === true, 'a game removed before the account answered is not handed back, and its note is left');

  // a document that cannot be read
  p = player([nest('save', game('g1', 200, true, { bonus: 4 }))], 'save'); s = store({ save: { v: 9, junk: true }, odd: { hello: 1 } });
  await begin(p, s); await pass(10);
  ok(p.ids4() === 'save' && s.sets === 1 && s.docs.save.game.bonus === 4 && s.docs.odd.hello === 1, 'a document that cannot be read is mended from this browser, and a stray one is left alone');

  // writes that fail
  p = player([nest('save', game('g1', 200))], 'save'); s = store({ save: kept(game('g1', 200)) });
  await begin(p, s);
  s.fail = ['unavailable']; change(p); await pass(5100);
  ok(s.sets === 1 && !C.failed, 'a write that did not get through is tried once more before anything is said');
  await pass(5200);
  ok(s.sets === 2 && s.docs.save.game.bonus === 1 && !C.failed, 'and the second try saves the game');
  s.fail = ['unavailable', 'unavailable']; change(p); await pass(5100);
  ok(s.sets === 3, 'the first of two failing writes');
  change(p); await pass(1600);
  ok(s.sets === 3, 'a change in the meantime does not jump the wait before the second try');
  await pass(6000);
  ok(s.sets === 4 && C.failed && C.state === 'ready', 'two failures in a row are reported');
  ok(/did not get through/.test(C.words(true, true, false).journal), 'the journal says that the last save did not get through');
  change(p); await pass(30000);
  ok(s.sets === 4, 'and the store is left alone for a while');
  await pass(31000); change(p); await pass(6000);
  ok(s.sets === 5 && !C.failed && s.docs.save.game.bonus === 5, 'then saving picks up again');
  s.fail = ['invalid_argument']; change(p); await pass(6000);
  ok(s.sets === 6 && C.state === 'local', 'a view that may not write here falls back to this browser');
  change(p); C.flush(); await pass(120000);
  ok(s.sets === 6, 'and stops trying');
  p = player([nest('save', game('g1', 200))], 'save'); s = store({ save: kept(game('g1', 200)) });
  await begin(p, s);
  s.hang = true; change(p); await pass(5100);
  ok(s.sets === 1, 'a write is under way');
  change(p); C.flush(); await pass(9000);
  ok(s.sets === 1, 'one write at a time: the next waits for the first');
  s.hang = false; s.release(); await pass(6000);
  ok(s.sets === 2 && s.docs.save.game.bonus === 2, 'then the newest game is written');

  // views with no saved games, and listeners that break
  p = player([nest('save', game('g1', 200))], 'save'); s = store(); s.db = false;
  C.begin(s.platform, p.hooks); await settle();
  ok(C.state === 'local' && !C.waiting(), 'signed out, or not allowed: this browser only');
  p = player([nest('save', game('g1', 200))], 'save'); s = store(); s.uid = null;
  C.begin(s.platform, p.hooks); await settle();
  ok(C.state === 'local', 'no identity: this browser only');
  p = player([nest('save', game('g1', 200))], 'save'); s = store(); s.never = true;
  C.begin(s.platform, p.hooks); await pass(70000);
  ok(C.state === 'looking' && C.late && !C.waiting(), 'a host that never answers does not hold the player up');
  change(p); C.flush(); await pass(5000);
  ok(s.sets === 0, 'and nothing is written to an account that never answered');
  p = player([], 'n10'); s = store({ save: kept(game('g1', 200)) });
  C.begin(s.platform, p.hooks); await settle(); s.lose('unavailable');
  ok(C.state === 'looking' && s.live.length === 0, 'a listener that breaks is not the end');
  await pass(5100);
  ok(s.subs === 2, 'a new listener is opened');
  s.answer(false);
  ok(C.state === 'ready' && p.ids4() === 'save', 'and its answer is used');
  p = player([], 'n11'); s = store({ save: kept(game('g1', 200)) });
  C.begin(s.platform, p.hooks); await settle(); s.lose('revoked');
  ok(C.state === 'local' && p.nests.length === 0, 'a store that is withdrawn: this browser only');
  p = player([], 'n12'); s = store();
  C.begin(s.platform, p.hooks); await settle();
  s.lose('unavailable'); await pass(5100); s.lose('unavailable'); await pass(10100); s.lose('unavailable'); await pass(60000);
  ok(C.state === 'local' && s.subs === 3, 'three broken listeners: this browser only, after ' + s.subs + ' tries');

  // a direct read can answer before the listener does, and a failing one changes nothing
  p = player([], 'n13'); s = store({ save: kept(game('g1', 200)) }); s.direct = 'full';
  C.begin(s.platform, p.hooks); await settle();
  ok(C.state === 'ready' && p.ids4() === 'save' && s.gets === 1 && s.live.length === 0, 'a direct read that answers in full is enough');
  p = player([], 'n14'); s = store({ save: kept(game('g1', 200)) }); s.direct = 'fails';
  C.begin(s.platform, p.hooks); await settle();
  ok(C.state === 'looking' && s.live.length === 1, 'a direct read that fails leaves the listener to answer');
  s.answer(false);
  ok(C.state === 'ready' && p.ids4() === 'save', 'and it does');

  // the words
  const says = [];
  p = player([nest('save', game('g1', 200))], 'save'); s = store(); s.never = true;
  C.begin(s.platform, p.hooks); says.push(C.words(false, true, false), C.words(true, false, false));
  await pass(11000); says.push(C.words(true, true, false));
  s = store(); await begin(p, s);
  says.push(C.words(true, true, false), C.words(false, true, false), C.words(false, true, true));
  C.begin(undefined, p.hooks);
  says.push(C.words(true, true, false), C.words(false, true, false), C.words(false, true, true), C.words(false, false, false));
  ok(says.every(w => w.title.length > 10 && w.journal.length > 40 && (w.title + w.journal).indexOf(DASH) < 0), 'every state has words about saving');
  ok(new Set(says.map(w => w.title)).size >= 8, 'and the title screen tells the states apart');
  ok(C.NESTS === 4 && /until there are four/.test(C.words(true, true, false).journal), 'the journal names the number of nests on offer');
  const print = C.print(game('g1', 5, true, { time: 9 }));
  ok(print === C.print(game('g1', 77, true, { time: 400 })) && print !== C.print(game('g1', 5, true, { bonus: 1 })) && print !== C.print(game('g1', 5, true, { pos: { x: 1, z: 1 } })),
    'the fingerprint of a game ignores the clock and nothing else');
  console.log('saved games: the rule, a first visit, a return, two children, two devices, a slow account, starting over, removing, failing writes and broken listeners all behave');
  C.clock = realClock; Math.random = realRandom;
}

savedGameChecks().catch(e => { fails++; console.log('FAIL: the saved game checks stopped: ' + (e && e.stack || e)); }).then(() => {
  console.log(fails ? fails + ' FAILED' : 'all logic checks passed');
  process.exit(fails ? 1 : 0);
});
