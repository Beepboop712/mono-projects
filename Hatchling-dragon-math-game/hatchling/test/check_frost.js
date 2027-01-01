// Checks Frostfell, the isle of decimals, without a browser: the rules of ice (the 'dec' mode of PuzzleModel in
// js/frac.js, and H.decText) and every den, beat and level of the route (js/frost.js).
// Every variant is solved by a solver that makes only moves the model allows and never places a piece that does not fit.
// Wrong cuts and wrong joins are made on purpose and undone without starting again, and every den is finished once
// more after cuts, joins and breaks made at random. The holes are measured against their bridges and the ice against
// the work stone. Every length is shown to end as a decimal. Every den is shown to force what it is there to teach.
// Every level is held to what it may speak of, in its numbers, its words and its worked examples, and every word a
// child will read is read.
// It prints what failed, if anything did, then one summary line, and exits with code 1 if anything failed.
//   node hatchling/test/check_frost.js            (add --show to see how every variant is solved)
const path = require('path'), fs = require('fs');
const args = process.argv.slice(2), show = args.indexOf('--show') >= 0;
const dir = path.resolve(args.filter(a => a !== '--show')[0] || path.join(__dirname, '..'));
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL: ' + msg); } };
const finish = line => { console.log(line + (fails ? ': ' + fails + ' FAILED' : ': all frost checks passed')); process.exit(fails ? 1 : 0); };

// ---------- the scripts check_logic.js loads, and frost.js ----------
/* The list is read out of check_logic.js, so that the two checks load the same game. If that file is not there to be
   read, or loads its scripts some other way, the list is what it was when this check was written. */
function shared() {
  const was = ['util.js', 'frac.js', 'ring.js', 'ratio.js', 'balance.js', 'dens.js', 'wood.js', 'sand.js', 'jungle.js', 'frost.js', 'isles.js', 'terrain.js', 'music.js', 'shop.js', 'folk.js', 'cloud.js', 'ending.js', 'replay.js'];
  try {
    const m = /\[([^\]]*)\]\s*\.forEach\(\s*f\s*=>\s*require\(/.exec(fs.readFileSync(path.join(__dirname, 'check_logic.js'), 'utf8'));
    const list = m ? (m[1].match(/'[^']+\.js'/g) || []).map(s => s.slice(1, -1)) : [];
    if (list.indexOf('frac.js') >= 0 && list.indexOf('dens.js') >= 0) return list;
  } catch (e) { /* no check_logic.js beside this file */ }
  return was.filter(f => fs.existsSync(path.join(dir, 'js', f)));
}
const list = shared();
if (list.indexOf('frost.js') < 0) list.splice(list.indexOf('isles.js') >= 0 ? list.indexOf('isles.js') : list.length, 0, 'frost.js');      // after the older isles, before what is said about each
list.forEach(f => { try { require(path.join(dir, 'js', f)); } catch (e) { ok(false, 'js/' + f + ' did not load: ' + e.message); } });
const H = globalThis.H || {}, F = H.F, W = H.W;
if (!H.PuzzleModel || !H.decText || !H.DENS || !H.densOn || !H.LEVELS || !W || !W.BRIDGE_L || !H.densOn(5).length) { ok(false, 'the ice, its dens or the isles are not there to be checked'); finish('Frostfell'); }

const DASH = String.fromCharCode(8212), ISLE = 5;
const dec = p => H.decText(p[0], p[1]);
const same = (a, b) => a[0] * b[1] === b[0] * a[1];                        // are two lengths equal?
const plus = (a, b) => F.reduce(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const total = lens => lens.reduce(plus, [0, 1]);
const places = p => { const t = dec(p), i = t.indexOf('.'); return i < 0 ? 0 : t.length - i - 1; };      // digits after the point
const smooth = n => { while (n % 2 === 0) n /= 2; while (n % 5 === 0) n /= 5; return n === 1; };         // made of twos and fives only
const powerOf = (n, b) => { while (n % b === 0) n /= b; return n === 1; };
const unitOf = p => (p[1] % p[0] === 0 ? p[1] / p[0] : 0);                 // the one part a piece is as long as
const named = g => !!(g[2] && g[2].frac);                                  // a hole named as a fraction
const sayJ = x => JSON.stringify(x);

// ---------- the model's own rules: decimals as text ----------
(function () {
  const T = [[3, 10, '0.3'], [12, 10, '1.2'], [25, 100, '0.25'], [5, 4, '1.25'], [1, 8, '0.125'], [3, 8, '0.375'], [4, 2, '2'], [10, 10, '1'], [30, 100, '0.3'], [75, 100, '0.75'], [3, 4, '0.75'], [1, 2, '0.5'],
    [1, 5, '0.2'], [1, 20, '0.05'], [1, 40, '0.025'], [1, 16, '0.0625'], [1, 125, '0.008'], [7, 100, '0.07'], [105, 100, '1.05'], [0, 7, '0'], [100, 10, '10'], [3, 60, '0.05'], [123456789, 1000, '123456.789'],
    [1, 3, null], [2, 3, null], [1, 6, null], [1, 7, null], [5, 12, null], [1, 0, null], [-1, 2, null], [1, -2, null], [1.5, 2, null], [1, 2.5, null], [NaN, 2, null], [Infinity, 2, null], [1, Infinity, null]];
  T.forEach(t => ok(H.decText(t[0], t[1]) === t[2], 'decText(' + t[0] + ', ' + t[1] + ') is ' + H.decText(t[0], t[1]) + ', not ' + t[2]));
  ok(H.decText(3, 6) === '0.5' && H.decText(3, 12) === '0.25' && H.decText(9, 12) === '0.75' && H.decText(6, 15) === '0.4', 'a length that ends as a decimal once it is in lowest terms must be written');
  // every decimal of up to three places comes back as it went in, and nothing that is written is rounded
  let wrong = 0;
  for (let n = 0; n <= 2500; n++) {
    const t = H.decText(n, 1000), back = t === null ? NaN : Math.round(parseFloat(t) * 1000);
    if (back !== n || /0$/.test(t.replace(/^0$/, '')) || /\.$/.test(t) || !/^\d+(\.\d+)?$/.test(t)) wrong++;
  }
  ok(wrong === 0, wrong + ' of the decimals from 0 to 2.5 are written wrongly, or with a zero at the end');
  for (let d = 1; d <= 144; d++) ok((H.decText(1, d) !== null) === smooth(d), 'decText(1, ' + d + ') must be ' + (smooth(d) ? 'a decimal' : 'null'));
})();

// ---------- the model's own rules: ice ----------
(function () {
  const ice = (pieces, gaps, cuts) => new H.PuzzleModel(pieces, gaps, cuts, 'dec');
  const shape = m => m.pieces.map(p => p.n + '/' + p.d).join(' ');
  ok(ice([], [], []).mode === 'dec' && new H.PuzzleModel([], [], [], 'whole').mode === 'whole' && new H.PuzzleModel([], [], []).mode === 'frac' && new H.PuzzleModel([], [], [], 'ice').mode === 'frac', 'the three modes are not told apart');

  // any pieces join, and the joined piece is the exact sum in the smallest size all its pieces can be counted in
  [[[1, 2], [1, 4], 3, 4], [[3, 10], [45, 100], 75, 100], [[1, 2], [1, 5], 7, 10], [[1, 4], [1, 10], 7, 20], [[1, 8], [1, 10], 9, 40], [[1, 1], [1, 10], 11, 10], [[1, 2], [1, 2], 2, 2], [[3, 10], [2, 10], 5, 10],
    [[1, 100], [1, 10], 11, 100], [[5, 8], [3, 8], 8, 8]].forEach(t => {
    const m = ice([t[0], t[1]], [], []), chk = m.canFuse(m.pieces.map(p => p.id)), j = m.fuse(m.pieces.map(p => p.id));
    ok(chk.ok && chk.n === t[2] && chk.d === t[3] && chk.mixed === (t[0][1] !== t[1][1]) && j && j.n === t[2] && j.d === t[3] && m.pieces.length === 1,
      dec(t[0]) + ' and ' + dec(t[1]) + ' must join into ' + t[2] + '/' + t[3] + ', not ' + (j ? j.n + '/' + j.d : 'nothing'));
    ok(j && dec([j.n, j.d]) === dec(plus(t[0], t[1])), dec(t[0]) + ' and ' + dec(t[1]) + ' do not read as their sum once joined');
  });
  const wood = new H.PuzzleModel([[1, 2], [1, 4]], [], []);
  ok(wood.canFuse(wood.pieces.map(p => p.id)).why === 'size', 'a half and a quarter of a log must still refuse to fuse: only ice joins freely');
  const gems = new H.PuzzleModel([[1, 6], [1, 5]], [], [], 'whole');
  ok(gems.canFuse(gems.pieces.map(p => p.id)).why === 'size', 'crystal rows of different lengths must still refuse to forge');

  // a joined piece remembers what it was joined from, and breaking it apart gives back exactly those pieces, in one move
  const m = ice([[1, 1], [3, 10], [1, 4], [1, 100]], [], [2, 10]);
  const ids = m.pieces.map(p => p.id), before = shape(m), moves = m.moves;
  const j = m.fuse([ids[2], ids[0], ids[1]]);                 // named out of order: they are remembered as they lay
  ok(j.n === 31 && j.d === 20 && sayJ(j.parts) === sayJ([{ n: 1, d: 1 }, { n: 3, d: 10 }, { n: 1, d: 4 }]) && sayJ(m.segs(j)) === '[[1,1],[3,10],[1,4]]' && m.indexOf(j.id) === 0 && shape(m) === '31/20 1/100',
    'a joined piece does not remember the pieces it was joined from, in the order they lay');
  ok(!m.canSplit(j.id, 2) && m.splitWhy(j.id, 2) === 'joined' && m.canBreak(j.id), 'a joined piece that is not as long as one part must be broken apart, not cut');
  const jj = m.fuse([j.id, m.pieces[1].id]);
  ok(jj.n === 156 && jj.d === 100 && dec([jj.n, jj.d]) === '1.56' && jj.parts.length === 2 && sayJ(m.segs(jj)) === '[[1,1],[3,10],[1,4],[1,100]]', 'a piece joined from a joined piece does not keep it whole inside');
  const back = m.breakApart(jj.id);
  ok(back.length === 2 && back[0].n === 31 && back[0].d === 20 && back[0].parts.length === 3 && back[1].n === 1 && back[1].d === 100 && !back[1].parts && shape(m) === '31/20 1/100' && m.moves === moves + 3,
    'breaking apart does not give back exactly the two pieces that were joined last, in one move');
  const back2 = m.breakApart(back[0].id);
  ok(back2.length === 3 && shape(m) === before && m.pieces.every(p => !p.parts) && new Set(m.pieces.map(p => p.id)).size === 4, 'breaking apart twice does not bring back the four pieces there were at the start');
  ok(m.breakApart(m.pieces[1].id).length === 3 && shape(m) === '1/1 1/10 1/10 1/10 1/4 1/100', 'three tenths that were never joined by the child must break into three tenths');
  ok(!m.canBreak(m.pieces[0].id) && m.breakApart(m.pieces[0].id) === null && m.mistakes === 0, 'a single part cannot be broken apart');

  // cutting works as it does for logs, and a wrong cut is undone by joining the parts again
  const c = ice([[1, 1]], [[3, 4]], [2, 4, 10]);
  const floe = c.pieces[0].id;
  ok(c.splitWhy(floe, 3) === 'cut' && c.splitWhy(floe, 10) === '' && c.splitWhy(99, 2) === 'missing', 'a cut the den does not offer is refused');
  const ten = c.split(floe, 10);
  ok(ten.length === 10 && ten.every(p => p.n === 1 && p.d === 10), 'a floe cuts into ten tenths');
  const hundredths = c.split(ten[9].id, 10);
  ok(hundredths.length === 10 && hundredths[0].d === 100 && c.splitWhy(hundredths[0].id, 2) === 'tiny', 'a tenth cuts into ten hundredths, and a hundredth is too small to cut');
  const tenth = c.fuse(hundredths.map(p => p.id));
  ok(tenth.n === 10 && tenth.d === 100 && dec([tenth.n, tenth.d]) === '0.1' && c.unitOf(tenth) === 10 && c.canSplit(tenth.id, 2), 'ten hundredths are 0.1 again, and can be cut like a tenth');
  const whole = c.fuse(c.pieces.map(p => p.id));
  ok(whole.n === 100 && whole.d === 100 && dec([whole.n, whole.d]) === '1' && c.unitOf(whole) === 1 && c.pieces.length === 1 && [2, 4, 10].every(k => c.canSplit(whole.id, k)),
    'every piece frozen together is 1 again, and can be cut like a whole floe');
  const quarters = c.split(whole.id, 4);
  ok(quarters.length === 4 && quarters.every(p => p.n === 1 && p.d === 4 && !p.parts && dec([p.n, p.d]) === '0.25'), 'the mended floe cuts into four pieces of 0.25');
  const half = c.fuse([quarters[0].id, quarters[1].id]);
  ok(c.unitOf(half) === 2 && c.split(half.id, 2).every(p => p.d === 4), 'two quarters are 0.5, and cut like a half');

  // a piece fits a hole only when the lengths are exactly equal, however the piece was made. Only a wrong placing is a miss.
  const three = c.fuse(c.pieces.slice(0, 3).map(p => p.id));
  ok(c.mistakes === 0, 'cutting, joining and breaking apart are free');
  const short = c.place(c.pieces[1].id);
  ok(short && !short.ok && short.kind === 'short' && c.mistakes === 1 && c.pieces.length === 2 && !('segs' in short), 'a piece of 0.25 is too short for a hole of 0.75, and that is a miss that loses nothing');
  const all = c.fuse(c.pieces.map(p => p.id)), long = c.place(all.id, 0);
  ok(!long.ok && long.kind === 'long' && c.mistakes === 2, 'a whole floe is too long for a hole of 0.75');
  c.breakApart(all.id);                                       // the three quarters come back as the one piece they were
  ok(c.pieces.length === 2 && c.pieces[0].n === three.n && c.pieces[0].d === three.d && c.pieces[0].parts.length === 3, 'breaking a wrong join apart does not give back the joined piece that went into it');
  const fit = c.place(c.pieces[0].id, 0);
  ok(fit && fit.ok && fit.done && fit.gap === 0 && fit.n === 3 && fit.d === 4 && sayJ(fit.segs) === '[[1,4],[1,4],[1,4]]' && sayJ(c.filled) === '[[3,4]]' && c.pieces.length === 1 && c.mistakes === 2,
    'three quarters frozen together fill the hole of 0.75, and say what they were made of');
  // exactly: a hundredth too short or too long does not fit, nor does one part in a thousand, and equal lengths fit however they are written
  [[[74, 100], 'short'], [[76, 100], 'long'], [[749, 1000], 'short'], [[751, 1000], 'long'], [[7, 10], 'short'], [[4, 5], 'long'], [[3, 4], 'fit'], [[75, 100], 'fit'], [[6, 8], 'fit'], [[15, 20], 'fit']].forEach(t => {
    const x = ice([t[0]], [[75, 100]], []), verdict = x.judge(x.pieces[0], x.gaps[0]), res = x.place(x.pieces[0].id);
    ok(verdict === t[1] && res.ok === (t[1] === 'fit') && (res.ok || res.kind === t[1]) && x.mistakes === (res.ok ? 0 : 1) && x.pieces.length === (res.ok ? 0 : 1),
      'a piece of ' + t[0][0] + '/' + t[0][1] + ' in a hole of 0.75 must be judged ' + t[1]);
  });
  const e = ice([[3, 10], [45, 100]], [[3, 4]], []);
  const r = e.place(e.fuse(e.pieces.map(p => p.id)).id);
  ok(r.ok && r.n === 75 && r.d === 100 && sayJ(r.segs) === '[[3,10],[45,100]]', '0.3 and 0.45 frozen together fill a hole of 3/4');
  const f = new H.PuzzleModel([[3, 4]], [[3, 4]], []), fr = f.place(f.pieces[0].id);
  ok(fr.ok && !('segs' in fr) && sayJ(f.segs({ n: 3, d: 4 })) === '[[3,4]]', 'a plank is one run of equal parts, and placing it reports what it always did');

  // ice named twice is one piece, and ice that is not there joins nothing
  const d = ice([[1, 10], [1, 100]], [], []), a = d.pieces[0].id, b = d.pieces[1].id;
  ok(d.canFuse([a, a]).why === 'few' && d.fuse([a, a]) === null && d.canFuse([a]).why === 'few' && d.canFuse([a, 77]).why === 'missing' && d.pieces.length === 2, 'a piece cannot be joined to itself, or to nothing');
  const once = d.fuse([a, b, a]);
  ok(once && once.n === 11 && once.d === 100 && once.parts.length === 2, 'a piece named twice is joined once');
  d.reset();
  ok(shape(d) === '1/10 1/100' && d.pieces.every(p => !p.parts), 'starting again brings back the ice as it lay');

  // whatever is done, no ice is made or lost, every piece reads as a decimal, and a joined piece is the sum of its runs
  let seed = 20261231, steps = 0;
  const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let run = 0; run < 150; run++) {
    const start = [[[1, 1]], [[1, 1], [1, 1]], [[1, 2], [1, 10], [1, 10]], [[5, 8], [3, 8], [19, 40]], [[25, 100], [1, 10]], [[3, 10], [9, 20], [7, 10], [1, 2]]][rnd(6)];
    const holes = [[[3, 10]], [[12, 10], [1, 4]], [[30, 100]], [[1, 1]], [[75, 100]]][rnd(5)];
    const x = ice(start, holes, [[10], [2, 10], [2, 5], [2, 4, 8], [4, 10]][rnd(5)]), all0 = total(start);
    for (let s = 0; s < 40; s++) {
      const p = x.pieces.length ? x.pieces[rnd(x.pieces.length)] : null, what = rnd(8);
      if (!p) break;
      if (what < 2) x.split(p.id, x.cuts[rnd(x.cuts.length)]);
      else if (what < 5) {
        const pick = x.pieces.filter(() => rnd(3) === 0), was = pick.map(q => [q.n, q.d]), j = x.fuse(pick.map(q => q.id));
        ok(!!j === (pick.length >= 2), 'ice refused to join, or joined fewer than two pieces');
        if (j) {
          ok(same([j.n, j.d], total(was)) && same(total(x.segs(j)), [j.n, j.d]) && j.d === was.reduce((l, q) => F.lcm(l, q[1]), 1) && sayJ(j.parts.map(q => [q.n, q.d])) === sayJ(was), 'a joined piece is not the sum of its pieces');
          if (rnd(2)) { const bk = x.breakApart(j.id); ok(sayJ(bk.map(q => [q.n, q.d])) === sayJ(was), 'breaking apart did not give back the pieces that were joined'); }
        }
      } else if (what < 6) x.breakApart(p.id);
      else x.place(p.id, rnd(2) ? undefined : rnd(holes.length));
      steps++;
      const lying = total(x.pieces.map(q => [q.n, q.d])), seated = total(x.filled.filter(Boolean));
      if (!same(plus(lying, seated), all0) || !x.pieces.every(q => dec([q.n, q.d]) !== null && q.n >= 1 && same(total(x.segs(q)), [q.n, q.d]))) { ok(false, 'ice was made or lost, or a piece stopped reading as a decimal, in run ' + run); break; }
    }
  }
  ok(steps > 3000, 'the random play of ice stopped early');
})();

// ---------- a solver that only makes legal moves ----------
/* Share whole pieces out between the holes, each hole getting exactly its length, using as few pieces as can be.
   Returns, for each hole, the pieces it gets (as [n, d]), or null when it cannot be done. With count, it returns
   instead how many different ways there are, telling like pieces apart by length and make-up only. */
function share(pieces, holes, count) {
  const types = [];
  pieces.forEach(p => { let t = types.find(x => x.n === p[0] && x.d === p[1]); if (!t) types.push(t = { n: p[0], d: p[1], left: 0 }); t.left++; });
  types.sort((a, b) => b.n * a.d - a.n * b.d);                          // longest first
  const M = types.reduce((m, t) => F.lcm(m, t.d), holes.reduce((m, h) => F.lcm(m, h[1]), 1));
  const size = types.map(t => t.n * (M / t.d)), need = holes.map(h => h[0] * (M / h[1])), take = holes.map(() => types.map(() => 0));
  let best = null, ways = 0;
  (function fill(h, used) {
    if (!count && best && used >= best.used) return;
    if (h === holes.length) { ways++; best = { used: used, take: take.map(r => r.slice()) }; return; }
    (function pick(t, rest, n) {
      if (rest === 0) { fill(h + 1, used + n); return; }
      if (t === types.length) return;
      for (let c = Math.min(types[t].left, Math.floor(rest / size[t])); c >= 0; c--) {
        take[h][t] = c; types[t].left -= c;
        pick(t + 1, rest - c * size[t], n + c);
        types[t].left += c;
      }
      take[h][t] = 0;
    })(0, need[h], 0);
  })(0, 0);
  if (count) return ways;
  return best && best.take.map(row => { const out = []; row.forEach((c, t) => { for (let i = 0; i < c; i++) out.push([types[t].n, types[t].d]); }); return out; });
}

/* The plan a child would be glad of: the fewest cuts and breaks, then the biggest smallest part, then the fewest pieces to freeze.
   Cuts and breaks come first, and only then are pieces joined and placed. Joining first is not needed: any piece
   that joining and cutting again can make is the sum of parts that cutting alone can make, unless those parts
   would be too small to cut. A den that could only be solved that way would be reported here as having no way.
   No cut is planned that would make parts under SMALL metres long: the den's view refuses slivers too thin to pick
   up (puzzle.js, under 10 cm), so a den must be solvable without them. */
const SMALL = 0.12;           // the shortest part a den may need, in metres
function plan(v, limit, unit) {
  const holes = v.gaps.map(g => [g[0], g[1]]);
  const keyOf = ps => ps.map(p => p[0] + '/' + p[1]).sort().join(' ');
  let level = [{ pieces: v.pieces.map(p => [p[0], p[1]]), moves: [] }];
  for (let depth = 0; depth <= limit && level.length; depth++) {
    let best = null;
    level.forEach(s => {
      const give = share(s.pieces, holes);
      if (!give) return;
      const finest = Math.max.apply(null, s.pieces.map(p => p[1])), joined = give.reduce((t, g) => t + g.length, 0);
      if (!best || finest < best.finest || (finest === best.finest && joined < best.joined)) best = { moves: s.moves, give: give, finest: finest, joined: joined, stone: s.pieces };
    });
    if (best) return best;
    const next = new Map();
    const add = (pieces, move, s) => { const k = keyOf(pieces); if (!next.has(k)) next.set(k, { pieces: pieces, moves: s.moves.concat([move]) }); };
    level.forEach(s => {
      const tried = new Set();
      s.pieces.forEach((p, i) => {
        if (tried.has(p[0] + '/' + p[1])) return;
        tried.add(p[0] + '/' + p[1]);
        const rest = s.pieces.slice(0, i).concat(s.pieces.slice(i + 1)), u = unitOf(p);
        if (p[0] > 1) add(rest.concat(Array.from({ length: p[0] }, () => [1, p[1]])), { what: 'break', piece: p }, s);
        if (u) v.cuts.forEach(k => { if (u * k <= 144 && unit / (u * k) >= SMALL - 1e-9) add(rest.concat(Array.from({ length: k }, () => [1, u * k])), { what: 'cut', piece: p, k: k }, s); });
      });
    });
    level = Array.from(next.values());
  }
  return null;
}

const STONE = 8.1;            // usable width of the work stone
function stoneRows(lens) { let x = 0, rowsUsed = 1; lens.forEach(len => { if (x > 0 && x + len > STONE + 1e-6) { rowsUsed++; x = 0; } x += len + 0.2; }); return rowsUsed; }

/* Carry a plan out on the model itself. detour: first make wrong cuts and wrong joins, and undo them.
   played: a model that has been played about with already, in place of a fresh one.
   Returns what went wrong, or null, and fills in what was seen on the way. */
function carryOut(v, p, unit, seen, detour, played) {
  const m = played || new H.PuzzleModel(v.pieces, v.gaps, v.cuts, 'dec');
  const shape = () => m.pieces.map(q => q.n + '/' + q.d).join(' ');
  const look = () => {
    m.pieces.forEach(q => { if (dec([q.n, q.d]) === null) seen.endless = q.n + '/' + q.d; });
    seen.longest = Math.max(seen.longest, Math.max.apply(null, m.pieces.map(q => q.n / q.d * unit).concat(0)));
    seen.rows = Math.max(seen.rows, stoneRows(m.pieces.map(q => q.n / q.d * unit)));
  };
  /* A piece of this make-up that has not been touched, or failing that one of the same length. */
  const find = (want, not) => m.pieces.find(q => not.indexOf(q.id) < 0 && q.n === want[0] && q.d === want[1] && !q.parts) || m.pieces.find(q => not.indexOf(q.id) < 0 && same([q.n, q.d], want));
  look();
  if (detour) {
    const was = shape(), moves = m.moves;
    if (m.pieces.length >= 2) {
      /* a wrong join: the first two pieces, and then everything there is */
      const j = m.fuse([m.pieces[0].id, m.pieces[1].id]), two = j && m.breakApart(j.id);
      if (!two || two.length !== 2 || shape() !== was || m.moves !== moves + 2) return 'a wrong join of two pieces is not undone by breaking apart once';
      const all = m.fuse(m.pieces.map(q => q.id)), each = all && m.breakApart(all.id);
      if (!each || shape() !== was || !same([all.n, all.d], total(v.pieces))) return 'every piece frozen into one does not break apart into what was there';
      seen.undone += 2;
    }
    /* a wrong cut: every cut the den offers, on every piece that can be cut, frozen back into one each time */
    for (const start of v.pieces) {
      const u = unitOf(start);
      if (!u) continue;
      for (const k of v.cuts) {
        if (u * k > 144) continue;
        const q = find(start, []), parts = q && m.split(q.id, k);
        if (!parts || parts.length !== k) return 'cannot cut ' + dec(start) + ' into ' + k;
        look();
        const again = m.fuse(parts.map(x => x.id));
        if (!again || !same([again.n, again.d], start) || m.unitOf(again) !== u || !v.cuts.every(c => m.canSplit(again.id, c) === (u * c <= 144))) return 'a wrong cut into ' + k + ' is not undone by freezing the parts together';
        seen.undone++;
      }
    }
    if (m.mistakes !== 0) return 'trying a cut or a join was counted as a miss';
  }
  /* A piece to break into mv.piece[0] parts of one size: the one that lay there, or one that was frozen back from those parts. */
  const breakable = want => m.pieces.find(q => q.n === want[0] && q.d === want[1] && !q.parts) ||
    m.pieces.find(q => same([q.n, q.d], want) && q.parts && q.parts.length === want[0] && q.parts.every(x => x.n === 1 && x.d === want[1]));
  for (const mv of p.moves) {
    const q = mv.what === 'break' ? breakable(mv.piece) : find(mv.piece, []);
    if (!q) return 'no piece of ' + dec(mv.piece) + ' to ' + mv.what;
    const parts = mv.what === 'break' ? m.breakApart(q.id) : m.split(q.id, mv.k);
    if (!parts || parts.length !== (mv.what === 'break' ? mv.piece[0] : mv.k)) return 'cannot ' + mv.what + ' ' + dec(mv.piece) + (mv.k ? ' into ' + mv.k : '');
    look();
  }
  for (let gi = 0; gi < p.give.length; gi++) {
    const ids = [];
    for (const want of p.give[gi]) { const q = find(want, ids); if (!q) return 'no piece of ' + dec(want) + ' for hole ' + (gi + 1); ids.push(q.id); }
    const piece = ids.length === 1 ? m.get(ids[0]) : m.fuse(ids);
    if (!piece) return 'the pieces for hole ' + (gi + 1) + ' would not freeze together';
    if (ids.length > 1 && (!piece.parts || piece.parts.length !== ids.length || !same(total(m.segs(piece)), [piece.n, piece.d]))) return 'the piece frozen for hole ' + (gi + 1) + ' does not remember what it was made of';
    if (dec([piece.n, piece.d]) !== dec(v.gaps[gi])) return 'the piece for hole ' + (gi + 1) + ' reads ' + dec([piece.n, piece.d]) + ', not ' + dec(v.gaps[gi]);
    look();
    const res = m.place(piece.id, gi);
    if (!res || !res.ok || res.gap !== gi) return 'the piece for hole ' + (gi + 1) + ' did not fit';
    if (!same(total(res.segs), v.gaps[gi])) return 'the piece seated in hole ' + (gi + 1) + ' does not say what it was made of';
  }
  if (!m.filled.every(Boolean)) return 'holes left';
  if (m.mistakes !== 0) return 'the solver placed a piece that did not fit';
  seen.moves = m.moves;
  return null;
}

/* Play about as a child might, with cuts, joins and breaks in no order at all, and then finish the den all the same.
   Nothing here may be a miss, and nothing may need the den to be started again.
   Where two holes take all the ice there is, one of them is sometimes filled on the way, with whatever pieces of
   the moment happen to add up to it, and then what is left must be the other hole exactly. Otherwise everything
   is taken apart, frozen back into the pieces that lay there at the start, and the plan is carried out from there. */
function playAbout(v, p, unit, seed) {
  const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const m = new H.PuzzleModel(v.pieces, v.gaps, v.cuts, 'dec'), holes = v.gaps.map(g => [g[0], g[1]]);
  const twoTakeAll = holes.length === 2 && same(total(v.pieces), total(holes));
  let placed = 0, guard = 0;
  for (let i = 0; i < 16; i++) {
    const q = m.pieces[rnd(m.pieces.length)], what = rnd(7);
    if (what < 2) { if (v.cuts.length && m.pieces.length < 45) m.split(q.id, v.cuts[rnd(v.cuts.length)]); }
    else if (what < 4) m.fuse(m.pieces.filter(() => rnd(3) === 0).map(x => x.id));
    else if (what < 6) m.breakApart(q.id);
    else if (twoTakeAll && !placed) {
      const gi = rnd(2), list = share(m.pieces.map(x => [x.n, x.d]), [holes[gi]]), ids = [];
      if (!list) continue;
      list[0].forEach(want => ids.push(m.pieces.find(x => ids.indexOf(x.id) < 0 && x.n === want[0] && x.d === want[1]).id));
      const piece = ids.length === 1 ? m.get(ids[0]) : m.fuse(ids), res = m.place(piece.id, gi);
      if (!res || !res.ok) return 'pieces that add up to a hole did not fit it';
      placed++;
    }
  }
  if (m.mistakes) return 'playing about was counted as a miss';
  if (placed) {
    const rest = m.pieces.length === 1 ? m.pieces[0] : m.fuse(m.pieces.map(x => x.id)), res = rest && m.place(rest.id);
    return res && res.ok && res.done && m.mistakes === 0 ? null : 'after one hole was filled, what was left did not fill the other';
  }
  for (let q; (q = m.pieces.find(x => m.canBreak(x.id))) && guard++ < 5000;) m.breakApart(q.id);
  const give = share(m.pieces.map(x => [x.n, x.d]), v.pieces.map(x => [x[0], x[1]]));
  if (!give) return 'the ice cannot be frozen back into the pieces that lay there at the start';
  for (let i = 0; i < give.length; i++) {
    const ids = [];
    give[i].forEach(want => { const x = m.pieces.find(y => ids.indexOf(y.id) < 0 && !y.parts && y.n === want[0] && y.d === want[1]); if (x) ids.push(x.id); });
    const piece = ids.length === give[i].length && (ids.length === 1 ? m.get(ids[0]) : m.fuse(ids));
    if (!piece || !same([piece.n, piece.d], v.pieces[i]) || m.unitOf(piece) !== unitOf(v.pieces[i])) return 'a piece of ' + dec(v.pieces[i]) + ' did not come back as it was';
  }
  return carryOut(v, p, unit, { longest: 0, rows: 1, moves: 0, undone: 0, endless: '' }, false, m);
}

/* Can the holes be filled when the only parts that may lie on the stone are those that pass allow (a part is 1/d of a floe)?
   Ice with other parts in it may not be used at all. This search is complete for the rules of ice: every piece is
   taken apart into its equal parts, any parts may be frozen together, a single part may be cut, and so may any frozen
   set that is exactly as long as one part. null when there are too many ways to be sure. */
function canBeDone(v, allow) {
  const holes = v.gaps.map(g => [g[0], g[1]]), start = {}, seen = new Set(), todo = [start];
  v.pieces.forEach(p => { if (allow(p[1])) start[p[1]] = (start[p[1]] || 0) + p[0]; });
  const keyOf = s => Object.keys(s).filter(d => s[d] > 0).map(Number).sort((a, b) => a - b).map(d => d + ':' + s[d]).join(',');
  while (todo.length) {
    const s = todo.pop(), key = keyOf(s);
    if (seen.has(key)) continue;
    seen.add(key);
    if (seen.size > 4000) return null;
    const sizes = Object.keys(s).map(Number).filter(d => s[d] > 0), parts = [];
    sizes.forEach(d => { for (let i = 0; i < s[d]; i++) parts.push([1, d]); });
    if (share(parts, holes)) return true;
    const cutInto = (taken, u) => v.cuts.forEach(k => {
      if (u * k > 144 || !allow(u * k)) return;
      const t = Object.assign({}, s);
      sizes.forEach((d, i) => { t[d] -= taken[i]; });
      t[u * k] = (t[u * k] || 0) + k;
      todo.push(t);
    });
    (function pick(i, sum, taken, n) {
      if (sum[0] > sum[1]) return;                                      // longer than a whole floe: not one part
      if (i === sizes.length) { if (n >= 1 && sum[0] === 1) cutInto(taken, sum[1]); return; }
      for (let c = 0; c <= s[sizes[i]]; c++) pick(i + 1, plus(sum, [c, sizes[i]]), taken.concat(c), n + c);
    })(0, [0, 1], [], 0);
  }
  return false;
}

/* The lowest level that may say the decimals written in a text: past one from level 2, two digits after the point from
   level 3 (0.30 is 0.3 said another way, and is two digits), three from level 5. */
function levelOfNumbers(text) {
  let level = 1;
  (String(text).match(/\d+\.\d+/g) || []).forEach(t => { const digits = t.split('.')[1].length; level = Math.max(level, parseFloat(t) > 1 ? FROM.past : 1, digits === 2 ? FROM.hund : 1, digits >= 3 ? FROM.eighths : 1); });
  return level;
}
/* The lowest level that may use the words of a text: each idea has a word that belongs to it. */
const WORDS = [[/hundredth/i, 'hund'], [/\bhal(f|ves)\b/i, 'half'], [/quarter|fifth/i, 'names'], [/eighth/i, 'eighths']];
function levelOfWords(text) { return WORDS.reduce((level, w) => (w[0].test(text) ? Math.max(level, FROM[w[1]]) : level), 1); }

// ---------- the route: what each level may speak of, and what each den is there to teach ----------
/* What a variant speaks of, read from its numbers and from the plan that solves it.
     past     a length longer than one whole floe
     half     0.5 as a half: a cut of two, a solid half on the stone, or a hole named in halves
     hund     a length with a digit in the hundredths place
     names    quarters and fifths as decimals: a cut of four or five, a solid quarter or fifth, or a hole named in them
     unlike   unlike places added together: two pieces that lie whole on the stone, with different numbers of digits
              after the point, frozen into one
     eighths  a length with a digit in the thousandths place, or a cut of eight
     missing  a missing part that takes more than one digit to write */
const FROM = { past: 2, half: 2, hund: 3, names: 4, unlike: 4, eighths: 5, missing: 5 };
function speaksOf(v, p) {
  const out = {}, lens = v.gaps.map(g => [g[0], g[1]]).concat(v.pieces, p ? p.stone : []), solid = d => v.pieces.some(q => q[0] === 1 && q[1] === d);
  const fracOf = b => v.gaps.some(g => named(g) && F.reduce(g[0], g[1])[1] === b);
  if (lens.some(q => q[0] > q[1])) out.past = true;
  if (v.cuts.indexOf(2) >= 0 || solid(2) || fracOf(2)) out.half = true;
  if (lens.some(q => places(q) === 2)) out.hund = true;
  if (v.cuts.indexOf(4) >= 0 || v.cuts.indexOf(5) >= 0 || solid(4) || solid(5) || fracOf(4) || fracOf(5)) out.names = true;
  if (lens.some(q => places(q) >= 3) || v.cuts.indexOf(8) >= 0 || fracOf(8)) out.eighths = true;
  if (p && p.give.some(list => { const whole = list.filter(q => v.pieces.some(s => s[0] === q[0] && s[1] === q[1]) && q[0] < q[1]); return new Set(whole.map(places)).size > 1; })) out.unlike = true;
  if (v.from) { const g = v.gaps[0], r = dec(F.reduce(g[0] * v.from[1] - v.from[0] * g[1], g[1] * v.from[1])); if (r.replace(/[0.]/g, '').length > 1) out.missing = true; }
  return out;
}

const dens = H.densOn(ISLE), tally = { variants: 0, moves: 0, most: 0, finest: Infinity, undone: 0, texts: 0, played: 0 };
const spoken = {};                                            // what is spoken of, at each level, by which dens
ok(dens.length === 6 && dens.map(d => d.id).join() === 'frost1,frost2,frost3,frost4,frost5,frostElder' && dens[5].kind === 'elder' && dens.slice(0, 5).every(d => d.kind === 'den'), 'Frostfell has five dens and the Elder\'s causeway');
ok(dens.every((d, i) => d.isle === ISLE && d.power === 'frost' && d.slot === i && d.unit > 0 && d.claws >= 1 && d.claws <= 3), 'every den of Frostfell has its place, its power and a floe of some length');
ok(H.ISLE_TEXT.length > ISLE && H.ISLE_TEXT[ISLE] && H.ISLE_TEXT[ISLE].name === 'Frostfell' && ['power', 'line', 'did'].every(k => typeof H.ISLE_TEXT[ISLE][k] === 'string' && H.ISLE_TEXT[ISLE][k].length > 3), 'the journal does not know Frostfell');
ok(!W.ISLES || !W.ISLES[ISLE] || W.ISLES[ISLE].name === H.ISLE_TEXT[ISLE].name, 'the isle and its text go by different names');
ok(H.DENS.filter(d => /^frost/.test(d.id)).length === 6 && new Set(H.DENS.map(d => d.id)).size === H.DENS.length, 'a den of Frostfell is listed twice, or shares its name with another');

const readable = (text, most, least) => typeof text === 'string' && text.length >= (least || 11) && text.length <= most && text.indexOf('undefined') < 0 && text.indexOf('NaN') < 0 && text.indexOf('null') < 0 && text.indexOf(DASH) < 0 && !/\s\s|^\s|\s$/.test(text);
dens.forEach(den => {
  const elder = den.kind === 'elder', L = elder ? 31.9 : W.BRIDGE_L, SEP = den.sep || 1.3;
  ok(den.beats.length === (elder ? 3 : 2), den.id + ' needs ' + (elder ? 'three' : 'two') + ' beats');
  ok(den.beats.every(b => b.variants.length === H.LEVELS), den.id + ' needs one variant for each of the ' + H.LEVELS + ' levels');
  ok([den.name, den.skill, den.grade].every(t => readable(t, 32, 5)) && readable(den.detail, 170) && /^Grades? \d/.test(den.grade), den.id + ': its name, skill, detail or grade cannot be read');
  /* the journal may be opened at any time, so what it says of a den names none of the den's own holes */
  den.beats.forEach(b => b.variants.forEach(v => v.gaps.forEach(g => {
    ok(!new RegExp('(^|[^0-9.])' + dec(g).replace('.', '\\.') + '($|[^0-9.]|\\.(\\s|$))').test(den.detail) && (!named(g) || den.detail.indexOf(H.mixedText(g[0], g[1])) < 0), den.id + ': the journal gives away the hole of ' + dec(g));
  })));
  for (let level = 0; level < H.LEVELS; level++) {
    let deck = 0;
    den.beats.forEach((beat, bi) => {
      const v = beat.variants[level], tag = den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1), unit = v.unit || den.unit;
      const holes = v.gaps.map(g => [g[0], g[1]]), ice = total(v.pieces), room = total(holes), metres = q => q[0] / q[1] * unit;
      tally.variants++;

      // the numbers are numbers, and every length ends as a decimal
      const whole = n => Number.isInteger(n) && n >= 1;
      if (!(v.gaps.length >= 1 && v.pieces.length >= 1 && v.gaps.every(g => whole(g[0]) && whole(g[1])) && v.pieces.every(q => q.length === 2 && whole(q[0]) && whole(q[1])) && v.cuts.every(k => whole(k) && k >= 2) && unit > 0)) {
        ok(false, tag + ': its holes, pieces or cuts are not whole numbers of parts');
        return;
      }
      ok(holes.concat(v.pieces).every(q => dec(q) !== null), tag + ': a hole or a piece does not end as a decimal');
      ok(v.cuts.every(smooth) && new Set(v.cuts).size === v.cuts.length, tag + ': a cut that is not made of twos and fives would make pieces that never end as decimals');
      const sizes = new Set(v.pieces.map(q => q[1]));           // every size of part that cutting can ever make
      v.pieces.forEach(q => { const u = unitOf(q); if (u) (function grow(d) { v.cuts.forEach(k => { if (d * k <= 144 && !sizes.has(d * k)) { sizes.add(d * k); grow(d * k); } }); })(u); });
      ok(Array.from(sizes).every(d => H.decText(1, d) !== null), tag + ': some cut makes a part that never ends as a decimal');
      ok(v.pieces.every(q => F.gcd(q[0], q[1]) === 1 || smooth(q[1])), tag + ': a piece is written in parts that are not decimal parts');

      // it is solved, by legal moves and with no miss, and again after wrong cuts and wrong joins
      const p = plan(v, 5, unit);
      ok(p, tag + ': no way to fill the holes was found');
      if (!p) return;
      const seen = { longest: 0, rows: 1, moves: 0, undone: 0, endless: '' }, err = carryOut(v, p, unit, seen, false);
      ok(!err, tag + ': ' + err);
      const again = { longest: 0, rows: 1, moves: 0, undone: 0, endless: '' }, err2 = carryOut(v, p, unit, again, true);
      ok(!err2, tag + ', after trying things out: ' + err2);
      for (let seed = 1; seed <= 6; seed++) { const err3 = playAbout(v, p, unit, seed * 7919 + tally.variants); ok(!err3, tag + ', after playing about (' + seed + '): ' + err3); tally.played++; }
      ok(!seen.endless && !again.endless, tag + ': a piece of ' + (seen.endless || again.endless) + ' never ends as a decimal');
      ok(holes.concat(v.pieces, p.stone).every(q => places(q) <= 3), tag + ': a length with more than three digits after the point');
      tally.moves += seen.moves; tally.most = Math.max(tally.most, seen.moves); tally.undone += again.undone;

      // the holes and their bridge
      const lens = holes.map(metres);
      deck += lens.reduce((s, x) => s + x, 0) + SEP * (lens.length - 1);
      ok(Math.max.apply(null, lens) <= STONE, tag + ': a hole is longer than the work stone');
      // the ice and the work stone: what lies there, what the solver ever holds, and all of it frozen into one
      ok(Math.max.apply(null, v.pieces.map(metres)) <= STONE, tag + ': a piece is too long for the work stone');
      ok(stoneRows(v.pieces.map(metres)) <= 3 && seen.rows <= 3, tag + ': too much on the work stone');
      ok(seen.longest <= STONE + 1e-9, tag + ': the solver holds a piece ' + seen.longest.toFixed(2) + ' m long, too long for the work stone');
      ok(metres(ice) <= STONE + 1e-9, tag + ': all the ice frozen into one would be ' + metres(ice).toFixed(2) + ' m long, too long for the work stone');
      ok(ice[0] * room[1] >= room[0] * ice[1], tag + ': less ice than the holes need');
      // nothing too small to see: the parts of what lies there, the smallest part the plan makes, and the marks of dragon sight
      const finest = unit / p.finest, marks = v.tick || 0;
      tally.finest = Math.min(tally.finest, finest);
      ok(finest >= SMALL - 1e-9, tag + ': its smallest part is ' + (finest * 100).toFixed(1) + ' cm long');
      ok(holes.every(g => unit / (marks || g[1]) >= SMALL - 1e-9 && (g[0] * (marks || g[1])) % g[1] === 0), tag + ': dragon sight cannot count a hole in whole parts big enough to see');
      ok(holes.every(g => unit / g[1] >= SMALL - 1e-9), tag + ': a hole is written in parts too small to see, and a filling put back from the record is drawn in those parts');
      ok(!marks || holes.some(g => g[1] !== marks), tag + ': tick says what the hole says already');

      // the words
      ['ask', 'hint1'].forEach(key => {
        const text = typeof beat[key] === 'function' ? beat[key](v) : beat[key];
        ok(readable(text, key === 'ask' ? 150 : 135), tag + ': bad ' + key + ' text: ' + text);
        tally.texts++;
      });
      const ask = typeof beat.ask === 'function' ? beat.ask(v) : beat.ask, hint = typeof beat.hint1 === 'function' ? beat.hint1(v) : beat.hint1;
      ok(typeof hint === 'string' && hint.indexOf('{name}') >= 0 && typeof ask === 'string' && ask.indexOf('{name}') < 0, tag + ': the hint is the hatchling\'s, and the ask is not');
      const rune = typeof beat.rune === 'function' ? beat.rune(v) : null;
      ok(typeof rune === 'string' && rune.length >= 5 && rune.length <= 48 && rune.indexOf('?') >= 0 && rune.indexOf('undefined') < 0 && rune.indexOf('null') < 0 && rune.indexOf('NaN') < 0 && rune.indexOf(DASH) < 0, tag + ': bad rune: ' + rune);
      tally.texts++;
      ok(typeof beat.ticks === 'boolean' && beat.labels === true, tag + ': every hole of ice shows its number');
      ok(Math.max(levelOfNumbers(ask), levelOfNumbers(hint), levelOfNumbers(rune), levelOfWords(ask), levelOfWords(hint)) <= level + 1, tag + ': its words speak of more than level ' + (level + 1) + ' may: ' + [ask, hint, rune].join(' | '));
      /* nothing a child reads before the worked example gives the answer away */
      const said = [ask, hint, rune].join(' | '), tells = t => new RegExp('(^|[^0-9.])' + t.replace(/[.\/]/g, '\\$&') + '($|[^0-9.]|\\.($|[^0-9]))').test(said);
      if (v.from) {
        const g = v.gaps[0], r = F.reduce(g[0] * v.from[1] - v.from[0] * g[1], g[1] * v.from[1]);
        ok(v.pieces.some(q => q[0] === v.from[0] && q[1] === v.from[1]) && r[0] > 0, tag + ': the piece the sum starts from is not on the stone, or fills the hole alone');
        ok(!tells(dec(r)), tag + ': the words give away the missing part, ' + dec(r));
        ok(rune === dec(v.from) + ' + ? = ' + dec(g), tag + ': the rune does not ask for the missing part');
      }
      v.gaps.forEach(g => { if (named(g)) ok(!tells(dec(g)) && said.indexOf(H.mixedText(g[0], g[1])) >= 0, tag + ': the words give away the decimal name of ' + H.mixedText(g[0], g[1]) + ', or do not show the fraction'); });
      if (den.id === 'frost5' && !v.from && v.gaps.length === 1) p.give[0].forEach(q => ok(!tells(dec(q)), tag + ': the words give away a piece of the sum, ' + dec(q)));

      // what the level may speak of
      const says = speaksOf(v, p);
      if (show) {
        console.log(tag + ': ' + v.gaps.map(g => (named(g) ? H.mixedText(g[0], g[1]) + ' = ' : '') + dec(g)).join(', ') + ' from ' + v.pieces.map(dec).join(' ') + (v.cuts.length ? ', cuts ' + v.cuts.join(' ') : ', no cuts') + ', floe ' + unit + ' m | ' +
          (p.moves.map(mv => mv.what + ' ' + dec(mv.piece) + (mv.k ? ' into ' + mv.k : '')).join(', ') || 'nothing to cut') + ' | ' + p.give.map(g => g.map(dec).join(' + ')).join(' ; ') + ' | ' + seen.moves + ' moves | ' + (Object.keys(says).join(' ') || 'tenths'));
      }
      Object.keys(says).forEach(k => {
        ok(level + 1 >= FROM[k], tag + ': level ' + (level + 1) + ' may not speak of "' + k + '" yet');
        ((spoken[k] = spoken[k] || [])[level] = spoken[k][level] || []).push(den.id);
      });

      // what the den is there to teach is forced by its numbers
      const oneFloe = v.pieces.length === 1 && v.pieces[0][0] === 1 && v.pieces[0][1] === 1, nothingOver = same(ice, room);
      const noneFits = v.pieces.every(q => holes.every(g => !same(q, g)));
      if (den.id === 'frost1') {
        ok(oneFloe && holes.every(g => g[1] === 10 && g[0] < 10) && holes.length <= 2, tag + ': a den about tenths needs one floe, and a hole or two that are tenths of it');
        ok(canBeDone(v, d => d < 10) === false, tag + ': the hole can be filled with parts bigger than a tenth');
        ok(p.finest === 10 && p.moves.length >= 1, tag + ': the plainest way to fill the hole does not end in tenths');
      }
      if (den.id === 'frost2') {
        const long = v.pieces[0], counted = p.give[0].filter(q => !(q[0] === long[0] && q[1] === long[1]));
        ok(holes.length === 1 && noneFits && v.pieces.every(q => q[0] * long[1] <= long[0] * q[1]) && p.give[0].length === counted.length + 1 && counted.length >= 1,
          tag + ': counting on needs one hole, and a longest piece that goes into it with some more');
        if (level === 0) {
          ok(holes[0][0] < holes[0][1] && v.cuts.length === 0 && p.moves.length === 0 && v.pieces.slice(1).every(q => q[0] === 1 && q[1] === 10) && counted.length < v.pieces.length - 1,
            tag + ': at level 1 the count goes on from a long piece in loose tenths, stays below one whole, and leaves a tenth over');
        } else {
          ok(holes[0][0] > holes[0][1] && holes[0][0] % holes[0][1] !== 0 && holes[0][0] < 2 * holes[0][1] && long[0] === 1 && long[1] === 1 && p.moves.length >= 1,
            tag + ': from level 2 the hole lies between one floe and two, and is filled by a whole floe and some more that has to be cut');
        }
      }
      if (den.id === 'frost3' && level < 2) {
        /* before hundredths arrive: pieces frozen from tenths, too short alone and too long together, so that one must be broken apart */
        ok(holes.length === 1 && v.cuts.length === 0 && v.pieces.length === 2 && share(v.pieces, holes) === null && v.pieces.every(q => q[0] * holes[0][1] < holes[0][0] * q[1]),
          tag + ': the pieces must be too short alone and too long together');
        ok(p.moves.length === 1 && p.moves[0].what === 'break' && p.finest === 10 && p.give[0].length >= 2 && p.give[0].some(q => v.pieces.some(s => s[0] === q[0] && s[1] === q[1])),
          tag + ': the hole is not filled by one piece left whole and tenths broken from the other');
        ok(Array.isArray(v.dream), tag + ': the den\'s examples are about hundredths, so this variant needs an example of its own');
      }
      if (den.id === 'frost3' && level >= 2) {
        ok(canBeDone(v, d => 10 % d === 0) === false, tag + ': a den about hundredths can be solved with tenths alone');
        ok(p.finest === 100 && unit >= 12 && p.moves.length >= 1 && v.cuts.join() === '10', tag + ': the plainest way to fill the holes does not cut a tenth into hundredths that can be seen');
        ok(!v.from || (holes[0][0] * 10) % holes[0][1] === 0, tag + ': counting on in hundredths must land on a whole tenth, where 0.30 is 0.3');
      }
      if (den.id === 'frost4') {
        const g = v.gaps[0], low = F.reduce(g[0], g[1]), makes = b => (function can(n) { return n === 1 || v.cuts.some(k => n % k === 0 && can(n / k)); })(b);
        ok(holes.length === 1 && v.pieces.every(q => q[0] === 1 && q[1] === 1) !== (unit >= 12), tag + ': a den about two names needs one hole, and whole floes wherever a floe fits on the stone');
        if (named(g)) {
          ok(F.gcd(g[0], g[1]) === 1 && g[0] < g[1], tag + ': a hole named as a fraction is named in lowest terms');
          ok(low[1] === 10 || low[1] === 100 ? v.cuts.join() === '10' : !makes(low[1]), tag + ': the cutting stone can cut ' + H.fracText(1, low[1]) + ' itself, so the fraction need not be said as a decimal');
          ok(p.give[0].length >= 2 && p.moves.length >= 1, tag + ': the hole is filled by one piece as it is cut, so nothing has to be counted');
        } else {
          ok(v.cuts.length >= 1 && (v.cuts.every(k => powerOf(k, 2)) || v.cuts.every(k => powerOf(k, 5))) && Array.from(sizes).every(d => d % 10 !== 0), tag + ': tenths can be cut, so the decimal need not be seen as a fraction');
          ok(v.cuts.some(k => low[1] % k === 0) && p.moves.length >= 1 && !smooth10(low[1]), tag + ': the decimal on the hole has no fraction name that this stone can cut');
        }
      }
      if (den.id === 'frost5' || (elder && bi === 2)) {
        ok(v.cuts.length === 0 && p.moves.length === 0, tag + ': adding needs no cut');
        ok(noneFits && p.give.every(list => list.length >= 2), tag + ': a hole is filled by one piece alone, so nothing is added');
      }
      if (den.id === 'frost5') {
        ok(holes.length === bi + 1 && share(v.pieces, holes, true) === 1, tag + ': there must be exactly one way to share the pieces out, and there are ' + share(v.pieces, holes, true));
        ok(nothingOver === (bi === 1), tag + (bi ? ': what is left over must be exactly the second hole' : ': one piece at least must be left over'));
        ok(!v.from || (holes.length === 1 && p.give[0].length === 2 && p.give[0].some(q => q[0] === v.from[0] && q[1] === v.from[1])), tag + ': the piece the sum starts from is not part of it');
      }
      if (elder) {
        ok(holes.length >= 2 && nothingOver, tag + ': every part of the Elder\'s causeway has several holes and no ice left over');
        if (bi < 2) ok(p.moves.length >= 1 && v.cuts.length >= 1, tag + ': this part of the causeway needs a plan of cuts');
        if (bi === 1) ok(v.gaps.length === 2 && named(v.gaps[0]) && !named(v.gaps[1]) && F.gcd(v.gaps[0][0], v.gaps[0][1]) === 1, tag + ': the second part has one hole named as a fraction and one named as a decimal');
      }
      if (den.id !== 'frost4' && !(elder && bi === 1)) ok(v.gaps.every(g => !named(g)), tag + ': only the dens about two names may name a hole as a fraction');
    });
    const space = (L - deck) / (den.beats.length + 1);
    ok(space >= 1.2, den.id + ' level ' + (level + 1) + ': only ' + space.toFixed(2) + ' m of deck between holes');
  }
});
function smooth10(b) { return b === 10 || b === 100; }          // a bottom number that is a decimal place already

// both ways of naming are met in the den about two names
(function () {
  const den = H.denById('frost4'), all = [];
  if (!den) return;
  den.beats.forEach(b => b.variants.forEach(v => all.push(named(v.gaps[0]))));
  ok(den.beats[0].variants.every(v => named(v.gaps[0])) && all.filter(x => !x).length >= 3, 'frost4 must ask both ways round: a fraction to be said as a decimal, and a decimal to be cut as a fraction');
})();

// what each level adds is really there, where the top of frost.js says it is
(function () {
  const at = (k, level) => ((spoken[k] || [])[level - 1] || []), dens6 = ['frost1', 'frost2', 'frost3', 'frost4', 'frost5', 'frostElder'];
  const densAt = (k, level) => dens6.filter(id => at(k, level).indexOf(id) >= 0);
  ok(Object.keys(FROM).every(k => at(k, 1).length === 0), 'level 1 speaks of more than tenths below one whole');
  ok(densAt('past', 2).length >= 4 && densAt('half', 2).length >= 5, 'level 2 does not bring tenths past one whole and 0.5 as a half to enough dens');
  ok(sayJ(densAt('hund', 3)) === sayJ(dens6.slice(1)) && at('hund', 2).length === 0, 'level 3 does not bring hundredths to every den but the first');
  ok(densAt('unlike', 4).length >= 2 && densAt('names', 4).length >= 4 && at('unlike', 3).length === 0 && at('names', 3).length === 0, 'level 4 does not bring unlike places added together, and quarters and fifths as decimals');
  ok(densAt('eighths', 5).length >= 4 && densAt('missing', 5).length >= 2 && at('eighths', 4).length === 0 && at('missing', 4).length === 0, 'level 5 does not bring eighths and missing parts');
  dens6.slice(0, 5).forEach(id => {
    const den = H.denById(id), seenIn = new Set();
    den.beats.forEach(b => b.variants.forEach(v => seenIn.add(sayJ([v.gaps.map(g => [g[0], g[1]]), v.pieces, v.cuts]))));
    ok(seenIn.size >= 9, id + ': too many of its ten variants are the same problem');
  });
})();

// ---------- a hole of a finished part is never left open: what is put back when the record has lost a filling ----------
let mended = 0;
dens.forEach(den => {
  for (let level = 0; level < H.LEVELS; level++) {
    const gaps = [], tag = den.id + ' level ' + (level + 1);        // the holes as the bridge lays them out (world.js)
    den.beats.forEach((beat, bi) => beat.variants[level].gaps.forEach(g => gaps.push({ a: g[0], b: g[1], opt: g[2] || {}, beat: bi, def: g })));
    const all = H.wholeFills(gaps, den.beats.length, [], false);
    ok(all.length === gaps.length && all.every((f, i) => f[0] === i), tag + ': a finished bridge with nothing on record is not made whole');
    all.forEach(f => {
      const m = new H.PuzzleModel([], [gaps[f[0]].def], [], 'dec');
      ok(Number.isInteger(f[1]) && Number.isInteger(f[2]) && f[1] >= 1 && f[2] >= 1 && m.judge({ n: f[1], d: f[2] }, m.gaps[0]) === 'fit' && H.decText(f[1], f[2]) !== null, tag + ' hole ' + (f[0] + 1) + ': the ice put back does not fit');
      mended++;
    });
    const first = H.wholeFills(gaps, 1, [], false), kept = gaps.map((g, i) => [i, 7, 20, [[1, 4], [1, 10]]]);
    ok(first.length === gaps.filter(g => g.beat === 0).length && first.every(f => gaps[f[0]].beat === 0) && H.wholeFills(gaps, 0, [], false).length === 0, tag + ': a part not yet finished was filled');
    ok(sayJ(H.wholeFills(gaps, den.beats.length, kept, false)) === sayJ(kept), tag + ': fillings on record, and the runs they were joined from, were changed');
  }
});

// ---------- worked examples ----------
/* The variants an example of the den's helps with: those of its own beat, and for the last example those of any beats
   after it. A variant that brings an example of its own is not helped by the den's. */
function helped(den, n) {
  const out = [];
  den.beats.forEach((beat, i) => { if (i === n || (n === den.dreams.length - 1 && i > n)) beat.variants.forEach(v => { if (!v.dream) out.push(v); }); });
  return out;
}
/* One example: pictures that can be drawn, words that can be read, a last picture that fills every hole, and
   numbers of its own. level: the math level it is shown at, when it belongs to one variant. */
function checkExample(frames, tag, variants, level) {
  const zoom = frames.zoom || 1, holes = [], all = [];
  ok(frames.length >= 2 && frames.length <= 4 && (frames.zoom === undefined || (Number.isInteger(frames.zoom) && frames.zoom > 1)), tag + ': two to four pictures, drawn at a whole number of times life size');
  frames.forEach((f, i) => {
    ok(readable(f.text, 150) && f.text.indexOf('{name}') < 0, tag + ' picture ' + (i + 1) + ': bad text');
    ok(Array.isArray(f.rows) && f.rows.length >= 1 && f.rows.every(r => ['hole', 'wood', 'fits', 'left'].indexOf(r[0]) >= 0 && Array.isArray(r[1]) && r[1].length >= 1), tag + ' picture ' + (i + 1) + ': bad rows');
    (f.rows || []).forEach(r => {
      r[1].forEach(b => {
        ok(Number.isInteger(b[0]) && Number.isInteger(b[1]) && b[0] >= 1 && b[1] >= 1 && dec(b) !== null, tag + ': a bar that does not end as a decimal');
        ok(b[2] === undefined || (r[0] === 'hole' && b[2] === H.mixedText(b[0], b[1]) && f.text.indexOf(b[2]) >= 0) || (i > 0 && b[2] === H.mixedText(b[0], b[1])), tag + ': a bar has a label that is not its own fraction');
        all.push([b[0], b[1]]);
      });
      const width = r[1].reduce((s, b) => s + b[0] / b[1], 0) * zoom;
      ok(width <= 2.45, tag + ': a row ' + width.toFixed(2) + ' floes wide will not fit the picture');
      ok(r[1].every(b => b[0] / b[1] * zoom >= 0.035), tag + ': a bar too thin to be seen, even at this zoom');
      if (r[0] === 'hole') r[1].forEach(b => { if (!holes.some(h => same(h, b))) holes.push([b[0], b[1]]); });
      if (r[0] === 'fits') ok(holes.some(h => same(h, total(r[1]))), tag + ': what fits is not as long as any hole of the example');
    });
  });
  const last = frames[frames.length - 1], fits = (last.rows || []).filter(r => r[0] === 'fits');
  ok(holes.length >= 1 && fits.length === holes.length && holes.every(h => fits.some(r => same(h, total(r[1])))), tag + ': the last picture does not fill every hole of the example');
  const fraction = frames.some(f => (f.rows || []).some(r => r[0] === 'hole' && r[1].some(b => b[2] !== undefined)));
  variants.forEach(v => {
    const shared = holes.filter(h => v.gaps.some(g => same(g, h))).length;
    ok(shared === 0 || (v.gaps.length > 1 && holes.length > 1 && shared === 1), tag + ': it shows the den\'s own holes, ' + v.gaps.map(dec).join(' and '));
    ok(v.gaps.some(named) === fraction, tag + ': it ' + (fraction ? 'names a hole as a fraction, and the hole of ' : 'names no hole as a fraction, unlike the hole of ') + v.gaps.map(dec).join(' and ') + (fraction ? ' is named as a decimal' : ''));
  });
  /* the numbers in its words are the numbers in its pictures */
  ok(holes.every(h => frames[0].text.indexOf(dec(h)) >= 0 || frames[0].text.indexOf(H.mixedText(h[0], h[1])) >= 0), tag + ': the first picture does not say how long its holes are');
  ok(fits.every(r => last.text.indexOf(dec(total(r[1]))) >= 0 || frames.some(f => f.text.indexOf(dec(total(r[1]))) >= 0)), tag + ': the words never say the length that fits');
}
/* The lowest level at which an example may be shown: it shows no length, and says no number, that a lower level does not speak of. */
function levelOf(frames) {
  let level = 1;
  frames.forEach(f => {
    (f.rows || []).forEach(r => r[1].forEach(b => { level = Math.max(level, b[0] > b[1] ? FROM.past : 1, places(b) === 2 ? FROM.hund : 1, places(b) >= 3 ? FROM.eighths : 1); }));
    level = Math.max(level, levelOfNumbers(f.text));
  });
  return level;
}
const shown = new Set();
dens.forEach(den => {
  ok(Array.isArray(den.dreams) && den.dreams.length >= 1 && den.dreams.length <= den.beats.length, den.id + ' has no worked example, or more than it has beats');
  (den.dreams || []).forEach((frames, n) => { shown.add(frames); checkExample(frames, den.id + ' example ' + (n + 1), helped(den, n)); });
  den.beats.forEach((beat, bi) => beat.variants.forEach((v, level) => {
    const tag = den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1);
    /* an example that a variant brings with it */
    if (v.dream !== undefined) {
      ok(Array.isArray(v.dream), tag + ': its own example is not a list of pictures');
      if (!Array.isArray(v.dream)) return;
      shown.add(v.dream);
      checkExample(v.dream, tag + ', its own example', [v]);
    }
    /* whichever example a child is shown, its own or the den's, speaks of nothing the child's level may not */
    const frames = v.dream || (den.dreams || [])[Math.min(bi, (den.dreams || []).length - 1)];
    if (frames) ok(levelOf(frames) <= level + 1, tag + ': its worked example speaks of what only level ' + levelOf(frames) + ' may');
  }));
});
const examples = shown.size;

// ---------- the three files themselves ----------
[['js/frac.js', path.join(dir, 'js', 'frac.js')], ['js/frost.js', path.join(dir, 'js', 'frost.js')], ['test/check_frost.js', __filename]].forEach(f => {
  let src = '';
  try { src = fs.readFileSync(f[1], 'utf8'); } catch (e) { ok(false, f[0] + ' cannot be read'); }
  ok(src.indexOf(DASH) < 0, f[0] + ' has an em dash in it');
});

finish('Frostfell: ' + dens.length + ' dens, ' + tally.variants + ' variants solved in ' + tally.moves + ' legal moves with no miss (at most ' + tally.most + ' for one), ' +
  tally.undone + ' wrong cuts and joins undone, ' + tally.played + ' dens finished after playing about, smallest part ' + (tally.finest * 100).toFixed(1) + ' cm, ' + mended + ' holes mended from the record, ' + tally.texts + ' texts read, ' + examples + ' worked examples');
