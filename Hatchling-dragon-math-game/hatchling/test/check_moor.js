// Checks Cairn Moor, the isle of the Stack power, without a browser: the rules of a row of cairns (js/cairn.js) and
// the six dens that use them (js/moor.js).
//   Every den, beat and level is solved by a solver that makes only moves the model allows, and never misses.
//   Plausible wrong answers are then tried: each must be counted as one miss, for the right reason, with words a
//   child can act on, and must be mended from where it stands, without starting again.
//   A long run of free moves, some of them not allowed, must count no miss, lose no stone, and all be put back.
//   Each den's numbers must force the idea it teaches: a mean cannot be read off one cairn, a row to put in order
//   does not start in order, a spare pile cannot be counted out, and so on.
//   No cairn may ever need more than 12 stones, and no row more than 6 cairns.
//   What is asked, the hint, the rune and every other word a child will read must be there, must be plain, and must
//   not give the answer away. The worked examples must be true, and have other numbers than the problems.
// It prints a FAIL line for each thing that is wrong, then one summary line, and exits with code 1 on any failure.
//   node hatchling/test/check_moor.js
const fs = require('fs');
const path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..');

// The scripts check_logic.js loads, read out of that file so that the two lists cannot drift apart, then the two new ones.
// KNOWN is that list as it stood when this was written, for a check_logic.js that cannot be read.
const KNOWN = ['util.js', 'frac.js', 'ring.js', 'ratio.js', 'balance.js', 'dens.js', 'wood.js', 'sand.js', 'jungle.js', 'frost.js', 'isles.js', 'terrain.js', 'music.js', 'shop.js', 'folk.js', 'cloud.js', 'ending.js', 'replay.js'];
function logicScripts() {
  try {
    const src = fs.readFileSync(path.join(dir, 'test', 'check_logic.js'), 'utf8');
    const m = /\[((?:\s*'[\w.-]+\.js'\s*,?)+)\s*\]\s*\.forEach\(\s*f\s*=>\s*require\(/.exec(src);
    const list = m ? m[1].match(/[\w.-]+\.js/g) : null;
    return list && list.length ? list : KNOWN;
  } catch (e) { return KNOWN; }
}
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL: ' + msg); } };
// The shared scripts are being worked on while the game grows. One that does not load is left to check_logic.js, which
// will name it, unless the moor cannot be checked without it: the dens are added to the list that dens.js starts.
const unloaded = [];
logicScripts().filter(f => f !== 'cairn.js' && f !== 'moor.js').forEach(f => { try { require(path.join(dir, 'js', f)); } catch (e) { unloaded.push(f); } });
if (!globalThis.H || !Array.isArray(globalThis.H.DENS) || !Array.isArray(globalThis.H.ISLE_TEXT) || !globalThis.H.densOn) {
  console.log('Cairn Moor: not checked, because the list of dens that js/dens.js starts did not load' + (unloaded.length ? ' (' + unloaded.map(f => 'js/' + f).join(', ') + ' did not load)' : '') + ': 1 CHECK FAILED');
  process.exit(1);
}
['cairn.js', 'moor.js'].forEach(f => require(path.join(dir, 'js', f)));

const H = globalThis.H, M = H.CairnModel, MAX = H.CAIRN.MAX, ROW = H.CAIRN.ROW, CAP = H.CAIRN.SUM;
// One broken problem must not hide the others, or the summary line: what stops a part of the check is a failure of that part.
const guarded = (what, fn) => { try { fn(); } catch (e) { ok(false, what + ': the check stopped early (' + (e && e.message) + ')'); } };
const LONG = String.fromCharCode(8212);      // the long dash that no text of the game may hold, made here so that this file does not hold one
const text = (t, v) => typeof t === 'function' ? t(v) : t;
const sum = a => a.reduce((s, n) => s + n, 0);
const asc = a => a.slice().sort((x, y) => x - y);
const per = v => v.each || 1;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const plain = (t, most) => typeof t === 'string' && t.length > 0 && t.length <= most && t.indexOf(LONG) < 0 && !/undefined|NaN|null|\[object|\s\s/.test(t);
const sentence = (t, least, most) => plain(t, most) && t.length >= least && /[.?]$/.test(t);
const NAMED = /\b(mean|median|range)\b/i;
// Does a text hold this number standing on its own? 6 is in "says 6." and not in "16" or "6½".
const holds = (t, n) => new RegExp('(^|[^0-9½])' + String(H.cairnNum(n)).replace('.', '\\.') + '($|[^0-9½])').test(t);

// ---------- the test's own arithmetic, kept apart from the model's ----------
const wanted = v => v.tally.map(t => t / per(v));                 // the stones each cairn of a graph must have
function middleOf(list) { const n = list.length; return n % 2 ? list[(n - 1) / 2] : (list[n / 2 - 1] + list[n / 2]) / 2; }
function expected(v) {                                           // the number a variant asks for
  const f = v.find, e = per(v), s = asc(v.h), of = list => sum((list || v.h.map((x, i) => i)).map(i => v.h[i]));
  switch (f.what) {
    case 'sum': return of(f.of) * e;
    case 'more': return (of(f.a) - of(f.b)) * e;
    case 'most': return s[s.length - 1] * e;
    case 'least': return s[0] * e;
    case 'range': return (s[s.length - 1] - s[0]) * e;
    case 'mean': return sum(s) * e / s.length;
    case 'median': return middleOf(s) * e;
  }
  return NaN;
}
// The fewest tiles that add up to n, or null if no sum of them does. Halves are counted as whole half-steps.
function tilesFor(tiles, n) {
  const goal = n * 2, steps = tiles.map(t => t * 2), best = [[]];
  if (!(goal > 0) || goal !== Math.round(goal) || steps.some(t => t !== Math.round(t))) return null;
  for (let u = 1; u <= goal; u++) {
    best[u] = null;
    steps.forEach((t, i) => { const from = u - t >= 0 ? best[u - t] : null; if (from && (!best[u] || from.length + 1 < best[u].length)) best[u] = from.concat(tiles[i]); });
  }
  return best[goal];
}

// ---------- one go at a variant: every move goes through the model, and a refused move is a failure ----------
let movesMade = 0, mostMoves = 0, tallestSeen = 0, widestSeen = 0;
function Run(v, tag) {
  const m = new M(v), me = { m: m, moves: 0, tallest: Math.max.apply(null, m.h) };
  const on = k => (v.moves || []).indexOf(k) >= 0;
  me.go = function (kind, a, b) {
    const r = m.apply(kind, a, b);
    ok(r.ok, tag + ': the move ' + [kind, a, b].filter(x => x != null).join(' ') + ' was refused (' + r.why + ')');
    me.moves++; me.tallest = Math.max(me.tallest, Math.max.apply(null, m.h));
    return r.ok;
  };
  /* Set the stones as a child would: build the graph, level the cairns, or put them in order. */
  me.stones = function () {
    let guard = 0;
    if (v.goal === 'graph') {
      const want = wanted(v), need = p => want[m.who[p]];
      while (guard++ < 500) {
        const over = m.h.findIndex((x, p) => x > need(p)), under = m.h.findIndex((x, p) => x < need(p));
        if (over < 0 && under < 0) break;
        if (over >= 0 && under >= 0 && on('lift')) { if (!me.go('lift', over, under)) break; }
        else if (over >= 0) { if (!me.go('back', over)) break; }
        else if (!me.go('take', under)) break;
      }
    } else if (on('lift')) {
      while (guard++ < 500) {
        const hi = m.h.indexOf(Math.max.apply(null, m.h)), lo = m.h.indexOf(Math.min.apply(null, m.h));
        if (m.h[hi] - m.h[lo] < 2) break;
        if (!me.go('lift', hi, lo)) break;
      }
    } else if (on('swap')) {
      for (let p = 0; p < m.h.length; p++) {
        let q = p;
        for (let k = p + 1; k < m.h.length; k++) if (m.h[k] < m.h[q]) q = k;
        if (q !== p && !me.go('swap', p, q)) break;
      }
    }
  };
  /* Add up a number from the tiles on offer, after taking back whatever was added before. */
  me.name = function (n) {
    const list = tilesFor(v.tiles, n);
    for (let guard = 0; m.tiles.length && guard < 60; guard++) if (!m.untile()) break;
    ok(!m.tiles.length, tag + ': the tiles could not be taken back');
    ok(!!list, tag + ': ' + n + ' cannot be added up from the tiles ' + v.tiles.join(', '));
    (list || []).forEach(t => me.go('tile', t));
    return !!list && m.sum() === n;
  };
  /* A miss must be counted once, say why, and leave everything where it was. */
  me.miss = function (why, what) {
    const before = JSON.stringify([m.h, m.who, m.spare, m.tiles]), count = m.mistakes, res = m.commit();
    ok(!res.ok && res.why === why && m.mistakes === count + 1 && !m.solved, tag + ': ' + what + ' should be a miss for the reason "' + why + '", and was ' + JSON.stringify(res));
    ok(JSON.stringify([m.h, m.who, m.spare, m.tiles]) === before, tag + ': a miss moved the stones or the tiles');
    const said = H.cairnMiss(res, v);
    ok(sentence(said, 25, 170), tag + ': the words after the miss "' + why + '" are not plain (' + said + ')');
    if (v.words) ok(!NAMED.test(said), tag + ': the words after a miss name the mean, the median or the range below level 4');
    wrongTried++;
    return res;
  };
  me.end = function () {
    movesMade += me.moves; mostMoves = Math.max(mostMoves, me.moves); tallestSeen = Math.max(tallestSeen, me.tallest);
    ok(me.tallest <= MAX, tag + ': a cairn stood ' + me.tallest + ' stones tall');
  };
  return me;
}
let wrongTried = 0, freeMoves = 0, examples = 0;

// ---------- the rules of a row of cairns ----------
guarded('the rules of a row of cairns', function () {
  ok(MAX === 12 && ROW === 6, 'a cairn holds 12 stones at most and a row 6 cairns: the moor is built to that size');
  const g = { names: ['Top', 'Beck', 'Low'], h: [5, 1, 0], each: 2, moves: ['pile', 'lift'], spare: 3, fixed: [1], goal: 'graph', tally: [6, 2, 8], unit: 'sheep' };
  let m = new M(g), r;
  ok(same(m.h, [5, 1, 0]) && same(m.who, [0, 1, 2]) && m.spare === 3 && !m.solved && m.mistakes === 0 && m.ready() && !m.built() && m.says(0) === 10 && m.stones() === 6, 'a row starts as its variant sets it out');
  ok(m.can('lift', 0, 0).why === 'same' && m.can('lift', 2, 0).why === 'empty' && m.can('back', 2).why === 'empty' && m.can('lift', 1, 0).why === 'fixed' && m.can('lift', 0, 1).why === 'fixed' && m.can('take', 1).why === 'fixed' &&
    m.can('swap', 0, 2).why === 'none' && m.can('lift', 0, 3).why === 'none' && m.can('lift', -1, 0).why === 'none' && m.can('tile', 1).why === 'none' && m.can('pile', 0).why === 'none' && m.can('take', 0.5).why === 'none', 'moves that cannot be made are refused, each for its own reason');
  ok(!m.apply('lift', 2, 0).ok && !m.apply('take', 1).ok && same(m.h, [5, 1, 0]) && m.spare === 3 && m.mistakes === 0 && m.trail.length === 0, 'a refused move changes nothing and is not a miss');
  ok(m.apply('lift', 0, 2).ok && m.apply('lift', 0, 2).ok && same(m.h, [3, 1, 2]) && m.apply('take', 2).ok && m.apply('take', 2).ok && m.apply('take', 2).ok && m.spare === 0 && same(m.h, [3, 1, 5]) && m.can('take', 2).why === 'bare', 'stones are lifted across and taken from the pile until it is bare');
  r = m.commit();
  ok(!r.ok && r.why === 'tall' && r.i === 2 && r.name === 'Low' && r.have === 5 && r.says === 10 && r.tally === 8 && same(r.wrong, [2]) && m.mistakes === 1 && same(m.h, [3, 1, 5]), 'a cairn that is too tall is a miss, and says which cairn and what it says');
  ok(/Low cairn has 5 stones/.test(H.cairnMiss(r, g)) && /it says 10, and the tally says 8/.test(H.cairnMiss(r, g)) && /too tall\.$/.test(H.cairnMiss(r, g)), 'the miss is put in words that can be acted on');
  ok(m.apply('back', 2).ok && m.spare === 1 && m.undo() && m.spare === 0 && same(m.h, [3, 1, 5]) && m.apply('back', 2).ok && m.built() && m.commit().ok && m.solved && m.mistakes === 1, 'a stone put back mends it, and the graph is right');
  ok(m.can('lift', 0, 2).why === 'done' && !m.undo() && !m.untile() && m.commit().why === 'done' && m.mistakes === 1 && !m.ready(), 'once it is done nothing more changes');
  m.reset();
  ok(same(m.h, [5, 1, 0]) && m.spare === 3 && !m.solved && m.mistakes === 1 && m.trail.length === 0, 'starting again sets the cairns out as they began and keeps the misses');
  r = m.commit();
  ok(r.why === 'tall' && r.i === 0 && same(r.wrong, [0, 2]) && m.mistakes === 2, 'the leftmost wrong cairn is named, and every wrong place is listed');
  for (let i = 0; i < 7; i++) m.apply('lift', 0, 2);
  ok(same(m.h, [0, 1, 5]) && m.trail.length === 5 && m.undo() && m.undo() && same(m.h, [2, 1, 3]) && m.trail.length === 3, 'a cairn gives only the stones it has, and each lift can be put back');
  /* several stones as one move */
  const many = new M({ names: ['A', 'B', 'C'], h: [7, 2, 0], moves: ['lift', 'pile'], spare: 5, goal: 'graph', tally: [4, 6, 4] });
  ok(many.apply('lift', 0, 1, 3).ok && same(many.h, [4, 5, 0]) && many.apply('take', 2, 4).ok && same(many.h, [4, 5, 4]) && many.spare === 1 && many.trail.length === 2 && many.mistakes === 0, 'several stones can be lifted or taken as one move');
  r = many.can('take', 1, 2);
  ok(r.why === 'bare' && r.have === 1 && r.n === 2 && /only 1 stone left, so 2 cannot be taken/.test(H.cairnRefused(r)) && !many.apply('take', 1, 2).ok && many.spare === 1, 'the pile gives all the stones asked for, or none');
  r = many.can('lift', 2, 1, 5);
  ok(r.why === 'empty' && r.have === 4 && r.n === 5 && r.name === 'C' && /has only 4 stones, so 5 cannot be lifted/.test(H.cairnRefused(r)) && many.can('back', 2, 5).why === 'empty', 'a cairn gives all the stones asked for, or none');
  ok(many.can('lift', 0, 1, 0).why === 'none' && many.can('lift', 0, 1, 1.5).why === 'none' && many.can('take', 0, -1).why === 'none' && many.can('take', 0, '2').why === 'none', 'a move carries a whole number of stones, and at least one');
  ok(many.apply('take', 1).ok && many.built() && many.undo() && many.spare === 1 && many.undo() && same(many.h, [4, 5, 0]) && many.spare === 5 && many.undo() && same(many.h, [7, 2, 0]) && !many.undo(), 'a move of several stones is put back whole');
  const tall = new M({ names: ['A', 'B'], h: [10, 6], moves: ['lift', 'pile'], spare: 4, goal: 'level' });
  r = tall.can('lift', 1, 0, 3);
  ok(r.why === 'full' && r.have === 10 && r.n === 3 && /taller than 12 stones/.test(H.cairnRefused(r)) && tall.can('take', 0, 3).why === 'full' && tall.apply('lift', 1, 0, 2).ok && same(tall.h, [12, 4]), 'stones that would take a cairn past ' + MAX + ' are refused together');
  const full = new M({ names: ['A', 'B'], h: [12, 3], moves: ['lift', 'pile'], spare: 2, goal: 'level' });
  ok(full.can('lift', 1, 0).why === 'full' && full.can('take', 0).why === 'full' && full.can('lift', 1, 0).name === 'A' && full.apply('lift', 0, 1).ok && /12 stones/.test(H.cairnRefused({ why: 'full', name: 'A' })), 'a cairn of ' + MAX + ' stones takes no more');

  const lv = { names: ['Ash', 'Bryn', 'Cora'], h: [1, 5, 6], moves: ['lift'], goal: 'level', words: true };
  m = new M(lv); r = m.commit();
  ok(r.why === 'uneven' && r.tall === 2 && r.short === 0 && r.top === 6 && r.low === 1 && r.tallName === 'Cora' && r.shortName === 'Ash' && m.mistakes === 1 && /not level yet\.$/.test(H.cairnMiss(r, lv)), 'cairns that are not level are a miss, and the tallest and the shortest are named');
  ok(m.can('take', 0).why === 'none' && m.can('swap', 0, 1).why === 'none' && m.can('tile', 1).why === 'none', 'only what a problem offers can be done');
  m.apply('lift', 2, 0); m.apply('lift', 2, 0); m.apply('lift', 1, 0);
  ok(m.level() && m.commit().ok && m.solved && H.cairnGo(lv) === 'They are level' && H.cairnSight(lv) === 'total' && /4 each: a fair share\.$/.test(H.cairnAfter(lv)), 'lifting stones across levels them');

  const md = { names: ['Whin', 'Rook', 'Fell', 'Gill'], h: [5, 10, 2, 8], moves: ['swap'], goal: 'number', find: { what: 'median' }, tiles: [0.5, 1, 2, 5] };
  m = new M(md);
  ok(H.cairnAnswer(md) === 6.5 && !m.ready() && m.commit().why === 'blank' && m.mistakes === 0 && H.cairnRefused({ why: 'blank' }).length > 20, 'a number cannot be checked before a tile is added, and that is not a miss');
  ok(m.can('tile', 3).why === 'none' && m.can('lift', 0, 1).why === 'none' && m.apply('tile', 5).ok && m.apply('tile', 1).ok && m.sum() === 6 && m.ready(), 'the tiles on offer add up');
  r = m.commit();
  ok(r.why === 'unsorted' && r.guess === 6 && m.mistakes === 1 && /not in order/.test(H.cairnMiss(r, md)), 'the middle of a row that is out of order is a miss, and says so');
  ok(m.apply('swap', 0, 2).ok && same(m.h, [2, 10, 5, 8]) && same(m.who, [2, 1, 0, 3]) && m.name(0) === 'Fell' && !m.sorted() && m.apply('swap', 1, 2).ok && m.apply('swap', 2, 3).ok && m.sorted() && same(m.h, [2, 5, 8, 10]), 'two cairns change places, plates and all');
  ok(same(m.who, [2, 0, 3, 1]) && m.undo() && same(m.h, [2, 5, 10, 8]) && same(m.who, [2, 0, 1, 3]) && m.name(2) === 'Rook' && m.apply('swap', 3, 2).ok && m.sorted() && same(m.who, [2, 0, 3, 1]), 'a swap is put back, plates and all, and made again by swapping again');
  ok(m.untile() && m.sum() === 5 && (r = m.commit()).why === 'between' && r.lo === 5 && r.hi === 8 && m.mistakes === 2, 'one of the two middle cairns of an even row is a miss, and says there are two');
  ok(m.apply('tile', 5).ok && (r = m.commit()).why === 'high' && m.untile() && m.untile() && m.apply('tile', 2).ok && m.commit().why === 'low' && m.mistakes === 4, 'any other wrong number is too high or too low');
  ok(m.untile() && !m.untile() && m.apply('tile', 5).ok && m.apply('tile', 1).ok && m.apply('tile', 0.5).ok && m.sum() === 6.5 && H.cairnNum(m.sum()) === '6½' && m.commit().ok && m.solved && m.mistakes === 4, 'a half is added like any other tile, and the right number is right');
  const big = new M({ names: ['A', 'B'], h: [3, 4], moves: [], goal: 'number', find: { what: 'sum' }, tiles: [100] });
  for (let i = 0; i < 9; i++) big.apply('tile', 100);
  ok(big.sum() === 900 && big.can('tile', 100).why === 'big' && big.mistakes === 0 && CAP === 999, 'the tiles stop adding before the number is too big to be an answer');

  const rd = { names: ['Mon', 'Tue', 'Wed'], h: [3, 7, 4], each: 5, unit: 'peats', moves: [], goal: 'number', find: { what: 'more', a: [1], b: [0] }, tiles: [1, 2, 5, 10] };
  m = new M(rd); m.apply('tile', 2); m.apply('tile', 2); r = m.commit();
  ok(H.cairnAnswer(rd) === 20 && r.why === 'stones' && /Each stone stands for 5 peats\.$/.test(H.cairnMiss(r, rd)) && m.can('lift', 0, 1).why === 'none', 'an answer counted in stones is a miss, and says what a stone stands for');
  const mn = { names: ['A', 'B', 'C', 'D'], h: [6, 9, 3, 10], moves: ['lift'], goal: 'number', find: { what: 'mean' }, tiles: [1, 2, 5, 10] };
  m = new M(mn); [10, 10, 5, 2, 1].forEach(t => m.apply('tile', t)); r = m.commit();
  ok(H.cairnAnswer(mn) === 7 && r.why === 'total' && r.n === 4 && r.all === 28, 'the total is not the mean');
  for (let i = 0; i < 20 && m.untile(); i++);
  m.apply('tile', 5); m.apply('tile', 1); r = m.commit();
  ok(r.why === 'low' && r.would === 24 && r.all === 28 && /there would be 24 in all, and there are 28/.test(H.cairnMiss(r, mn)) && /mean is more than 6\.$/.test(H.cairnMiss(r, mn)), 'a wrong mean is shown up by what it would come to in all');
  m.apply('lift', 3, 2); m.apply('lift', 3, 2); m.apply('lift', 3, 2); m.apply('lift', 1, 2); m.apply('lift', 1, 0);
  ok(m.level() && H.cairnAnswer(mn) === 7 && m.apply('tile', 1).ok && m.commit().ok, 'lifting stones across never changes the mean');
  const rg = { names: ['A', 'B', 'C'], h: [3, 7, 5], moves: ['swap'], goal: 'number', find: { what: 'range' }, tiles: [1, 2, 5] };
  m = new M(rg); m.apply('tile', 5); m.apply('tile', 2); r = m.commit();
  ok(H.cairnAnswer(rg) === 4 && r.why === 'top' && /tallest cairn/.test(H.cairnMiss(r, rg)), 'the tallest cairn is not the range');

  const fl = { names: ['Dawn', 'Noon', 'Dusk'], h: [2, 5, 0], moves: ['pile'], spare: 6, fixed: [0, 1], goal: 'graph', tally: [2, 5, 5], hide: [2], clue: { mean: 4 } };
  m = new M(fl); m.apply('take', 2); r = m.commit();
  ok(r.why === 'short' && r.i === 2 && r.tally === null && r.all === 8 && /too few/.test(H.cairnMiss(r, fl)) && !/\b5\b/.test(H.cairnMiss(r, fl).replace('cairns', '')), 'a hidden line of the tally is never read out by a miss');
  const worn = { names: ['Top', 'Beck', 'Low'], h: [5, 2, 0], moves: ['pile', 'lift'], spare: 6, goal: 'graph', tally: [3, 2, 5], hide: [0], clue: { all: 10 } };
  const wm = new M(worn); r = wm.commit();
  ok(r.why === 'short' && r.i === 2 && r.tally === 5 && same(r.wrong, [0, 2]) && wm.apply('lift', 0, 2).ok && wm.apply('lift', 0, 2).ok && wm.apply('take', 2).ok && wm.apply('take', 2).ok && (r = wm.commit()).why === 'short' && r.i === 2 &&
    wm.apply('take', 2).ok && wm.apply('take', 0).ok && (r = wm.commit()).why === 'tall' && r.i === 0 && r.tally === null && r.all === 11 && /say 11 in all, and there should be 10/.test(H.cairnMiss(r, worn)) && wm.apply('back', 0).ok && wm.commit().ok && wm.mistakes === 3,
    'a cairn whose line can be read is named before the hidden one, and the hidden one only when the rest are right');
  ok(H.cairnSight(fl) === 'total' && m.sight().show === 'total' && m.sight().total === 8 && same(m.sight().plates, [2, 5, 1]) && H.cairnSight(md) === 'heights' && H.cairnSight(g) === 'heights' && H.cairnSight(mn) === 'total', 'dragon sight shows the stones on each plate, or how many there are in all');
  ok(same(H.cairnEnd(g), { h: [3, 1, 4], who: [0, 1, 2], spare: 1 }) && same(H.cairnEnd(lv).h, [4, 4, 4]) && same(H.cairnEnd(md), { h: [2, 5, 8, 10], who: [2, 0, 3, 1], spare: 0 }) && same(H.cairnEnd(mn).h, [7, 7, 7, 7]) && same(H.cairnEnd(rd).h, [3, 7, 4]), 'a finished row stands built, level or in order');
  ok(H.cairnNum(7) === '7' && H.cairnNum(0.5) === '½' && H.cairnNum(4.5) === '4½' && H.cairnGo(g) === 'That is the graph' && H.cairnGo(md) === 'That is my answer', 'numbers and the commit button are worded');
  ['same', 'empty', 'full', 'bare', 'fixed', 'big', 'blank'].forEach(w => ok(sentence(H.cairnRefused({ why: w, name: 'Top', i: 0 }), 25, 150), 'the refusal "' + w + '" has nothing to say'));
  ok(H.cairnRefused({ why: 'none' }) === '' && H.cairnRefused({ why: 'done' }) === '', 'a move that is not on offer has no words');
});

// ---------- Cairn Moor: every den, every beat, every level ----------
let variants = 0;
guarded('the dens of Cairn Moor', function () {
  const dens = H.densOn(8), seen = new Set();
  ok(dens.length === 6 && dens.map(d => d.id).join() === 'stack1,stack2,stack3,stack4,stack5,stackElder' && dens[5].kind === 'elder' && dens.slice(0, 5).every(d => d.kind === 'den') && dens.every(d => d.power === 'stack' && d.isle === 8), 'Cairn Moor has five rows of cairns and the Great Cairns');
  ok(H.densOn(8, 'den').every((d, k) => d.slot === k) && dens.every(d => d.name && d.skill && sentence(d.detail, 30, 130) && /^Grades? \d/.test(d.grade) && d.claws >= 1 && d.claws <= 3) && new Set(dens.map(d => d.name)).size === 6, 'every den has a place, a name and something it teaches');
  ok(H.DENS.filter(d => /^stack/.test(d.id)).length === 6 && H.DENS.filter(d => d.isle === 8).length === 6 && new Set(H.DENS.map(d => d.id)).size === H.DENS.length && H.denById('stack3') === dens[2], 'the dens are in the list of all dens once each');

  dens.forEach(den => {
    ok(den.beats.length === (den.kind === 'elder' ? 3 : 2), den.id + ': a den has two beats, and the Great Cairns three');
    den.beats.forEach((beat, bi) => {
      ok(beat.variants.length === H.LEVELS && H.LEVELS === 5, den.id + ' beat ' + (bi + 1) + ': one variant for each level');
      ok(beat.ask && beat.hint1 && beat.rune, den.id + ' beat ' + (bi + 1) + ': it needs words to ask with, a hint and a rune');
      beat.variants.forEach((v, level) => guarded(den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1), () => {
        const tag = den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1), e = per(v), n = v.h.length, moves = v.moves || [], s = asc(v.h), all = sum(v.h);
        const on = k => moves.indexOf(k) >= 0, elder = den.id === 'stackElder';
        variants++; widestSeen = Math.max(widestSeen, n);

        /* the shape of the variant */
        const id = JSON.stringify([v.names, v.h, v.tally || 0, v.find || 0, v.goal, e]);
        ok(!seen.has(id), tag + ': the same problem is set twice'); seen.add(id);
        ok(Array.isArray(v.names) && v.names.length === n && new Set(v.names).size === n && v.names.every(x => /^[A-Z][a-z]{1,7}$/.test(x)), tag + ': every cairn needs a short name of its own');
        ok(n >= 2 && n <= ROW, tag + ': a row has ' + n + ' cairns');
        ok(v.h.every(x => Number.isInteger(x) && x >= 0 && x <= MAX), tag + ': a cairn starts with a number of stones it cannot hold');
        ok(Number.isInteger(e) && e >= 1 && (v.each === undefined || v.each > 1), tag + ': a stone stands for a whole number, and each is left out where that is 1');
        ok(moves.every(k => ['lift', 'pile', 'swap'].indexOf(k) >= 0) && new Set(moves).size === moves.length, tag + ': a move is on offer that the model does not know');
        ok(['graph', 'level', 'number'].indexOf(v.goal) >= 0, tag + ': the goal is not one the model knows');
        ok(on('pile') === (v.spare > 0) && (v.spare === undefined || Number.isInteger(v.spare)), tag + ': a spare pile goes with taking from it, and only with that');
        ok(!v.fixed || (v.fixed.every(i => Number.isInteger(i) && i >= 0 && i < n) && v.fixed.length < n), tag + ': the finished cairns are not cairns of this row');
        ok((v.goal === 'number') === !!v.find && (v.goal === 'number') === !!v.tiles && (v.goal === 'graph') === !!v.tally && (!v.hide || v.goal === 'graph') && !!v.hide === !!v.clue, tag + ': the variant carries parts that do not belong to its goal');
        ok(same(new M(v).h, v.h) && !new M(v).solved, tag + ': the model does not start as the variant says');

        /* what each level may ask for */
        ok((level <= 2) === !!v.words, tag + ': levels 1 to 3 speak in plain words, and only they');
        if (level === 0) ok(n <= 5 && Math.max.apply(null, v.h.concat(v.tally ? wanted(v) : [])) <= 9 && e === (den.id === 'stack3' ? 2 : 1), tag + ': level 1 has up to five cairns of up to nine stones, one stone for 1 (for 2 in the den of scaled stones)');
        if (den.id === 'stack3') ok(e === [2, 5, 10, 20, 50][level], tag + ': in Peat Cutters\' Cairns a stone stands for 2, 5 and 10 at levels 1 to 3, then for 20 and 50');
        if (level === 1) ok(n <= 5 && [1, 2, 5].indexOf(e) >= 0, tag + ': level 2 has up to five cairns, and a stone stands for 1, 2 or 5');
        if (level === 2) ok([1, 2, 5, 10].indexOf(e) >= 0, tag + ': at level 3 a stone stands for 1, 2, 5 or 10');
        if (v.tiles) ok(v.tiles.every(t => t === 0.5 || (Number.isInteger(t) && t >= 1)) && new Set(v.tiles).size === v.tiles.length && v.tiles.length >= 3 && v.tiles.length <= 4 && (level === 4 || v.tiles.indexOf(0.5) < 0) && (level > 0 || v.tiles.join() === '1,2,5'), tag + ': the number tiles do not suit the level');

        /* ---------- by the kind of problem: solve it cleanly, then get it wrong and mend it ---------- */
        const clean = Run(v, tag), slip = Run(v, tag + ' (mended)');
        let answer = null, misses = 0;
        if (v.goal === 'graph') {
          const want = wanted(v), hid = v.hide || [];
          ok(v.tally.length === n && v.tally.every(t => Number.isInteger(t) && t >= e && t % e === 0) && want.every(x => x >= 1 && x <= MAX), tag + ': every line of the tally must be a whole number of stones, from 1 to ' + MAX);
          ok(!same(want, v.h), tag + ': the graph is built before anything is done');
          ok(v.spare + all - sum(want) >= 2, tag + ': the spare pile runs out, or comes out exactly, so counting it gives the graph away');
          ok(hid.length <= 1 && hid.every(i => i >= 0 && i < n) && (v.fixed || []).every(i => v.h[i] === want[i]), tag + ': at most one line is hidden, and a finished cairn is already right');
          clean.stones();
          ok(clean.m.built() && clean.m.commit().ok && clean.m.solved && clean.m.mistakes === 0, tag + ': building the graph with legal moves did not solve it');
          ok(same(H.cairnEnd(v), { h: want, who: v.h.map((x, i) => i), spare: clean.m.spare }), tag + ': the finished row is not the graph that was built');
          /* the plausible wrong graph */
          slip.stones();
          const m = slip.m;
          if (v.clue) {
            /* the hidden cairn is built from the wrong sum */
            const c = hid[0], rest = sum(v.tally) - v.tally[c];
            let bad;
            if (v.clue.all != null) bad = e > 1 && v.tally[c] <= Math.min(MAX, m.spare + m.h[c]) ? v.tally[c] : want[c] - 1;       // the number of the tally as stones, or one stone short
            else if (v.clue.mean != null) bad = v.clue.mean / e;                                         // the mean itself
            else bad = Math.max.apply(null, v.clue.meanOf.map(i => v.h[i]));                             // as tall as the tallest of the others
            ok(Number.isInteger(bad) && bad >= 0 && bad <= MAX && bad !== want[c], tag + ': the wrong height to try (' + bad + ') is no use');
            while (m.h[c] > bad) if (!slip.go('back', c)) break;
            while (m.h[c] < bad) if (!slip.go('take', c)) break;
            const r = slip.miss(bad < want[c] ? 'short' : 'tall', 'a hidden cairn of ' + bad + ' stones');
            ok(r.i === c && r.tally === null && r.have === bad && same(r.wrong, [c]) && r.all === (rest / e + bad) * e, tag + ': the miss does not point at the hidden cairn');
            ok(!holds(H.cairnMiss(r, v), v.tally[c]) || v.tally.some((t, i) => i !== c && t === v.tally[c]) || [v.clue.all, v.clue.mean, n, r.all, bad].indexOf(v.tally[c]) >= 0, tag + ': the miss reads out the hidden number');
            misses++;
          } else {
            /* the last cairn is left one stone short */
            const p = n - 1;
            slip.go('back', p);
            let r = slip.miss('short', 'a cairn one stone short');
            ok(r.i === p && r.have === want[p] - 1 && r.says === (want[p] - 1) * e && r.tally === v.tally[p] && same(r.wrong, [p]), tag + ': the miss does not point at the short cairn');
            ok(holds(H.cairnMiss(r, v), v.tally[p]) && H.cairnMiss(r, v).indexOf(v.names[p]) > 0, tag + ': the miss does not name the cairn and what its line of the tally says');
            misses++;
            /* with scaled stones: one stone for each of the number on the tally */
            const small = v.tally.indexOf(Math.min.apply(null, v.tally));
            if (e > 1 && v.tally[small] <= MAX && m.spare >= v.tally[small] - want[small] + 1) {
              slip.go('take', p);
              while (m.h[small] < v.tally[small]) if (!slip.go('take', small)) break;
              r = slip.miss('tall', 'a cairn with one stone for each of the number on the tally');
              ok(r.i === small && r.says === v.tally[small] * e && r.tally === v.tally[small], tag + ': the miss does not say what the tall cairn says');
              misses++;
            }
          }
          slip.stones();
          ok(m.commit().ok && m.solved && m.mistakes === misses, tag + ': a wrong graph could not be mended from where it stood');

          /* the idea each den is there for */
          if (den.id === 'stack1' || den.id === 'stack3') ok(on('pile') && on('lift') && !v.fixed, tag + ': a graph is built from the pile, and stones can be lifted across');
          if ((den.id === 'stack1' && bi === 0) || den.id === 'stack3') ok(all === 0 && !v.clue, tag + ': this graph is built from bare ground, with every line of the tally to read');
          if (den.id === 'stack1' && bi === 1) {
            ok(v.h.filter((x, i) => x > want[i]).length >= 1 && v.h.filter((x, i) => x < want[i]).length >= 1 && v.h.filter((x, i) => x !== want[i]).length >= 3, tag + ': a graph to mend needs a cairn too tall, one too short, and three that are wrong');
            ok((level >= 2) === !!v.clue && (!v.clue || (v.clue.all === sum(v.tally) && v.h[hid[0]] !== want[hid[0]] && v.tally.filter(t => t === v.tally[hid[0]]).length === 1)), tag + ': from level 3 one line is worn away, and is found from the number in all');
          }
          if (elder) {
            const c = hid[0];
            ok(bi === 0 && c === n - 1 && same(v.fixed, v.h.map((x, i) => i).slice(0, n - 1)) && same(moves, ['pile']) && v.h[c] === 0, tag + ': the fallen cairn is the last one, and only it can be built');
            ok(level <= 2 ? v.clue.all === sum(v.tally) : (level === 3 ? same(v.clue.meanOf, v.fixed) && v.tally[c] * (n - 1) === sum(v.tally) - v.tally[c] : v.clue.mean * n === sum(v.tally)), tag + ': the clue does not lead to the fallen cairn');
            ok(v.h.indexOf(want[c]) < 0 && (v.clue.mean == null || (v.clue.mean !== v.tally[c] && Number.isInteger(v.clue.mean))), tag + ': the fallen cairn can be copied from one that stands, or from the mean');
          }
          ok(H.cairnSight(v) === (v.clue && v.fixed ? 'total' : 'heights'), tag + ': dragon sight shows the total for one cairn built from a clue, and the heights for any other graph');
        } else if (v.goal === 'level') {
          ok(all % n === 0 && all / n >= 1 && s[0] !== s[n - 1], tag + ': the cairns must share out whole, and must not start level');
          ok(v.h.indexOf(all / n) < 0, tag + ': the fair share can be read off one cairn');
          ok(same(moves, ['lift']), tag + ': cairns are levelled by lifting stones across, and by nothing else');
          const r = slip.miss('uneven', 'saying the cairns are level before they are');
          ok(r.top === s[n - 1] && r.low === s[0] && v.h[r.tall] === r.top && v.h[r.short] === r.low, tag + ': the miss does not point at the tallest and the shortest');
          misses++;
          if (s[n - 1] - s[0] > 2 || n > 2) {
            slip.go('lift', r.tall, r.short);
            slip.miss('uneven', 'saying the cairns are level after one stone');
            misses++;
          }
          clean.stones(); slip.stones();
          ok(clean.m.level() && clean.m.commit().ok && clean.m.solved && clean.m.mistakes === 0 && clean.m.h[0] === all / n, tag + ': levelling with legal moves did not solve it');
          ok(slip.m.commit().ok && slip.m.solved && slip.m.mistakes === misses, tag + ': cairns that were not level could not be mended');
          ok(same(H.cairnEnd(v).h, v.h.map(() => all / n)) && H.cairnSight(v) === 'total', tag + ': the finished row is not level, or dragon sight does not show the total');
        } else {
          const what = v.find.what, m = slip.m;
          answer = expected(v);
          ok(H.cairnAnswer(v) === answer && answer > 0 && answer * 2 === Math.round(answer * 2) && answer <= CAP, tag + ': the model and the test do not agree on the answer (' + H.cairnAnswer(v) + ' and ' + answer + ')');
          ok(Number.isInteger(answer) || level === 4, tag + ': a half turns up below level 5');
          const keys = tilesFor(v.tiles, answer);
          ok(!!keys && keys.length <= 6, tag + ': the answer takes more than six tiles (' + (keys ? keys.length : 'none') + ')');
          ok(what === 'mean' ? same(moves, ['lift']) : (what === 'median' || (what === 'range' && den.id !== 'stack2') ? same(moves, ['swap']) : moves.length === 0), tag + ': the moves on offer could change the answer, or do not help to find it');
          ok(slip.m.commit().why === 'blank' && slip.m.mistakes === 0 && !slip.m.ready(), tag + ': an answer can be checked before a tile is added');

          /* the clean way: set the stones as a child would, then name the number */
          clean.stones();
          ok(clean.name(answer) && clean.m.ready() && clean.m.commit().ok && clean.m.solved && clean.m.mistakes === 0, tag + ': naming the answer with legal moves did not solve it');
          ok(H.cairnAnswer(v) === answer, tag + ': moving the stones changed the answer');
          /* and it can be named without touching a stone */
          const bare = Run(v, tag + ' (untouched)');
          ok(bare.name(answer) && bare.m.commit().ok && bare.m.mistakes === 0, tag + ': the right number was refused because the stones had not been moved');

          /* the plausible wrong answers, each with its own reason */
          const wrong = [];
          if (e > 1) wrong.push([answer / e, 'stones', 'the answer counted in stones']);
          if (what === 'mean') {
            wrong.push([all * e, 'total', 'the total']);
            wrong.push([s[n - 1] * e, 'high', 'the tallest cairn']);
          }
          if (what === 'median') wrong.push([middleOf(v.h) * e, 'unsorted', 'the middle cairn as they stand']);
          if (what === 'range') wrong.push([s[n - 1] * e, 'top', 'the tallest cairn']);
          if (what === 'most') wrong.push([s[n - 2] * e, 'low', 'the second tallest cairn']);
          if (what === 'least') wrong.push([s[1] * e, 'high', 'the second shortest cairn']);
          if (what === 'more') wrong.push([sum(v.find.a.map(i => v.h[i])) * e, 'high', 'the bigger count, with nothing taken away']);
          if (what === 'sum' && (v.find.of || v.h).length > 1) wrong.push([answer - v.h[(v.find.of || [0])[0]] * e, 'low', 'a count with one cairn left out']);
          ok(wrong.length >= 1, tag + ': there is no plausible wrong answer to try');
          wrong.forEach(w => {
            ok(w[0] !== answer && w[0] > 0, tag + ': ' + w[2] + ' is the right answer, so the numbers do not force the idea');
            if (!slip.name(w[0])) return;
            const r = slip.miss(w[1], w[2] + ' (' + w[0] + ')');
            ok(r.guess === w[0], tag + ': the miss does not say what was guessed');
            if (what === 'mean' && w[1] === 'high') ok(r.n === n && r.all === all * e && r.would === w[0] * n && holds(H.cairnMiss(r, v), r.would) && holds(H.cairnMiss(r, v), r.all), tag + ': a wrong mean is not shown up by what it would come to in all');
            if (w[1] === 'stones') ok(holds(H.cairnMiss(r, v), e), tag + ': the miss does not say what one stone stands for');
            ok(!holds(H.cairnMiss(r, v), answer) || answer === e || [r.would, r.all, r.n, w[0]].indexOf(answer) >= 0, tag + ': the words after a miss give the answer away');
            misses++;
          });
          slip.stones();
          if (what === 'median' && n % 2 === 0) {
            /* in order now: one of the two middle cairns */
            ok(m.sorted() && slip.name(s[n / 2 - 1] * e), tag + ': the lower middle cairn cannot be named');
            const r = slip.miss('between', 'the lower of the two middle cairns');
            ok(r.lo === s[n / 2 - 1] * e && r.hi === s[n / 2] * e, tag + ': the miss does not say which two cairns are in the middle');
            misses++;
          }
          ok(slip.name(answer) && m.commit().ok && m.solved && m.mistakes === misses, tag + ': a wrong answer could not be mended by naming the right one');

          /* the idea each den is there for */
          const one = v.h.map(x => x * e);                       // what each cairn says on its own
          if (den.id === 'stack2') {
            ok(moves.length === 0 && ['most', 'least', 'range', 'more', 'sum'].indexOf(what) >= 0, tag + ': Birdwatch Cairns are read, not moved');
            ok(bi === 0 ? ['most', 'least', 'range'].indexOf(what) >= 0 : ['more', 'sum'].indexOf(what) >= 0, tag + ': the first beat is about the most and the least, the second about how many more and how many in all');
          }
          if (den.id === 'stack3') ok(e > 1 && e === [2, 5, 10, 20, 50][level] && moves.length === 0 && !!tilesFor(v.tiles, answer / e), tag + ': Peat Cutters\' Cairns are read with a scale, and the count in stones can be keyed as a slip');
          if (what === 'most' || what === 'least' || what === 'range') ok(s[0] !== s[1] && s[n - 1] !== s[n - 2] && s[0] >= 1, tag + ': the tallest and the shortest cairn must each stand alone');
          if (what === 'more') ok(v.find.a.every(i => v.find.b.indexOf(i) < 0) && new Set(v.find.a.concat(v.find.b)).size === v.find.a.length + v.find.b.length && v.find.a.concat(v.find.b).every(i => i >= 0 && i < n), tag + ': the two counts share a cairn');
          if (what === 'sum' && v.find.of) ok(new Set(v.find.of).size === v.find.of.length && v.find.of.length < n && v.find.of.every(i => i >= 0 && i < n), tag + ': the cairns asked about are not a part of the row');
          if (['range', 'more'].indexOf(what) >= 0 || (what === 'sum' && (v.find.of || v.h).length > 1)) ok(one.indexOf(answer) < 0, tag + ': the answer can be read off one cairn');
          if (level >= 2 && (den.id === 'stack2' || den.id === 'stack3')) ok(what === 'range' || what === 'more' || (what === 'sum' && (v.find.of || v.h).length > 1), tag + ': from level 3 a question takes two steps');
          if (what === 'mean') {
            ok(one.indexOf(answer) < 0 && s[0] !== s[n - 1], tag + ': the mean can be read off one cairn');
            ok(middleOf(s) * e !== answer, tag + ': the mean is also the middle one, so the wrong idea gives the right answer');
            ok(level === 4 ? (all * 2) % n === 0 && all % n !== 0 : all % n === 0, tag + ': the mean comes out whole up to level 4, and ends in a half at level 5');
            ok(n >= 3 && (level !== 3 || n <= 5), tag + ': a mean is of three cairns or more, and of three to five at level 4');
            ok(H.cairnSight(v) === 'total' && same(H.cairnEnd(v).h, all % n ? v.h : v.h.map(() => all / n)), tag + ': dragon sight shows the total for a mean, and a whole mean leaves the row level');
          }
          if (what === 'median') {
            ok(middleOf(v.h) * e !== answer && !new M(v).sorted(), tag + ': the middle cairn as they stand is already the median');
            ok((n % 2 === 0) === (level === 4), tag + ': a median is of an odd row up to level 4, and of an even row at level 5');
            if (n % 2 === 0) ok(s[n / 2 - 1] !== s[n / 2], tag + ': the two middle cairns are the same, so there is nothing to find between them');
            if (den.id === 'stack5') ok(new Set(v.h).size === n, tag + ': two cairns are the same height, so the order is not settled');
            ok(sum(v.h) / n !== answer, tag + ': the median is also the mean');
          }
          if (what === 'range' && den.id === 'stack5') ok(!new M(v).sorted() && Math.abs(v.h[0] - v.h[n - 1]) * e !== answer && new Set(v.h).size === n, tag + ': the two ends as they stand already give the range');
          if (what !== 'mean') ok(H.cairnSight(v) === 'heights', tag + ': dragon sight shows the heights for everything read off a graph');
          if (on('swap')) ok(same(H.cairnEnd(v).h, s), tag + ': a finished row that could be swapped does not stand in order');
          if (den.id === 'stack4') ok(what === 'mean', tag + ': Bilberry Cairns ask for the fair share');
          if (den.id === 'stack5') ok(what === (bi === 0 ? 'median' : 'range'), tag + ': Stepping Cairns ask for the middle one, then for how far apart the ends are');
        }
        clean.end(); slip.end();

        /* trying things out is free: a long run of moves, some of them not allowed, counts no miss, loses no stone, and can all be put back */
        (function () {
          const rnd = H.rng(8000 + variants), t = new M(v), state = () => JSON.stringify([t.h, t.who, t.spare]), start = state(), stonesAll = all + (v.spare || 0);
          let made = 0, good = '', first = null;
          for (let i = 0; i < 240 && !good; i++) {
            const kind = ['lift', 'take', 'back', 'swap', 'tile'][Math.floor(rnd() * 5)], b = Math.floor(rnd() * n), count = 1 + Math.floor(rnd() * 3);
            const a = kind === 'tile' ? (v.tiles || [1])[Math.floor(rnd() * (v.tiles || [1]).length)] : Math.floor(rnd() * (n + 2)) - 1;       // now and then a cairn that is not there
            const args = kind === 'lift' ? [a, b, count] : (kind === 'swap' ? [a, b] : (kind === 'tile' ? [a] : [a, count]));
            const back = kind === 'lift' ? ['lift', b, a, count] : (kind === 'swap' ? ['swap', a, b] : [kind === 'take' ? 'back' : 'take', a, count]);
            const before = state(), tilesBefore = t.tiles.length, trailBefore = t.trail.length, can = t.can(kind, args[0], args[1], args[2]), res = t.apply(kind, args[0], args[1], args[2]);
            if (can.ok !== res.ok || can.why !== res.why) good = 'can and apply do not agree about ' + kind;
            else if (!res.ok) { if (state() !== before || t.tiles.length !== tilesBefore || t.trail.length !== trailBefore || !res.why) good = 'a refused ' + kind + ' changed something'; }
            else if (kind === 'tile') { if (t.tiles.length !== tilesBefore + 1 || state() !== before || !t.untile() || t.tiles.length !== tilesBefore || !t.apply('tile', a).ok) good = 'a tile does not come and go as it should'; else made++; }
            else {
              const was = JSON.parse(before), moved = kind === 'swap' ? 0 : count;
              if (kind === 'swap' && (t.h[a] !== was[0][b] || t.who[a] !== was[1][b] || t.h[b] !== was[0][a] || t.who[b] !== was[1][a])) good = 'a swap did not carry a cairn and its plate across';
              else if (kind !== 'swap' && (res.n !== count || Math.abs(t.h[a] - was[0][a]) !== count || (kind === 'lift' ? t.h[b] - was[0][b] !== count : Math.abs(t.spare - was[2]) !== count))) good = 'a ' + kind + ' of ' + count + ' moved some other number of stones';
              else if (sum(t.h) + t.spare !== stonesAll || t.spare < 0 || t.h.some(x => x < 0 || x > MAX)) good = 'a ' + kind + ' lost a stone, found one, or built a cairn too tall';
              else if (asc(t.who).join() !== v.h.map((x, k) => k).join() || (v.fixed || []).some(c => t.h[t.who.indexOf(c)] !== v.h[c])) good = 'a ' + kind + ' lost a plate or changed a finished cairn';
              else if (t.trail.length !== trailBefore + 1 || !t.undo() || state() !== before || t.trail.length !== trailBefore) good = 'a ' + kind + ' of ' + moved + ' is not put back whole';
              else if (!t.apply(kind, args[0], args[1], args[2]).ok || !t.apply(back[0], back[1], back[2], back[3]).ok || state() !== before) good = 'the opposite of a ' + kind + ' does not put it back';
              else if (!t.apply(kind, args[0], args[1], args[2]).ok) good = 'a ' + kind + ' could not be made again';
              else { made += 3; first = first || [kind].concat(args); }
            }
          }
          ok(!good && t.mistakes === 0 && !t.solved, tag + ': a run of free moves broke a rule: ' + good);
          ok(made >= 6 && !!first === moves.length > 0, tag + ': a run of free moves found almost nothing it was allowed to do (' + made + ')');
          for (let g = 0; g < 400 && t.undo(); g++);
          ok(state() === start && t.trail.length === 0 && !t.undo(), tag + ': putting back every move does not lead back to the start');
          if (first) t.apply(first[0], first[1], first[2], first[3]);
          const touched = !first || (state() !== start && t.trail.length === 1);
          t.reset();
          ok(touched && state() === start && t.tiles.length === 0 && t.trail.length === 0 && t.mistakes === 0, tag + ': starting again does not set the cairns out as they began');
          freeMoves += made;
        })();

        /* the dens whose problem changes with the level */
        if (den.id === 'stack4' || (elder && bi === 2)) ok((level <= 1) === (v.goal === 'level') && (level > 1) === (v.goal === 'number' && v.find.what === 'mean'), tag + ': fair shares are levelled at levels 1 and 2, and named as a number from level 3');
        if (elder && bi === 1) {
          ok(v.goal === 'number' && v.find.what === 'median' && s[n - 1] >= 2 * s[n - 2] && s[n - 1] - s[n - 2] >= 4, tag + ': the second trial asks for the middle of a row with one cairn far taller than the rest');
        }
        if (elder && bi === 2) {
          const before = den.beats[1].variants[level], mid = middleOf(asc(before.h));
          ok(same(v.h, asc(before.h)) && same(v.names, before.names), tag + ': the last trial is not the same cairns as the second, standing in order');
          ok(all / n > mid && v.tail && holds(v.tail, mid) && /tall cairn/.test(v.tail), tag + ': the last trial does not set the fair share against the middle one of the trial before');
        }

        /* the words */
        const ask = text(v.ask || beat.ask, v), hint = text(v.hint1 || beat.hint1, v), rune = text(beat.rune, v), after = H.cairnAfter(v), go = H.cairnGo(v);
        ok(sentence(ask, 40, 230), tag + ': what is asked is missing, too long or not plain (' + (ask && ask.length) + ')');
        ok(sentence(hint, 40, 160) && /\{name\}/.test(hint), tag + ': the hint is missing, too long, not plain, or not the hatchling\'s (' + (hint && hint.length) + ')');
        ok(plain(rune, 30) && rune.length >= 7 && /[?=]/.test(rune) && rune.indexOf('{name}') < 0, tag + ': the rune is missing, too long or not plain (' + rune + ')');
        ok(sentence(after, 20, 200), tag + ': what is said after is missing, too long or not plain (' + (after && after.length) + ')');
        ok(go === (v.goal === 'graph' ? 'That is the graph' : (v.goal === 'level' ? 'They are level' : 'That is my answer')), tag + ': the commit button is worded wrongly');
        const fresh = new M(v), tips = [H.cairnTip(fresh), H.cairnTip(clean.m)];
        if (v.tiles) { fresh.apply('tile', v.tiles[0]); tips.push(H.cairnTip(fresh)); }
        ok(tips.every(t => sentence(t, 15, 110)) && new Set(tips).size === tips.length && (!v.words || !NAMED.test(tips.join(' '))), tag + ': the line under the den\'s name is missing, or does not change as the work goes on');
        const sight = new M(v).sight();
        ok(sight.show === H.cairnSight(v) && sentence(sight.text, 40, 190) && same(sight.plates, v.h) && sight.total === (v.clue && v.clue.meanOf ? sum(v.clue.meanOf.map(i => v.h[i])) : all), tag + ': dragon sight has the wrong numbers or nothing to say');
        if (v.words) ok(!NAMED.test(ask + ' ' + hint + ' ' + rune + ' ' + after + ' ' + sight.text), tag + ': the mean, the median or the range is named below level 4');
        else if (den.id === 'stack4' || den.id === 'stack5' || elder) ok(NAMED.test(ask), tag + ': levels 4 and 5 call the mean, the median and the range by their names');
        /* nothing asked gives its own answer away */
        if (v.goal === 'number') {
          ok(!holds(ask, answer) && !holds(hint, answer) && !holds(rune, answer), tag + ': what is asked, the hint or the rune holds the answer (' + H.cairnNum(answer) + ')');
          ok(holds(after, answer), tag + ': what is said after does not give the answer');
          ok(!holds(sight.text, answer) || answer === e || answer === n, tag + ': dragon sight gives the answer');
        }
        if (v.goal === 'level') ok(!holds(ask, all / n) && !holds(hint, all / n) && !holds(rune, all / n) && holds(after, all / n) && !holds(sight.text, all / n), tag + ': the fair share is given away, or never said');
        if (v.goal === 'graph') {
          ok(ask.indexOf('The tally: ') >= 0 && v.tally.every((t, i) => ask.indexOf(v.names[i] + ' ' + ((v.hide || []).indexOf(i) >= 0 ? '?' : t)) > 0), tag + ': what is asked does not read out the tally');
          ok(e === 1 ? /stands for 1\b/.test(ask) || !!v.fixed : holds(ask, e) && /stands for/.test(ask), tag + ': what is asked does not say what one stone stands for');
          if (v.clue) {
            const c = v.hide[0], shown = v.tally.filter((t, i) => i !== c).concat([e, n, n - 1, v.clue.all, v.clue.mean]);
            ok(shown.indexOf(v.tally[c]) >= 0 || (!holds(ask, v.tally[c]) && !holds(hint, v.tally[c]) && !holds(rune, v.tally[c])), tag + ': the hidden line of the tally is given away');
            ok(holds(ask, v.clue.all != null ? v.clue.all : (v.clue.mean != null ? v.clue.mean : n - 1)) && holds(after, v.tally[c]), tag + ': the clue is not asked with, or the hidden number is never said');
          }
        }
        if (v.unit) ok(ask.indexOf(v.unit) > 0 && (v.goal !== 'number' || after.indexOf(v.unit) > 0), tag + ': what the stones count goes unsaid');
        /* every refusal this problem can meet has something to say */
        const t = new M(v), tries = [['lift', 0, 0], ['lift', 0, 1], ['lift', 1, 0], ['take', 0], ['take', n - 1], ['back', 0], ['back', n - 1], ['swap', 0, 0], ['swap', 0, 1], ['tile', 1]];
        tries.forEach(mv => { const r = t.can(mv[0], mv[1], mv[2]); if (!r.ok && r.why !== 'none') ok(sentence(H.cairnRefused(r), 25, 150) && /Nothing changes\.$|first\.$/.test(H.cairnRefused(r)), tag + ': the refusal "' + r.why + '" has nothing to say'); });
      }));
    });

    /* worked examples: two sets for each den, one example for each beat, three pictures each, with other numbers
       than the den's own problems, and true by this file's own arithmetic */
    const named = den.id === 'stack4' || den.id === 'stack5' || den.id === 'stackElder';
    ok(Array.isArray(den.dreams) && Array.isArray(den.dreamsWords), den.id + ': a den needs worked examples for levels 4 and 5, and plainer ones for levels 1 to 3');
    [den.dreams, den.dreamsWords].forEach((dreams, wordsOnly) => {
      if (!Array.isArray(dreams)) return;
      ok(dreams.length === den.beats.length, den.id + ': one worked example for each beat');
      dreams.forEach((frames, k) => guarded(den.id + ' example ' + (k + 1) + (wordsOnly ? ' in plain words' : ''), () => {
        const tag = den.id + ' example ' + (k + 1) + (wordsOnly ? ' in plain words' : ''), first = frames[0].cairns, last = frames[frames.length - 1].cairns, e = first.each || 1;
        examples++;
        ok(frames.length === 3 && !first.op && first.done == null && last.done != null, tag + ': three pictures, ending with the answer');
        frames.forEach(f => {
          const p = f.cairns;
          ok(sentence(f.text, 25, 170), tag + ': a picture\'s words are too long or not plain (' + f.text.length + ')');
          ok(p && p.names.length === p.h.length && p.h.length >= 2 && p.h.length <= ROW && p.h.every(x => Number.isInteger(x) && x >= 0 && x <= MAX) && new Set(p.names).size === p.names.length, tag + ': a picture is not a row of cairns');
          ok(p.names.slice().sort().join() === first.names.slice().sort().join() && (p.each || 1) === e && same(p.tally || 0, first.tally || 0), tag + ': the cairns, the scale or the tally change between pictures');
          ok(p.h.concat(p.h.map(x => x * e), p.tally || [], [p.done, p.h.length]).some(x => typeof x === 'number' && x > 0 && holds(f.text, x)), tag + ': a picture\'s words name none of its numbers');
          if (wordsOnly) ok(!NAMED.test(f.text), tag + ': plain words name the mean, the median or the range');
          if (p.mark) ok(p.mark.every(i => Number.isInteger(i) && i >= 0 && i < p.h.length), tag + ': a picture picks out a cairn that is not there');
          ok(Object.keys(p).every(key => ['names', 'h', 'each', 'tally', 'spare', 'op', 'done', 'mark'].indexOf(key) >= 0), tag + ': a picture carries something the shape of a picture does not know');
        });
        if (!wordsOnly && named) ok(frames.some(f => NAMED.test(f.text)), tag + ': the example for levels 4 and 5 never names what it finds');
        if (!named) ok(wordsOnly ? e === (den.id === 'stack3' ? (k === 0 ? 5 : 2) : 1) : e > 1 && holds(frames[0].text, e), tag + ': the plain examples have the gentlest stones, and those for levels 4 and 5 have scaled ones, said in the first picture');

        /* true to the rules: a graph ends as its tally, stones that are moved are all still there, and cairns that swap keep their stones */
        const stones = p => sum(p.h) + (p.spare || 0), byName = p => JSON.stringify(p.names.map((nm, i) => [nm, p.h[i]]).sort());
        if (first.tally) {
          const gone = first.tally.indexOf(null);
          ok(last.h.every((x, i) => first.tally[i] == null || x * e === first.tally[i]), tag + ': the last picture does not match its tally');
          ok(gone < 0 ? last.done === 'the graph' : last.done === last.h[gone] * e && first.h[gone] !== last.h[gone], tag + ': the example does not end with the graph, or with the number of its hidden line');
        } else if (same(asc(first.h), asc(last.h))) {
          ok(frames.every(f => byName(f.cairns) === byName(first)), tag + ': a cairn changes height as it changes places');
          if (!same(first.h, last.h)) ok(same(last.h, asc(last.h)), tag + ': cairns that were moved do not end in order');
        } else ok(frames.every(f => stones(f.cairns) === stones(first)) && last.h.every(x => x === last.h[0]), tag + ': stones come or go while cairns are levelled, or the cairns do not end level');

        /* the answer each example gives, worked out here from its first picture */
        const ask = (what, more) => expected(Object.assign({ h: first.h, each: first.each, find: Object.assign({ what: what }, more || {}) }));
        const QUESTIONS = {
          stack1: [[null, null], [null, null]],
          stack2: [[() => ask('range'), () => ask('more', { a: [0, 1], b: [2] })], [() => ask('most'), () => ask('more', { a: [0], b: [1] })]],
          stack3: [[() => ask('more', { a: [1], b: [0] }), null], [() => ask('sum', { of: [1] }), null]],
          stack4: [[() => ask('mean'), () => ask('mean')], [() => ask('mean'), () => ask('mean')]],
          stack5: [[() => ask('median'), () => ask('range')], [() => ask('median'), () => ask('range')]],
          stackElder: [[null, () => ask('median'), () => ask('mean')], [null, () => ask('median'), () => ask('mean')]]
        };
        const q = QUESTIONS[den.id][wordsOnly][k], right = q ? q() : null;
        if (q) ok(String(last.done) === H.cairnNum(right) && frames[2].text.indexOf(H.cairnNum(right)) >= 0 && right > 0, tag + ': the example gives ' + last.done + ', and the answer is ' + H.cairnNum(right));
        else ok(!!first.tally, tag + ': an example with no number to find must be a graph to build');
        if (den.id === 'stackElder' && k === 0) {
          const gone = first.tally.indexOf(null), standing = first.tally.filter(x => x != null), said = frames.map(f => f.text).join(' ');
          ok(wordsOnly ? holds(said, sum(standing) + last.done) && /in all/.test(said) : (sum(standing) + last.done) % first.h.length === 0 && holds(said, (sum(standing) + last.done) / first.h.length), tag + ': the fallen cairn of the example does not follow from its clue');
          ok(gone === first.h.length - 1 && first.h[gone] === 0, tag + ': the fallen cairn of the example is not the last one, bare to begin with');
        }
        if (den.id === 'stack1' && k === 1 && !wordsOnly) ok(first.tally.indexOf(null) >= 0 && holds(frames[0].text, sum(first.tally.filter(x => x != null)) + last.done), tag + ': the example for levels 4 and 5 has no worn line found from the number in all');
        if (den.id === 'stackElder' && k === 2) ok(same(first.h, asc(dreams[1][0].cairns.h)) && first.h[first.h.length - 1] >= 2 * first.h[first.h.length - 2] && ask('mean') > ask('median'), tag + ': the last example is not the row of the one before, with its tall cairn');
        if (den.id === 'stack4' && !wordsOnly) ok(k === 0 ? Number.isInteger(ask('mean')) : !Number.isInteger(ask('mean')), tag + ': the examples for levels 4 and 5 show a mean that comes out whole, then one that ends in a half');

        /* other numbers than the problems it helps with: no problem of the den is made of the same numbers,
           and no scaled line of an example's tally is a line of a problem at the same scale, which would build that cairn for the child */
        const made = p => asc(p.tally ? p.tally.filter((x, i) => x != null && (p.hide || []).indexOf(i) < 0) : p.h);
        den.beats.forEach(beat => beat.variants.forEach((v, level) => {
          ok(!!v.tally !== !!first.tally || !same(made(v), made(first)), tag + ': it is one of the den\'s own problems (level ' + (level + 1) + ')');
          if (first.tally && v.tally && e > 1 && per(v) === e) ok(!first.tally.some(x => x != null && v.tally.indexOf(x) >= 0), tag + ': a line of its tally is a line of a problem at the same scale (level ' + (level + 1) + ')');
        }));
      }));
    });
    /* the example a child is shown is the one that suits the words of their level */
    den.beats.forEach((beat, bi) => beat.variants.forEach((v, level) => {
      const frames = ((v.words && den.dreamsWords) || den.dreams || [])[bi];
      ok(!!frames && (!v.words || !frames.some(f => NAMED.test(f.text))) && (frames === (den.dreamsWords || [])[bi]) === (level <= 2), den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1) + ': the example shown does not suit the level');
    }));
  });

  /* the isle's own entry, for the journal and the Elders' words */
  const isle = H.ISLE_TEXT[8];
  ok(!!isle && isle.name === 'Cairn Moor' && isle.power === 'Stack' && sentence(isle.line + '.', 20, 70) && !/[.?!]$/.test(isle.line) && isle.did === 'stacked', 'the journal does not know Cairn Moor');
  /* the fields every isle's own data file gives: the first isles are set out in dens.js, and whatever else is said of an isle is added elsewhere */
  ok(['name', 'power', 'line', 'did'].every(k => typeof isle[k] === 'string' && isle[k].length > 3 && typeof H.ISLE_TEXT[0][k] === 'string'), 'the entry for Cairn Moor has not the fields the other isles have');
  ok(sentence(isle.line + ', with the ' + isle.power + ' power.', 40, 90) && /^[a-z]+( [a-z]+)?$/.test(isle.did), 'the journal line or the word for what was done will not read well where the game uses them');
});

// ---------- nothing in the three new files holds an em dash ----------
['js/cairn.js', 'js/moor.js', 'test/check_moor.js'].forEach(f => ok(fs.readFileSync(path.join(dir, f), 'utf8').indexOf(LONG) < 0, f + ' holds an em dash'));

console.log('Cairn Moor: 6 dens, ' + variants + ' variants, each solved with legal moves only and no miss | ' + wrongTried + ' plausible wrong answers missed for the right reason and mended | ' +
  movesMade + ' moves in all, at most ' + mostMoves + ' for one | ' + freeMoves + ' free moves tried and put back | ' + examples + ' worked examples true to their numbers | tallest cairn ' + tallestSeen + ' of ' + MAX + ' stones, widest row ' + widestSeen + ' of ' + ROW + ' cairns | ' +
  (fails ? fails + ' CHECKS FAILED' : 'all moor checks passed') + (unloaded.length ? ' (left to check_logic.js: ' + unloaded.map(f => 'js/' + f).join(', ') + ' did not load)' : ''));
process.exit(fails ? 1 : 0);
