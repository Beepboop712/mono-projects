// Checks Patchwork Downs, the isle of the Sow power, without a browser: the rules of a plot (js/plot.js) and the
// six fields that use them (js/downs.js). Every variant is sown by legal moves alone, with no miss. Every
// sowing a child could try first is judged twice, by the rules and by this file's own reckoning, and the two
// must agree. Plausible wrong plots must be missed for the right reason and then put right without starting
// again. Each field's numbers must force what the field is there to teach.
// It prints what failed, if anything did (the first 40 at most), then one summary line, and ends with code 1 if
// anything failed.
//   node hatchling/test/check_downs.js
'use strict';
const path = require('path'), fs = require('fs');
const dir = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const SHOWN = 40;
let fails = 0;
const ok = (cond, msg) => { if (!cond && ++fails <= SHOWN) console.log('FAIL: ' + msg); };

// ---------- the scripts check_logic.js loads, and then the two that are checked here ----------
// The list is read out of check_logic.js itself, so that the two checks cannot drift apart while the game grows. Should
// that file ever load its scripts some other way, the list falls back to what it was when this check was written.
// The two files checked here are loaded last, so nothing in them can stop another script from loading. A script of
// another isle that does not load is no fault of these two: it is named in the summary line and left to
// check_logic.js, which cannot run without it. This check fails for it only if the Downs cannot be checked at all.
const BUILT_IN = ['util.js', 'frac.js', 'ring.js', 'ratio.js', 'balance.js', 'dens.js', 'wood.js', 'sand.js', 'jungle.js', 'terrain.js', 'music.js', 'shop.js', 'folk.js', 'cloud.js', 'ending.js', 'replay.js'];
const MINE = ['plot.js', 'downs.js'], skipped = [];
function scriptsOfCheckLogic() {
  for (const file of [path.join(dir, 'test', 'check_logic.js'), path.join(__dirname, 'check_logic.js')]) {
    try {
      const src = fs.readFileSync(file, 'utf8'), lists = /\[([^\]]*)\]\s*\.forEach\(\s*\(?\s*\w+\s*\)?\s*=>\s*require\(/g, names = [];
      let m;
      while ((m = lists.exec(src))) (m[1].match(/['"][^'"]+\.js['"]/g) || []).forEach(s => { if (names.indexOf(s.slice(1, -1)) < 0) names.push(s.slice(1, -1)); });
      if (names.length) return names;
    } catch (e) { /* no such file: try the next */ }
  }
  return BUILT_IN;
}
scriptsOfCheckLogic().filter(f => MINE.indexOf(f) < 0).forEach(f => { try { require(path.join(dir, 'js', f)); } catch (e) { skipped.push(f); } });
MINE.forEach(f => { try { require(path.join(dir, 'js', f)); } catch (e) { ok(false, 'js/' + f + ' did not load: ' + String(e.message).split('\n')[0]); } });
const H = globalThis.H || {};
const sayAndEnd = line => {
  const note = skipped.length ? ' (' + skipped.map(f => 'js/' + f).join(', ') + ' did not load, which is left to check_logic.js)' : '';
  console.log(line + ': ' + (fails ? fails + ' FAILED' + (fails > SHOWN ? ', of which the first ' + SHOWN + ' are shown' : '') : 'all Downs checks passed') + note);
  process.exit(fails ? 1 : 0);
};
if (!H.PlotModel || !H.DENS || !H.densOn || !H.LEVELS || !H.ISLE_TEXT || !H.densOn(7).length) {
  ok(false, 'the rules of a plot, the fields of the Downs, or the dens they are added to did not load');
  sayAndEnd('Patchwork Downs: nothing could be checked');
}

const DASH = String.fromCharCode(8212), MAX = 12, RECTS = 3;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const words = (t, v) => typeof t === 'function' ? t(v) : t;
const num = n => H.plotNum(n);
const numbersIn = t => t.match(/\d+[½¼¾]?|[½¼¾]/g) || [];                 // every number written in some words
const says = (t, n) => numbersIn(t).indexOf(num(n)) >= 0;
const count = { variants: 0, rects: 0, tiles: 0, wrong: 0, judged: 0, plays: 0, frames: 0 }, solving = { rects: 0, tiles: 0 };

// ---------- this file's own reckoning, which shares no code with plot.js ----------
// Every length some tiles can add up to, with the fewest tiles that make it. Lengths are kept in half beds.
function sums(tiles) {
  const best = new Map([[0, []]]);
  for (let t = 1; t <= 2 * MAX; t++) for (const tile of tiles) {
    const from = best.get(t - Math.round(tile * 2));
    if (from && (!best.has(t) || from.length + 1 < best.get(t).length)) best.set(t, from.concat(tile));
  }
  best.delete(0);
  return best;
}
const tilesFor = (tiles, len) => sums(tiles).get(Math.round(len * 2)) || null;
const reach = tiles => [...sums(tiles).keys()].sort((a, b) => a - b).map(k => k / 2);
const bedsOf = (v, w, h) => v.tri ? w * h / 2 : w * h, fenceOf = (w, h) => 2 * (w + h);
function keepsRule(rule, w, h) {
  if (!rule) return true;
  if (rule === 'square') return w === h;
  if (rule.longer != null) return Math.abs(w - h) === rule.longer;
  if (rule.times != null) return Math.max(w, h) === rule.times * Math.min(w, h);
  return false;
}
// The sides a child could set where nothing is marked: whatever the tiles make, but for a side that is laid out.
function sides(v) { const r = reach(v.tiles), set = v.set || {}; return { ws: set.w != null ? [set.w] : r, hs: set.h != null ? [set.h] : r }; }
const memo = new Map();
function mostBeds(v) {
  if (!memo.has(v)) {
    let best = 0;
    const c = sides(v);
    for (const w of c.ws) for (const h of c.hs) if (w <= v.field[0] && h <= v.field[1] && fenceOf(w, h) === v.fence && keepsRule(v.rule, w, h)) best = Math.max(best, bedsOf(v, w, h));
    memo.set(v, best);
  }
  return memo.get(v);
}
// What should come of sowing w by h where nothing is marked: 'ok', or the reason for the miss.
function judgeMeasure(v, w, h) {
  if (w > v.field[0] || h > v.field[1]) return 'wall';
  if (v.area != null && bedsOf(v, w, h) !== v.area) return 'beds';
  if (v.fence != null && fenceOf(w, h) !== v.fence) return 'fence';
  if (!keepsRule(v.rule, w, h)) return 'rule';
  if (v.most && bedsOf(v, w, h) < mostBeds(v)) return 'more';
  return 'ok';
}
function answers(v) { const c = sides(v), out = []; for (const w of c.ws) for (const h of c.hs) if (judgeMeasure(v, w, h) === 'ok') out.push([w, h]); return out; }
// The same plots with their sides put in order, so that a plot and the same plot turned count once.
const unturned = list => [...new Set(list.map(a => Math.min(a[0], a[1]) + 'x' + Math.max(a[0], a[1])))];
function judgeSize(w, h, tw, th) {
  const across = w > tw ? 'wide' : (w < tw ? 'narrow' : ''), up = h > th ? 'tall' : (h < th ? 'short' : '');
  return across || up ? { why: across || up, also: across && up ? up : '' } : { why: 'ok' };
}

// Ground as a square of cells, each a bed or half a bed wide.
class Patch {
  constructor(unit, cells) { this.u = unit; this.n = Math.round(MAX / unit); this.c = cells ? Uint8Array.from(cells) : new Uint8Array(this.n * this.n); }
  static of(rects, unit) { const p = new Patch(unit); rects.forEach(r => p.paint(p.q(r[0]), p.q(r[1]), p.q(r[2]), p.q(r[3]), 1)); return p; }
  q(len) { return Math.round(len / this.u); }
  copy() { return new Patch(this.u, this.c); }
  paint(x, y, w, h, val) { for (let j = y; j < y + h && j < this.n; j++) for (let i = x; i < x + w && i < this.n; i++) this.c[j * this.n + i] = val; return this; }
  has(x, y) { return x >= 0 && y >= 0 && x < this.n && y < this.n && this.c[y * this.n + x] === 1; }
  covers(x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (!this.has(i, j)) return false; return true; }
  touches(x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (this.has(i, j)) return true; return false; }
  size() { let k = 0; for (let i = 0; i < this.c.length; i++) k += this.c[i]; return k; }
  beds() { return this.size() * this.u * this.u; }
  corner() { for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) if (this.c[j * this.n + i]) return [i, j]; return null; }
  box() {
    let x0 = this.n, y0 = this.n, x1 = -1, y1 = -1;
    for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) if (this.c[j * this.n + i]) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
    return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  }
  isRect() { const b = this.box(); return !!b && b[2] * b[3] === this.size(); }
}
// Can this ground be cut into k rectangles or fewer? Whatever the cut, its lowest left cell is the corner of one of them.
function canCut(p, k) {
  if (!p.size()) return true;
  if (k < 1) return false;
  if (p.isRect()) return true;
  if (k < 2) return false;
  const [cx, cy] = p.corner();
  for (let w = 1; p.has(cx + w - 1, cy); w++) for (let h = 1; p.covers(cx, cy + h - 1, w, 1); h++) if (canCut(p.copy().paint(cx, cy, w, h, 0), k - 1)) return true;
  return false;
}
function fewestCuts(p) { for (let k = 1; k <= RECTS; k++) if (canCut(p, k)) return k; return RECTS + 1; }
// Every way of cutting it into k rectangles or fewer, each rectangle as [x, y, across, up] in beds, in the order they would be sown.
function waysToCut(p, k) {
  if (!p.size()) return [[]];
  if (k < 1) return [];
  const [cx, cy] = p.corner(), out = [];
  if (k === 1) { const b = p.box(); return p.isRect() ? [[[b[0] * p.u, b[1] * p.u, b[2] * p.u, b[3] * p.u]]] : []; }
  for (let w = 1; p.has(cx + w - 1, cy); w++) for (let h = 1; p.covers(cx, cy + h - 1, w, 1); h++) {
    waysToCut(p.copy().paint(cx, cy, w, h, 0), k - 1).forEach(rest => out.push([[cx * p.u, cy * p.u, w * p.u, h * p.u]].concat(rest)));
  }
  return out;
}
const lengthsOf = v => [].concat(...(v.plot || []), v.take || [], v.set ? Object.values(v.set) : [], v.ref || []);
const unitOf = v => v.tiles.concat(lengthsOf(v)).every(Number.isInteger) ? 1 : 0.5;
// What is left of a marked plot, and what is green, as this file sees a game in progress.
function stateOf(m) {
  const v = m.v, u = unitOf(v), rest = Patch.of(v.plot, u), sown = new Patch(u);
  m.sown.forEach(r => { rest.paint(rest.q(r.x), rest.q(r.y), rest.q(r.w), rest.q(r.h), 0); sown.paint(sown.q(r.x), sown.q(r.y), sown.q(r.w), sown.q(r.h), 1); });
  return { rest, sown, n: m.sown.length };
}
// What should come of sowing the outline as it stands: { why: 'ok' } or the reason for the miss, by this file's own reckoning.
function expected(m) {
  const v = m.v, w = m.w, h = m.h, at = m.at;
  const over = (at[0] + w > v.field[0] ? 1 : 0) + (at[1] + h > v.field[1] ? 2 : 0);
  if (over) return { why: 'wall', over: ['', 'across', 'up', 'both'][over] };
  if (!v.plot) return { why: judgeMeasure(v, w, h) };
  if (v.take) { const t = m.sown.length ? v.take : v.plot[0]; return judgeSize(w, h, t[2], t[3]); }
  if (v.plot.length === 1) return judgeSize(w, h, v.plot[0][2], v.plot[0][3]);
  const st = stateOf(m), p = st.rest, x = p.q(at[0]), y = p.q(at[1]), cw = p.q(w), ch = p.q(h);
  if (st.sown.touches(x, y, cw, ch)) return { why: 'sown' };
  if (!p.covers(x, y, cw, ch)) return { why: !p.covers(x, y, cw, 1) ? 'wide' : (!p.covers(x, y, 1, ch) ? 'tall' : 'out'), also: '' };
  const after = p.copy().paint(x, y, cw, ch, 0);
  if (!after.size()) return { why: 'ok' };
  const spare = RECTS - st.n - 1;
  if (spare < 1) { const b = p.box(); return judgeSize(cw, ch, b[2], b[3]); }
  return { why: canCut(after, spare) ? 'ok' : 'small' };
}
const agrees = (res, exp) => exp.why === 'ok' ? res.ok === true && !res.miss
  : res.ok === false && res.miss === true && res.why === exp.why && (exp.also === undefined || (res.also || '') === exp.also) && (exp.over === undefined || res.over === exp.over);

// ---------- playing by legal moves only ----------
const snap = m => ({ w: m.w, h: m.h, sw: m.sum.w.slice(), sh: m.sum.h.slice(), at: m.at.slice(), sown: m.sown.map(r => [r.x, r.y, r.w, r.h, !!r.take]), taking: m.taking, done: m.done, mistakes: m.mistakes });
function setSide(m, side, len) {
  if (m.fixed === side) return m[side] === len;
  while (m.sum[side].length) if (!m.undo(side)) return false;
  const tiles = tilesFor(m.v.tiles, len);
  if (!tiles) return false;
  for (const t of tiles) { if (!m.add(side, t).ok) return false; count.tiles++; }
  return m[side] === len;
}
const sowRect = (m, w, h) => setSide(m, 'w', w) && setSide(m, 'h', h) ? m.sow() : null;
// The rectangles still to be sown to finish a game from where it stands, worked out here.
function planFrom(m) {
  const v = m.v;
  if (!v.plot) return answers(v).slice(0, 1).map(a => ({ at: [0, 0], w: a[0], h: a[1] }));
  if (v.take) return [{ at: v.plot[0].slice(0, 2), w: v.plot[0][2], h: v.plot[0][3] }, { at: v.take.slice(0, 2), w: v.take[2], h: v.take[3] }].slice(m.sown.length);
  if (v.plot.length === 1) return m.sown.length ? [] : [{ at: v.plot[0].slice(0, 2), w: v.plot[0][2], h: v.plot[0][3] }];
  const rest = stateOf(m).rest;
  for (let k = 1; k <= RECTS - m.sown.length; k++) { const ways = waysToCut(rest, k); if (ways.length) return ways[0].map(r => ({ at: [r[0], r[1]], w: r[2], h: r[3] })); }
  return null;
}
// Finish a game from where it stands. Returns what went wrong, or nothing.
function finish(m) {
  const plan = planFrom(m);
  if (!plan || (!plan.length && !m.done)) return 'there is no way to finish';
  for (const p of plan) {
    if (!same(m.at, p.at)) return 'the post stands at ' + m.at + ', and the next rectangle begins at ' + p.at;
    const res = sowRect(m, p.w, p.h);
    if (!res || !res.ok) return 'a rectangle ' + p.w + ' by ' + p.h + ' was not sown' + (res ? ': ' + res.why : ': its sides could not be set');
    count.rects++;
  }
  return m.done ? null : 'the problem is not done';
}
// Is a finished game really what its variant asks for? Returns what is wrong, or nothing.
function flaw(v, m) {
  const s = m.sown;
  if (!m.done || !s.length) return 'nothing is sown';
  if (s.some(r => r.x < 0 || r.y < 0 || r.x + r.w > v.field[0] || r.y + r.h > v.field[1])) return 'something is sown outside the wall';
  if (!v.plot) {
    if (s.length !== 1 || s[0].x || s[0].y || judgeMeasure(v, s[0].w, s[0].h) !== 'ok') return 'the plot sown is not what is asked';
    if (v.area != null && m.beds() !== v.area) return 'the beds are not counted right';
    return null;
  }
  if (v.take) return s.length === 2 && same([s[0].x, s[0].y, s[0].w, s[0].h], v.plot[0]) && !s[0].take && same([s[1].x, s[1].y, s[1].w, s[1].h], v.take) && s[1].take &&
    m.beds() === v.plot[0][2] * v.plot[0][3] - v.take[2] * v.take[3] ? null : 'the whole and the pond are not what was sown and taken';
  const u = unitOf(v), want = Patch.of(v.plot, u), got = Patch.of(s.map(r => [r.x, r.y, r.w, r.h]), u), green = s.reduce((a, r) => a + r.w * r.h, 0);
  if (s.length > RECTS || !same([...want.c], [...got.c]) || green !== want.beds()) return 'the rectangles sown do not cover the plot exactly, each bed once';
  return m.beds() === (v.tri ? want.beds() / 2 : want.beds()) ? null : 'the beds are not counted right';
}

// ---------- words ----------
function plain(t, least, most, what, tag, ends) {
  ok(typeof t === 'string' && t.length >= least && t.length <= most && t.indexOf(DASH) < 0 && !/undefined|NaN|null|\[object|\s\s|^\s|\s$/.test(t) && (!ends || /[.?]$/.test(t)),
    tag + ': ' + what + ' is not plain words (' + (t && t.length) + '): ' + t);
}
const textOf = (v, beat, key) => words(v[key] || beat[key], v);

// ---------- the rules of a plot ----------
(function () {
  const M = H.PlotModel;
  ok(H.PLOT.MAX === MAX && H.PLOT.RECTS === RECTS, 'a side is 12 beds at most, and a plot with a bend is sown in 3 rectangles at most');
  ok(num(12) === '12' && num(2.5) === '2½' && num(0.5) === '½' && num(6.25) === '6¼' && num(8.75) === '8¾' && H.plotBeds(1) === '1 bed' && H.plotBeds(0.5) === 'half a bed' && H.plotBeds(7.5) === '7½ beds', 'numbers and beds are written plainly');
  ok(same(H.plotTiles([1, 2, 5], 9), [5, 2, 2]) && same(H.plotTiles([0.5, 1, 2, 5], 9.5), [5, 2, 2, 0.5]) && H.plotTiles([2, 5], 3) === null && H.plotTiles([1, 2], 0) === null && H.plotTiles([1, 2], 2.25) === null, 'the fewest tiles for a length are found, biggest first, and none where there is no sum');
  ok(same(H.plotReach([5, 10]), [5, 10]) && H.plotReach([0.5, 1, 2, 5]).length === 24 && same(H.plotReach([1, 2, 5]), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]), 'the tiles reach every length up to 12, and no further');
  ok(H.plotSum([]) === '' && H.plotSum([5]) === '5' && H.plotSum([5, 2, 0.5]) === '5 + 2 + ½ = 7½', 'a side is written as the sum it was added up from');

  // a plot asked for by its beds, with one side laid out
  let v = { field: [12, 12], tiles: [1, 2, 5], area: 24, set: { w: 6 } }, m = new M(v), r, was;
  ok(m.w === 6 && m.h === 0 && m.fixed === 'w' && !m.ready() && same(m.at, [0, 0]) && !m.done && m.mistakes === 0 && m.sown.length === 0, 'a plot starts unsown, with the side that is laid out and nothing else');
  was = snap(m);
  r = m.add('w', 1); ok(!r.ok && r.why === 'fixed' && r.side === 'w' && same(snap(m), was), 'a side that is laid out cannot be changed, and trying is not a miss');
  ok(m.add('h', 3).why === 'none' && m.add('x', 1).why === 'none' && m.can('h', 7).why === 'none' && !m.undo('w') && !m.undo('h') && !m.clear() && same(snap(m), was), 'a number not on offer, a side that is neither across nor up, and taking back from nothing are refused');
  r = m.sow(); ok(!r.ok && !r.miss && r.why === 'unset' && r.side === 'h' && same(snap(m), was), 'sowing with a side missing is refused, and is not a miss');
  ok(m.can('h', 5).ok && m.can('h', 5).len === 5 && m.h === 0, 'asking whether a number can be added changes nothing');
  ok(m.add('h', 5).ok && m.add('h', 5).ok && m.h === 10 && m.ready(), 'numbers add up along a side');
  r = m.add('h', 5); ok(!r.ok && r.why === 'long' && r.max === 12 && m.h === 10 && m.mistakes === 0, 'a side longer than 12 beds is refused, and is not a miss');
  was = snap(m); r = m.sow();
  ok(!r.ok && r.miss && r.why === 'beds' && r.dir === 'many' && r.beds === 60 && r.need === 24 && r.set === 'w' && m.mistakes === 1 && same(snap(m), Object.assign(was, { mistakes: 1 })), 'too many beds is a miss: it is counted, nothing is sown, and the outline stays as it was set');
  ok(/60 beds/.test(H.plotMiss(r)) && /should hold 24/.test(H.plotMiss(r)) && /too many/.test(H.plotMiss(r)) && /shorter\.$/.test(H.plotMiss(r)), 'the miss says how many beds there were, how many there should be, and which way to change the plot');
  ok(m.undo('h') && m.h === 5 && m.undo('h') && m.h === 0 && !m.undo('h') && m.mistakes === 1, 'numbers come back off a side one at a time, for nothing');
  m.add('h', 2); r = m.sow(); ok(r.miss && r.why === 'beds' && r.dir === 'few' && r.beds === 12 && /taller\.$/.test(H.plotMiss(r)) && m.mistakes === 2, 'too few beds is a miss as well, and says to make the plot taller');
  m.add('h', 2); r = m.sow();
  ok(r.ok && r.done && !r.miss && same(r.rect, { x: 0, y: 0, w: 6, h: 4, take: false }) && m.done && m.beds() === 24 && m.mistakes === 2, 'the right plot is sown, and the problem is done');
  ok(m.add('h', 1).why === 'done' && m.can('h', 1).why === 'done' && m.sow().why === 'done' && !m.sow().miss && !m.undo('h') && !m.clear() && !m.reset() && !m.ready() && m.mistakes === 2 && m.sown.length === 1, 'once it is done, nothing more changes and nothing more is counted');
  ok(H.plotAfter(m) === '4 rows of 6 beds hold 24 beds: 24 ÷ 6 = 4.' && H.plotTip(m) === 'The plot is sown.', 'what is said after shows the sharing');

  // beds and a fence together, and starting again
  v = { field: [12, 12], tiles: [1, 2, 5, 10], area: 12, fence: 14 }; m = new M(v);
  m.add('w', 5); m.add('w', 1); m.add('h', 2); r = m.sow();
  ok(r.miss && r.why === 'fence' && r.dir === 'long' && r.fence === 16 && r.need === 14 && r.bedsOk === true && /^The beds are right, but the fence/.test(H.plotMiss(r)), 'the right beds with the wrong fence is a miss, and says so');
  ok(m.clear() && m.w === 0 && m.h === 0 && !m.clear(), 'both sides can be cleared at once');
  m.add('w', 5); m.add('h', 2); r = m.sow();
  ok(r.miss && r.why === 'beds' && r.dir === 'few' && r.fenceOk === true && /^The fence is right, but/.test(H.plotMiss(r)) && m.mistakes === 2, 'the right fence with the wrong beds is a miss, and says so');
  m.undo('w'); m.add('w', 2); m.add('w', 2); m.undo('h'); m.add('h', 1); r = m.sow();
  ok(r.miss && r.why === 'beds' && r.fenceOk === false && m.mistakes === 3, 'with both wrong, the beds are named first');
  ok(m.reset() && m.w === 0 && m.h === 0 && m.sown.length === 0 && m.mistakes === 3, 'starting again keeps the misses');
  m.add('w', 2); m.add('w', 2); m.add('h', 2); m.add('h', 1); r = m.sow();
  ok(r.ok && r.done && H.plotAfter(m) === '3 rows of 4 hold 12 beds, and the fence is 4 + 3 + 4 + 3 = 14. Both are right.', 'a plot with the beds and the fence asked for is sown either way round');

  // a rule, the biggest plot, three corners, and the wall
  m = new M({ field: [12, 12], tiles: [1, 2, 5], fence: 24, rule: 'square' });
  m.add('w', 5); m.add('w', 2); m.add('h', 5); r = m.sow();
  ok(r.miss && r.why === 'rule' && r.fenceOk === true && /^The fence is right, but a square/.test(H.plotMiss(r)), 'the right fence round a plot that is not a square is a miss');
  m.undo('w'); m.add('w', 1); m.add('h', 1); ok(m.sow().done, 'the square is sown');
  ok(H.plotKeeps({ longer: 2 }, 8, 6) && H.plotKeeps({ longer: 2 }, 6, 8) && !H.plotKeeps({ longer: 2 }, 7, 7) && H.plotKeeps({ times: 3 }, 4, 12) && H.plotKeeps({ times: 3 }, 12, 4) && !H.plotKeeps({ times: 3 }, 12, 6) && H.plotKeeps(undefined, 1, 9), 'a rule holds whichever side is the long one');
  v = { field: [12, 12], tiles: [1, 2, 5], fence: 14, most: true }; m = new M(v);
  ok(H.plotBest(v) === 12 && H.plotBest({ field: [12, 12], tiles: [0.5, 1, 2, 5], fence: 14, most: true }) === 12.25 && H.plotBest({ field: [12, 3], tiles: [0.5, 1, 2, 5], fence: 14, most: true }) === 12, 'the most beds a fence goes round depends on the tiles and on the wall');
  m.add('w', 5); m.add('h', 2); r = m.sow();
  ok(r.miss && r.why === 'more' && r.beds === 10 && /more alike\.$/.test(H.plotMiss(r)), 'a plot with the right fence that is not the biggest is a miss');
  m.undo('w'); m.add('w', 2); m.add('w', 2); m.add('h', 1); ok(m.sow().done && /^This plot holds 4 × 3 = 12 beds\./.test(H.plotAfter(m)), 'with whole beds the biggest plot for a fence of 14 is 4 by 3');
  m = new M({ field: [12, 12], tiles: [1, 2, 5], area: 12, set: { w: 6 }, tri: true });
  m.add('h', 2); r = m.sow(); ok(r.miss && r.why === 'beds' && r.dir === 'few' && r.beds === 6, 'a plot with three corners holds half the beds of its rectangle');
  m.add('h', 2); ok(m.sow().done && m.beds() === 12 && /half of it: 12 beds\.$/.test(H.plotAfter(m)), 'so it must be twice as tall');
  m = new M({ field: [6, 4], tiles: [1, 2, 5], area: 12 });
  m.add('w', 5); m.add('w', 2); m.add('h', 1); r = m.sow(); ok(r.miss && r.why === 'wall' && r.over === 'across' && /on the right/.test(H.plotMiss(r)), 'a plot that runs over the wall on the right is a miss');
  m.clear(); m.add('w', 2); m.add('h', 5); r = m.sow(); ok(r.miss && r.why === 'wall' && r.over === 'up' && /at the top/.test(H.plotMiss(r)), 'and so is one that runs over the wall at the top');
  m.add('w', 5); r = m.sow(); ok(r.miss && r.why === 'wall' && r.over === 'both' && m.mistakes === 3 && m.sown.length === 0, 'or over both');

  // a marked plot, and one with three corners
  v = { field: [12, 12], tiles: [1, 2, 5], plot: [[2, 1, 7, 4]], show: [0, 3] }; m = new M(v);
  ok(same(m.at, [2, 1]) && same(H.plotSides(v).map(s => s.way + s.len + ':' + s.text), ['right7:7', 'up4:', 'left7:', 'down4:4']), 'the post stands at the corner of a marked plot, and its sides are given in order with their numbers');
  m.add('w', 5); m.add('h', 5); r = m.sow(); ok(r.miss && r.why === 'narrow' && r.also === 'tall' && r.what === 'plot' && H.plotMiss(r) === 'Too narrow, and too tall. The plot goes further across than 5, and does not go as far up as 5.', 'an outline that is out both ways says both');
  m.add('w', 2); r = m.sow(); ok(r.miss && r.why === 'tall' && r.also === '' && m.mistakes === 2, 'and one that is out one way says that');
  m.undo('h'); m.add('h', 2); m.add('h', 2); ok(m.sow().done && H.plotAfter(m) === '4 rows of 7 beds: 4 × 7 = 28. The plot holds 28 beds.', 'the outline that covers the plot is sown');
  v = { field: [12, 12], tiles: [1, 2, 5], plot: [[0, 0, 6, 4]], show: [0, 2], tri: true };
  ok(same(H.plotSides(v).map(s => s.way + s.len + ':' + s.text), ['right6:6', 'slant0:', 'down4:4']) && H.plotSides({ plot: [[0, 0, 6, 4]], hide: true }).length === 0, 'a plot with three corners has three sides, and a plot told in words has none to draw');
  m = new M(v); m.add('w', 5); m.add('w', 1); m.add('h', 2); m.add('h', 2); ok(m.sow().done && m.beds() === 12, 'a marked plot with three corners is covered by its rectangle, and holds half of it');

  // a plot with a bend: any cut into three rectangles or fewer, but no overlap, no ground outside, and no piece too small
  v = { field: [12, 12], tiles: [1, 2, 5], plot: [[4, 0, 6, 3], [0, 3, 10, 4]], show: [] };
  ok(H.plotFewest(v.plot) === 2 && H.plotArea(v.plot) === 58 && H.plotFewest([[0, 0, 5, 5]]) === 1 && H.plotFewest([[0, 0, 12, 3], [0, 3, 8, 3], [0, 6, 4, 3]]) === 3 && H.plotFewest([[0, 0, 12, 2], [0, 2, 9, 2], [0, 4, 6, 2], [0, 6, 3, 2]]) === 4, 'the fewest rectangles a plot can be cut into');
  ok(same(H.plotOutline(v.plot).map(s => s.way + s.len), ['right6', 'up7', 'left10', 'down4', 'right4', 'down3']), 'the sides of a plot with a bend run round it from its lowest corner');
  m = new M(v);
  ok(same(m.at, [4, 0]), 'the post stands at the lowest corner of the plot, though that is not its leftmost');
  m.add('w', 5); m.add('w', 2); m.add('h', 2); r = m.sow(); ok(r.miss && r.why === 'wide' && m.mistakes === 1, 'a piece that runs past the edge of the plot along the bottom is too wide');
  m.clear(); m.add('w', 1); m.add('h', 1); r = m.sow(); ok(r.miss && r.why === 'small' && r.most === 3 && /3 rectangles at most/.test(H.plotMiss(r)), 'a piece that leaves more than two rectangles can cover is too small');
  m.clear(); m.add('w', 5); m.add('w', 1); m.add('h', 5); m.add('h', 2); r = m.sow();
  ok(r.ok && !r.done && same(r.rect, { x: 4, y: 0, w: 6, h: 7, take: false }) && same(m.at, [0, 3]) && m.w === 0 && m.h === 0 && m.sum.w.length === 0 && m.beds() === 42 && H.plotPiece(r) === 'That piece is sown: 6 × 7 = 42 beds. The post has moved to the next corner.', 'a piece is sown, the sides are empty again, and the post moves to the lowest corner of what is left');
  m.add('w', 5); m.add('h', 2); m.add('h', 2); r = m.sow(); ok(r.miss && r.why === 'sown' && m.mistakes === 3 && m.sown.length === 1, 'a rectangle that lies over beds already sown is a miss');
  m.undo('w'); m.add('w', 2); m.add('w', 2); m.add('h', 1); r = m.sow(); ok(r.miss && r.why === 'tall', 'and so is one that runs past the top of the plot');
  m.undo('h'); m.undo('h'); r = m.sow(); ok(r.ok && !r.done && same(m.at, [0, 5]), 'a third rectangle is allowed: a piece that leaves one rectangle is sown');
  m.add('w', 2); m.add('h', 2); r = m.sow(); ok(r.miss && r.why === 'narrow' && r.also === '' && m.mistakes === 5, 'but the third must cover all that is left');
  m.add('w', 2); r = m.sow(); ok(r.ok && r.done && m.sown.length === 3 && m.beds() === 58 && H.plotAfter(m) === '6 × 7 = 42, 4 × 2 = 8 and 4 × 2 = 8. 42 + 8 + 8 = 58 beds in all.', 'and then the plot is done, and its beds are added up');
  m = new M({ field: [12, 12], tiles: [1, 2, 5], plot: [[0, 0, 8, 3], [0, 3, 3, 4]], show: [] });
  m.add('w', 5); m.add('w', 2); m.add('w', 1); m.add('h', 5); m.add('h', 2); r = m.sow(); ok(r.miss && r.why === 'out' && /where the plot bends/.test(H.plotMiss(r)), 'a rectangle round the whole of a plot with a bend covers ground outside it');
  m.reset(); ok(m.mistakes === 1 && m.sown.length === 0, 'starting a plot with a bend again keeps the misses');

  // a pond: the whole first, then the pond taken away
  v = { field: [12, 12], tiles: [1, 2, 5], plot: [[0, 0, 10, 8]], show: [0, 3], take: [3, 2, 4, 3] }; m = new M(v);
  m.add('w', 5); m.add('w', 5); m.add('h', 2); r = m.sow(); ok(r.miss && r.why === 'short' && r.what === 'whole' && /pond and all/.test(H.plotMiss(r)), 'a plot with a pond is sown whole first: a strip beside the pond is a miss');
  m.add('h', 5); m.add('h', 1); r = m.sow();
  ok(r.ok && !r.done && r.whole === true && m.taking && same(m.at, [3, 2]) && m.beds() === 80 && /^The whole rectangle is green: 10 × 8 = 80 beds\./.test(H.plotPiece(r)) && /pond/.test(H.plotTip(m)), 'the whole is sown, and the post moves to the corner of the pond');
  m.add('w', 5); m.add('h', 2); m.add('h', 1); r = m.sow(); ok(r.miss && r.why === 'wide' && r.what === 'pond' && /^Too wide\. The pond /.test(H.plotMiss(r)) && m.taking, 'a rectangle bigger than the pond is a miss');
  m.undo('w'); m.add('w', 2); m.add('w', 2); r = m.sow();
  ok(r.ok && r.done && r.rect.take === true && m.beds() === 68 && m.mistakes === 2 && H.plotAfter(m) === 'The whole rectangle holds 10 × 8 = 80 beds. The pond takes 4 × 3 = 12 of them. 80 − 12 = 68 beds are sown.', 'the pond is taken away, and what is left is counted');

  // a number that is hushed is neither written up nor said after a miss
  v = { field: [12, 12], tiles: [1, 2, 5], area: 24, fence: 20, hush: 'area' }; m = new M(v);
  ok(H.plotSign(v) === 'fence 20' && H.plotSign({ area: 24, fence: 20 }) === '24 beds, fence 20' && H.plotSign({ fence: 16, most: true }) === 'fence 16, the most beds' && H.plotSign({ plot: [[0, 0, 2, 2]] }) === '', 'the sign says what is asked, but not a number that is to be worked out');
  m.add('w', 5); m.add('h', 5); r = m.sow(); ok(r.miss && r.why === 'beds' && r.hush === true && !says(H.plotMiss(r), 24) && /25 beds: too many/.test(H.plotMiss(r)), 'and a miss does not give that number away');
  ok(H.plotRefused({ why: 'fixed', side: 'h' }).length > 30 && /Nothing changes\.$/.test(H.plotRefused({ why: 'long', max: 12 })) && /first\.$/.test(H.plotRefused({ why: 'unset', side: 'both' })) && H.plotRefused({ why: 'done' }) === '', 'a refusal has something to say');
})();

// ---------- every field, every level ----------
const KEYS = ['field', 'tiles', 'grid', 'plot', 'show', 'hide', 'tri', 'take', 'area', 'fence', 'most', 'rule', 'set', 'hush', 'ask', 'hint1', 'dream', 'ref', 'old'];
const dens = H.densOn(7), longest = { ask: 0, hint1: 0, rune: 0, miss: 0, after: 0 }, reasons = {}, seen = new Set();
const isLen = n => typeof n === 'number' && n > 0 && n <= MAX && Number.isInteger(n * 2);

// Last year's plot, as the Great Field tells it: how far across and up it went, its beds and its fence.
function oldPlot(o) {
  if (o.tri) return { w: o.tri[0], h: o.tri[1], beds: o.tri[0] * o.tri[1] / 2, told: 'tri' };
  if (o.pond) return { w: o.whole[0], h: o.whole[1], beds: o.whole[0] * o.whole[1] - o.pond[0] * o.pond[1], told: 'pond', pond: o.pond };
  const h = o.fence != null ? o.fence / 2 - o.w : (o.beds != null ? o.beds / o.w : o.h);
  return { w: o.w, h: h, beds: o.w * h, fence: fenceOf(o.w, h), told: o.fence != null ? 'fence' : (o.beds != null ? 'beds' : 'sides') };
}

// Is a variant well formed, and does it suit its level?
function shape(v, level, tag) {
  const lens = lengthsOf(v).filter(n => n !== 0), old = v.old ? oldPlot(v.old) : null;
  ok(Object.keys(v).every(k => KEYS.indexOf(k) >= 0), tag + ': a variant has something in it that the rules do not know: ' + Object.keys(v).filter(k => KEYS.indexOf(k) < 0));
  ok(Array.isArray(v.field) && v.field.length === 2 && v.field.every(n => Number.isInteger(n) && n >= 1 && n <= MAX), tag + ': the field is 12 by 12 beds at most');
  ok(v.tiles.length >= 3 && v.tiles.length <= 4 && v.tiles.every((t, i) => isLen(t) && (!i || t > v.tiles[i - 1])) && v.tiles.includes(0.5) === (level >= 3), tag + ': three or four tiles, smallest first, with a half bed from level 4 and not before');
  ok((level === 0) === !!v.grid && (level === 0) === same(v.field, [6, 6]), tag + ': level 1, and only level 1, has a field 6 by 6 with its bed lines drawn');
  ok(lens.every(isLen) && (level >= 3 || lens.every(Number.isInteger)), tag + ': every length is a whole number of beds, or from level 4 a whole number of half beds');
  if (old) ok([old.w, old.h].concat(old.pond || []).every(n => isLen(n) && Number.isInteger(n)) && old.beds > 0 && old.beds <= 144 && old.w <= v.field[0] && old.h <= v.field[1], tag + ': last year\'s plot has whole sides and fits the field');
  if (v.ref) ok(v.ref.length === 2 && v.ref[0] <= v.field[0] && v.ref[1] <= v.field[1], tag + ': the plot it is set beside fits the field');
  if (v.plot) {
    const u = unitOf(v), p = Patch.of(v.plot, u), out = H.plotOutline(v.plot), c = p.corner();
    ok(v.area == null && v.fence == null && !v.most && !v.rule && !v.set && !v.hush && Array.isArray(v.show), tag + ': a marked plot is asked for by covering it, and by nothing else');
    ok(v.plot.length >= 1 && v.plot.length <= RECTS && v.plot.every(r => r.length === 4 && r[0] >= 0 && r[1] >= 0 && r[2] > 0 && r[3] > 0 && r[0] + r[2] <= v.field[0] && r[1] + r[3] <= v.field[1]), tag + ': the plot lies inside the wall');
    ok(p.beds() === H.plotArea(v.plot) && p.beds() <= 144, tag + ': the rectangles of the plot overlap, or it holds more than 144 beds');
    ok(same([v.plot[0][0], v.plot[0][1]], [c[0] * u, c[1] * u]), tag + ': the first rectangle listed is not the lowest');
    // walk the outline: it closes, turns a corner at every step, and holds exactly the plot's beds
    let twice = 0;
    out.forEach((s, i) => { const t = out[(i + 1) % out.length]; twice += s.a[0] * s.b[1] - s.b[0] * s.a[1]; ok(same(s.b, t.a) && (s.way === 'left' || s.way === 'right') !== (t.way === 'left' || t.way === 'right') && s.len > 0, tag + ': the outline does not run round the plot corner by corner'); });
    ok(out.length >= 4 && out.length % 2 === 0 && twice / 2 === p.beds(), tag + ': the outline does not hold the plot, which must be one piece with no hole (' + twice / 2 + ' against ' + p.beds() + ')');
    ok(v.show.every(i => Number.isInteger(i) && i >= 0 && i < H.plotSides(v).length + (v.hide ? 99 : 0)) && new Set(v.show).size === v.show.length, tag + ': a number is put on a side the plot does not have');
    ok(!v.hide || (v.plot.length === 1 && !v.show.length && !v.take), tag + ': only a plain plot can be told in words');
    ok(!v.tri || (v.plot.length === 1 && !v.take), tag + ': only a plain plot can have three corners');
    if (v.take) {
      const r = v.plot[0], t = v.take;
      ok(v.plot.length === 1 && t.length === 4 && t[0] > r[0] && t[1] > r[1] && t[0] + t[2] < r[0] + r[2] && t[1] + t[3] < r[1] + r[3] && t[2] > 0 && t[3] > 0, tag + ': the pond lies inside the plot, and touches none of its sides');
    }
  } else {
    ok((v.area != null || v.fence != null) && !v.show && !v.hide && !v.take, tag + ': where nothing is marked, the beds or the fence are asked for');
    ok((v.area == null || (v.area > 0 && v.area <= 144)) && (v.fence == null || (v.fence > 0 && v.fence <= 4 * MAX)), tag + ': a plot of 144 beds at most, inside a fence of 48 at most');
    ok(!v.most || (v.fence != null && v.area == null), tag + ': the biggest plot is asked for by its fence alone');
    ok(!v.tri || v.fence == null, tag + ': a plot with three corners is never asked for by its fence');
    ok(!v.set || (Object.keys(v.set).length === 1 && (v.set.w != null || v.set.h != null)), tag + ': one side is laid out, across or up');
    ok(!v.hush || ((v.hush === 'area' || v.hush === 'fence') && v[v.hush] != null && !!v.old), tag + ': a number is hushed only where last year\'s plot gives it');
  }
}

// Every rectangle that could be the answer, or a piece of it: for the tiles, and for the level's limits.
function needed(v) {
  if (!v.plot) return answers(v);
  if (v.take) return [[v.plot[0][2], v.plot[0][3]], [v.take[2], v.take[3]]];
  if (v.plot.length === 1) return [[v.plot[0][2], v.plot[0][3]]];
  const p = Patch.of(v.plot, unitOf(v));
  return [].concat(...waysToCut(p, fewestCuts(p))).map(r => [r[2], r[3]]);
}

// Wrong plots that a child might well try, each with the reason this file expects (must), where it has one in mind.
function wrongPlots(den, bi, level, v) {
  const out = [], step = v.tiles[0], r = reach(v.tiles), c = sides(v);
  const free = v.set ? (v.set.w != null ? 'h' : 'w') : '', ans = v.plot ? null : answers(v)[0];
  const moved = (by) => free === 'h' ? [ans[0], ans[1] + by] : [ans[0] + by, ans[1]];
  const some = (test) => { for (const w of c.ws) for (const h of c.hs) if (w <= v.field[0] && h <= v.field[1] && test(w, h)) return [w, h]; return null; };
  const add = (p, must, note, more) => { if (p && p[0] > 0 && p[1] > 0 && p[0] <= MAX && p[1] <= MAX) out.push(Object.assign({ w: p[0], h: p[1], must: must, note: note }, more)); };
  if (v.plot && v.take) {
    const whole = v.plot[0], t = v.take;
    add([whole[2], t[1] - whole[1]], 'short', 'a strip below the pond');
    add([t[0] - whole[0], whole[3]], 'narrow', 'a strip beside the pond');
    add([t[2] + step, t[3]], 'wide', 'a pond made too wide', { first: [[whole[2], whole[3]]] });
    add([t[2], t[3] - step], 'short', 'a pond made too short', { first: [[whole[2], whole[3]]] });
  } else if (v.plot && v.plot.length === 1) {
    const p = v.plot[0];
    add([p[3], p[2]], p[3] < p[2] ? 'narrow' : 'wide', 'rows and beds in a row the wrong way round', { also: p[2] > p[3] ? 'tall' : 'short' });
    add([p[2] + step, p[3]], p[0] + p[2] + step > v.field[0] ? 'wall' : 'wide', 'one tile too wide');
    add([p[2], p[3] - step], 'short', 'one tile too short');
  } else if (v.plot) {
    const p = Patch.of(v.plot, unitOf(v)), at = p.corner(), k = fewestCuts(p);
    let w = 0, h = 0;
    while (p.has(at[0] + w, at[1])) w++;
    while (p.has(at[0], at[1] + h)) h++;
    add([w * p.u, h * p.u], null, 'as far as the plot reaches from the post, both ways');
    add([step, step], 'small', 'one tile each way');
    waysToCut(p, k).forEach(way => {
      const a = way[0], b = way[1];
      add([a[2] + step, a[3]], null, 'a first piece one tile too wide');
      add([b[2] + step, b[3]], null, 'a second piece one tile too wide', { first: [[a[2], a[3]]] });
      add([b[2], b[3] + step], null, 'a second piece one tile too tall', { first: [[a[2], a[3]]] });
      // a second piece that runs back over the first, where the plot lets one
      for (const w2 of r) if (b[0] + w2 <= v.field[0] && b[0] < a[0] + a[2] && b[0] + w2 > a[0] && b[1] < a[1] + a[3] && b[1] + b[3] > a[1]) { add([w2, b[3]], 'sown', 'a second piece that runs over the first', { first: [[a[2], a[3]]] }); break; }
    });
  } else if (den.id === 'sow2' || (den.id === 'sowElder' && bi === 1)) {
    if (v.tri) add(free === 'h' ? [ans[0], v.area / ans[0]] : [v.area / ans[1], ans[1]], 'beds', 'the beds not doubled for a plot with three corners');
    add(moved(step), moved(step)[free === 'h' ? 1 : 0] > v.field[free === 'h' ? 1 : 0] ? 'wall' : 'beds', 'one tile too many');
    add(moved(-step), 'beds', 'one tile too few');
  } else if (v.most) {
    add(some((w, h) => fenceOf(w, h) === v.fence && bedsOf(v, w, h) < mostBeds(v)), 'more', 'the right fence round fewer beds');
    if (v.field[1] < v.fence / 4) add([v.fence / 4, v.fence / 4], 'wall', 'the square, which the wall stops');
    add([ans[0] + step, ans[1]], null, 'one tile too wide');
  } else if (v.area != null && v.fence != null) {
    add(v.ref || some((w, h) => bedsOf(v, w, h) === v.area && fenceOf(w, h) !== v.fence), 'fence', 'the right beds inside the wrong fence', { bedsOk: true });
    add(some((w, h) => fenceOf(w, h) === v.fence && bedsOf(v, w, h) !== v.area), 'beds', 'the right fence round the wrong beds', { fenceOk: true });
  } else {
    /* a fence alone: with a condition, with a side laid out, or with neither */
    add(some((w, h) => w * h === v.fence && fenceOf(w, h) !== v.fence), 'fence', 'as many beds as the fence is long');
    if (v.rule) add(some((w, h) => fenceOf(w, h) === v.fence && !keepsRule(v.rule, w, h)), 'rule', 'the right fence, but the condition forgotten');
    if (v.set) {
      const given = v.set.w != null ? v.set.w : v.set.h, whole = v.fence - 2 * given;
      add(free === 'h' ? [given, whole] : [whole, given], whole > v.field[free === 'h' ? 1 : 0] ? 'wall' : 'fence', 'what is left of the fence not halved');
      add(moved(step), moved(step)[free === 'h' ? 1 : 0] > v.field[free === 'h' ? 1 : 0] ? 'wall' : 'fence', 'one tile too long');
      add(moved(-step), 'fence', 'one tile too short');
    } else add([ans[0] + step, ans[1]], ans[0] + step > v.field[0] ? 'wall' : (v.rule ? null : 'fence'), 'one tile too wide');
  }
  // over the wall, wherever the tiles can reach past it from the post
  const m = new H.PlotModel(v), overW = r.find(w => m.at[0] + w > v.field[0]), overH = r.find(h => m.at[1] + h > v.field[1]);
  if (free !== 'h' && overW) add([overW, free === 'w' ? v.set.h : step], 'wall', 'over the wall on the right');
  else if (free !== 'w' && overH) add([free === 'h' ? v.set.w : step, overH], 'wall', 'over the wall at the top');
  return out.filter(x => (free !== 'h' || x.w === v.set.w) && (free !== 'w' || x.h === v.set.h));       // a side that is laid out cannot be got wrong
}

// Sow a wrong plot: it must be missed for the reason expected, change nothing but the count, and be mended without starting again.
function tryWrong(v, wrong, tag) {
  const m = new H.PlotModel(v), label = tag + ', ' + wrong.note + ' (' + wrong.w + ' by ' + wrong.h + ')';
  for (const f of wrong.first || []) { const res = sowRect(m, f[0], f[1]); if (!res || !res.ok || res.done) return false; }
  if (!setSide(m, 'w', wrong.w) || !setSide(m, 'h', wrong.h)) return false;             // the tiles cannot make it: not a plot a child could try
  const exp = expected(m), before = snap(m), res = m.sow(), said = res.miss ? H.plotMiss(res) : '';
  if (exp.why === 'ok') return false;                                                       // it is right after all: nothing to learn from it
  count.wrong++; reasons[exp.why] = (reasons[exp.why] || 0) + 1;
  ok(!wrong.must || exp.why === wrong.must, label + ': this file expected ' + wrong.must + ' and reckons ' + exp.why);
  ok(agrees(res, exp) && (wrong.also === undefined || res.also === wrong.also), label + ': should be missed as ' + exp.why + (exp.also ? ' and ' + exp.also : '') + ', and was ' + (res.ok ? 'sown' : res.why + (res.also ? ' and ' + res.also : '')));
  ok(m.mistakes === 1 && same(snap(m), Object.assign(before, { mistakes: 1 })), label + ': a miss must be counted once, sow nothing and leave the outline as it was set');
  if (wrong.bedsOk) ok(res.bedsOk === true && /^The beds are right, but the fence/.test(said), label + ': the right beds with the wrong fence is not told as that');
  if (wrong.fenceOk) ok(res.fenceOk === true && /^The fence is right, but/.test(said), label + ': the right fence with the wrong beds is not told as that');
  plain(said, 40, 150, 'what is said after the miss', label, true);
  longest.miss = Math.max(longest.miss, said.length);
  if (v.hush && res.hush) ok(!says(said, v[v.hush]), label + ': the miss gives away the number that was to be worked out');
  if (res.why === 'beds' && !res.hush) ok(says(said, res.beds) && says(said, res.need), label + ': the miss does not say how many beds there were and should be');
  if (res.why === 'fence' && !res.hush) ok(says(said, res.fence) && says(said, res.need), label + ': the miss does not say how long the fence was and should be');
  const err = finish(m);
  ok(!err && m.mistakes === 1 && !flaw(v, m), label + ': after the miss the problem could not be finished without starting again: ' + (err || flaw(v, m)));
  return true;
}

// Every outline the tiles can make from where a game stands: the rules and this file must judge each the same way.
function judgeAll(v, first, tag) {
  const c = sides(v);
  for (const w of c.ws) for (const h of c.hs) {
    const m = new H.PlotModel(v);
    if ((first || []).some(f => { const res = sowRect(m, f[0], f[1]); return !res || !res.ok; }) || m.done) return;
    if (!setSide(m, 'w', w) || !setSide(m, 'h', h)) { ok(false, tag + ': the tiles cannot set ' + w + ' by ' + h); continue; }
    const exp = expected(m), res = m.sow();
    count.judged++;
    if (!agrees(res, exp)) { ok(false, tag + ': ' + w + ' by ' + h + (first && first.length ? ' after ' + JSON.stringify(first) : '') + ' should be ' + exp.why + (exp.also ? '/' + exp.also : '') + ', and the rules say ' + (res.ok ? 'ok' : res.why + (res.also ? '/' + res.also : ''))); return; }
  }
}

// A game of random moves, legal and not. Whatever is tried, only a miss is counted, nothing refused changes anything,
// and the problem can still be finished from wherever the moves have left it, without starting again.
function rnd(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
function playAtRandom(v, seed, tag) {
  const m = new H.PlotModel(v), roll = rnd(seed), pick = list => list[Math.floor(roll() * list.length)];
  let misses = 0;
  for (let step = 0; step < 70 && !m.done; step++) {
    const before = snap(m), move = roll(), side = pick(['w', 'h']);
    if (move < 0.5) {
      const tile = pick(v.tiles.concat(7)), res = m.add(side, tile), now = snap(m);
      if (res.ok) { before[side] += tile; before[side === 'w' ? 'sw' : 'sh'].push(tile); }
      ok(same(now, before) && (res.ok || ['none', 'fixed', 'long'].includes(res.why)) && m.w <= MAX && m.h <= MAX, tag + ': adding ' + tile + ' to a side did something other than add it, or refuse');
    } else if (move < 0.68) {
      const did = m.undo(side), list = before[side === 'w' ? 'sw' : 'sh'];
      if (did) before[side] -= list.pop();
      ok(same(snap(m), before), tag + ': taking a number back did something other than take it back, or nothing');
    } else if (move < 0.72) {
      const did = m.clear();
      ok(did === (before.sw.length + before.sh.length > 0) && m.sum.w.length + m.sum.h.length === 0 && same(snap(m).sown, before.sown) && m.mistakes === before.mistakes, tag + ': clearing the sides did more than that');
    } else if (move < 0.74) {
      ok(m.reset() && m.sown.length === 0 && m.sum.w.length + m.sum.h.length === 0 && m.mistakes === before.mistakes && !m.taking, tag + ': starting again did not start again, or lost the misses');
    } else {
      const exp = m.ready() ? expected(m) : null, res = m.sow(), now = snap(m);
      if (!exp) ok(!res.ok && !res.miss && res.why === 'unset' && same(now, before), tag + ': sowing with a side missing was not refused for nothing');
      else if (exp.why !== 'ok') { misses++; ok(agrees(res, exp) && same(now, Object.assign(before, { mistakes: before.mistakes + 1 })), tag + ': a random miss (' + exp.why + ') was not counted once and left alone'); }
      else ok(agrees(res, exp) && m.mistakes === before.mistakes && m.sown.length === before.sown.length + 1, tag + ': a random rectangle that was right was not sown');
    }
  }
  const err = m.done ? null : finish(m);
  ok(!err && m.done && m.mistakes === misses && !flaw(v, m), tag + ': after ' + misses + ' random misses the problem could not be finished: ' + (err || flaw(v, m) || 'the misses were counted as ' + m.mistakes));
  count.plays++;
}

// What each field is there to teach must be forced by its numbers.
function idea(den, bi, level, v, tag, said) {
  const c = sides(v), inField = (w, h) => w <= v.field[0] && h <= v.field[1], all = [];       // all: every plot a child could set that fits the field
  for (const w of c.ws) for (const h of c.hs) if (inField(w, h)) all.push([w, h]);
  const ans = v.plot ? [] : answers(v), given = v.set ? (v.set.w != null ? v.set.w : v.set.h) : 0, missing = v.set && ans.length ? (v.set.w != null ? ans[0][1] : ans[0][0]) : 0;
  const untold = n => !says(said.ask, n) && !says(said.hint1, n) && !says(said.rune, n);
  if (den.id === 'sow1') {
    const p = v.plot || [[]], w = p[0][2], h = p[0][3], drawn = H.plotSides(v);
    ok(v.plot && v.plot.length === 1 && !v.take && p[0][0] === 0 && p[0][1] === 0, tag + ': Bean Row Field marks one plain plot at the corner of the field');
    ok(w !== h, tag + ': rows and beds in a row are the same number, so they could be mixed up and never noticed');
    ok(bi === 0 ? !v.hide && drawn.length >= 3 : !!v.hide && drawn.length === 0, tag + ': the first plot is drawn, and the second is told in words');
    if (bi === 0) ok(v.grid ? drawn.every(s => !s.text) : drawn[0].text === num(w) && drawn[drawn.length - 1].text === num(h), tag + ': a drawn plot is counted at level 1, and carries its two lengths after that');
    if (bi === 1) ok(says(said.ask, w) && says(said.ask, h) && /rows|up the side/.test(said.ask), tag + ': a plot told in words must say its rows and the beds in a row');
    ok(says(said.after, bedsOf(v, w, h)) && says(said.after, w) && says(said.after, h), tag + ': what is said after does not give the beds as rows times beds in a row');
  }
  if (den.id === 'sow2') {
    ok(!v.plot && v.area != null && v.fence == null && v.set && !v.rule && !v.most && (bi === 0 ? v.set.w != null : v.set.h != null), tag + ': Far Side Field gives the beds and one side: across first, then up');
    ok(ans.length === 1 && missing === (v.tri ? 2 : 1) * v.area / given, tag + ': exactly one plot holds the beds on the side that is laid out');
    ok(H.plotSides(v).length === 0 && untold(missing), tag + ': the missing side is drawn or said, so it need not be worked out');
    ok(missing !== given && missing < v.field[bi === 0 ? 1 : 0], tag + ': the missing side is the same as the one laid out, or ends at the wall, so it could be guessed');
    ok(says(said.ask, v.area) && says(said.ask, given), tag + ': what is asked does not give the beds and the side');
    if (v.tri) ok(tilesFor(v.tiles, v.area / given) !== null, tag + ': the side a child gets by forgetting to double cannot be set, so the mistake could not be made');
  }
  if (den.id === 'sow3') {
    const round = all.filter(a => fenceOf(a[0], a[1]) === v.fence);
    ok(!v.plot && v.fence != null && v.area == null && !v.most && !v.tri && (bi === 0) === !v.set, tag + ': Fence Post Field gives the fence, and in its second plot a side as well');
    ok(says(said.ask, v.fence) && all.filter(a => a[0] * a[1] === v.fence).every(a => judgeMeasure(v, a[0], a[1]) !== 'ok'), tag + ': a plot with as many beds as the fence is long must not be the answer');
    if (bi === 0) {
      ok((level >= 2) === !!v.rule, tag + ': from level 3 the fence comes with a condition, and not before');
      ok(v.rule ? unturned(ans).length === 1 && unturned(round).length >= 3 : unturned(ans).length >= 2 && ans.length === round.length, tag + ': with no condition the shape is the child\'s to choose, and with one only a single plot will do');
      if (level === 3) ok(ans.every(a => !Number.isInteger(a[0])), tag + ': level 4 should need half a bed');
    } else {
      ok(ans.length === 1 && missing === v.fence / 2 - given && untold(missing) && missing !== given && missing < v.field[v.set.w != null ? 1 : 0], tag + ': exactly one side fits the fence, and it is neither said, nor the same as the side laid out, nor at the wall');
      ok(says(said.ask, given), tag + ': what is asked does not give the side that is laid out');
    }
  }
  if (den.id === 'sow4' && bi === 0) {
    const shapes = all.filter(a => a[0] * a[1] === v.area), ref = v.ref || [0, 0];
    ok(!v.plot && v.area != null && v.fence != null && !v.set && !v.rule && !v.most && !v.hush, tag + ': Twin Plot Field first asks for the beds and the fence together');
    ok(unturned(shapes).length >= 2 && new Set(unturned(shapes).map(s => fenceOf(...s.split('x').map(Number)))).size === unturned(shapes).length, tag + ': the same beds must be laid out at least two ways, each with a fence of its own');
    ok(unturned(ans).length === 1, tag + ': exactly one plot, turned either way, has both the beds and the fence');
    ok(ref[0] * ref[1] === v.area && fenceOf(ref[0], ref[1]) !== v.fence && inField(ref[0], ref[1]) && says(said.ask, ref[0]) && says(said.ask, ref[1]) && says(said.ask, fenceOf(ref[0], ref[1])), tag + ': the plot it is set beside must hold the same beds inside another fence, and be told');
    ok(says(said.ask, v.area) && says(said.ask, v.fence) && ans.every(a => !says(said.ask, a[0]) || !says(said.ask, a[1])), tag + ': what is asked gives the beds and the fence, and not the plot');
  }
  if (den.id === 'sow4' && bi === 1) {
    const round = all.filter(a => fenceOf(a[0], a[1]) === v.fence), bedsIn = round.map(a => a[0] * a[1]).sort((a, b) => b - a), best = ans[0] || [0, 0];
    ok(!v.plot && v.fence != null && v.most && v.area == null && !v.set && !v.rule, tag + ': Twin Plot Field then asks for the biggest plot inside one fence');
    ok(unturned(round).length >= 3 && unturned(ans).length === 1 && best[0] * best[1] === bedsIn[0] && bedsIn[0] > bedsIn[ans.length], tag + ': at least three plots fit the fence, and one of them holds more than any other');
    if (level < 2) ok(best[0] === best[1], tag + ': at levels 1 and 2 the biggest plot is a square');
    if (level === 2) ok(best[0] !== best[1] && Math.abs(best[0] - best[1]) === 1, tag + ': at level 3 no square of whole beds fits the fence, and the biggest plot is the nearest to one');
    if (level === 3) ok(best[0] === best[1] && !Number.isInteger(best[0]), tag + ': at level 4 the biggest plot is a square with half a bed in its side');
    if (level === 4) ok(best[1] === v.field[1] && best[0] > best[1] && v.fence / 4 > v.field[1] && tilesFor(v.tiles, v.fence / 4) !== null, tag + ': at level 5 the wall stops the square, and the biggest plot is as tall as the field');
    ok(says(said.ask, v.fence) && !says(said.ask, bedsIn[0]), tag + ': what is asked gives the fence, and not the beds');
  }
  if (den.id === 'sow5') {
    ok(v.plot && !v.hide && !v.tri, tag + ': Elbow Field marks a plot that one rectangle cannot cover');
    if (v.take) {
      const left = Patch.of(v.plot, 0.5); left.paint(left.q(v.take[0]), left.q(v.take[1]), left.q(v.take[2]), left.q(v.take[3]), 0);
      ok(level === 4 && bi === 1 && fewestCuts(left) > RECTS, tag + ': the pond must lie where no three rectangles can go round it, so that the piece has to be taken away');
      ok(same(v.show, [0, 3]), tag + ': the whole rectangle carries its two lengths');
    } else if (v.plot) {
      const p = Patch.of(v.plot, unitOf(v)), k = fewestCuts(p), drawn = H.plotSides(v), bare = drawn.filter(s => !s.text), flat = s => s.way === 'left' || s.way === 'right';
      ok(k >= 2 && k <= RECTS && k === v.plot.length, tag + ': the plot takes ' + k + ' rectangles, and is listed as ' + v.plot.length);
      ok(level === 0 ? bare.length === drawn.length : (level === 1 ? bare.length === 0 : bare.length === 2 && flat(bare[0]) !== flat(bare[1])),
        tag + ': sides are counted at level 1 and all numbered at level 2. After that two have lost their numbers, one across and one up, so that each can be worked out from the rest');
      if (level >= 2) {
        // however the plot is cut, some side of some rectangle is written nowhere on the drawing
        const span = (s, i) => [Math.min(s.a[i], s.b[i]), Math.max(s.a[i], s.b[i])].join();
        const read = (rect) => drawn.some(s => s.text && flat(s) && span(s, 0) === [rect[0], rect[0] + rect[2]].join()) && drawn.some(s => s.text && !flat(s) && span(s, 1) === [rect[1], rect[1] + rect[3]].join());
        ok(waysToCut(p, k).every(way => way.some(rect => !read(rect))), tag + ': there is a way to cut the plot that needs no side worked out');
      }
      if (level >= 3) ok(level === 3 ? (bi === 0 ? lengthsOf(v).some(n => !Number.isInteger(n)) : p.beds() >= 80) : k === 3, tag + ': level 4 brings half beds and big plots, and level 5 a plot of three rectangles');
    }
  }
  if (den.id === 'sowElder') {
    const old = v.old ? oldPlot(v.old) : null;
    ok(!v.plot && (v.area != null || v.fence != null), tag + ': the Great Field asks by measure');
    if (bi === 0) {
      ok(v.area != null && v.fence != null && !v.set && !v.rule && unturned(ans).length === 1, tag + ': the first asks for the beds and the fence together, and one plot has both');
      ok(unturned(all.filter(a => a[0] * a[1] === v.area)).length >= 2 && unturned(all.filter(a => fenceOf(a[0], a[1]) === v.fence)).length >= 2, tag + ': the beds alone or the fence alone settle the plot, so the other is not needed');
      ok(old ? old.told === 'tri' && level === 4 && old.beds === v.area && v.hush === 'area' && untold(v.area) : !v.hush && says(said.ask, v.area), tag + ': the beds are told, or at level 5 come from a plot with three corners');
      ok(says(said.ask, v.fence), tag + ': what is asked does not give the fence');
    }
    if (bi === 1) {
      ok(v.area != null && v.fence == null && v.set && v.hush === 'area' && old && old.beds === v.area && ans.length === 1, tag + ': the second asks for the same beds as last year\'s plot, on a side that is laid out');
      ok(untold(v.area) && untold(missing) && H.plotSign(v) === '', tag + ': the beds of last year\'s plot, or the missing side, are given away');
      ok(old && old.told === (level < 2 ? 'sides' : (level < 4 ? 'fence' : 'pond')) && !same([old.w, old.h].sort(), ans[0].slice().sort()), tag + ': last year\'s plot is told by its sides, then by a side and its fence, then as a plot with a pond, and is never this year\'s plot turned');
    }
    if (bi === 2) {
      ok(v.fence != null && v.area == null && v.hush === 'fence' && old && old.fence === v.fence && unturned(ans).length === 1 && (!!v.set !== !!v.rule), tag + ': the last asks for the same fence as the old plot, with a side laid out or a condition');
      ok(untold(v.fence) && (v.set ? untold(missing) : ans.every(a => untold(a[0]) || untold(a[1]))) && H.plotSign(v) === '', tag + ': the fence of the old plot, or the answer, is given away');
      ok(old && old.told === (level < 2 ? 'sides' : 'beds') && !same([old.w, old.h].sort(), ans[0].slice().sort()), tag + ': the old plot is told by its sides, then by a side and its beds, and is never the new plot turned');
    }
  }
}

ok(dens.length === 6 && dens.map(d => d.id).join() === 'sow1,sow2,sow3,sow4,sow5,sowElder' && dens[5].kind === 'elder' && dens.every(d => d.power === 'sow' && d.isle === 7), 'Patchwork Downs has five fields and the Great Field, on isle 7, for the Sow power');
ok(H.densOn(7, 'den').every((d, k) => d.kind === 'den' && d.slot === k) && dens.every(d => d.name && d.skill && d.detail && d.grade && d.claws >= 1 && d.claws <= 3), 'every field has a place, a name and something it teaches');
ok(dens.every(d => H.DENS.filter(x => x.id === d.id || x.name === d.name).length === 1), 'a field shares its id or its name with another den of the game');
dens.forEach(den => {
  ['name', 'skill', 'detail', 'grade'].forEach(key => plain(den[key], 6, 150, 'its ' + key, den.id));
  ok(/^Grades? \d( to \d)?$/.test(den.grade), den.id + ': the grade is not written as the other dens write it');
  ok(den.beats.length === (den.kind === 'elder' ? 3 : 2), den.id + ': a field has two plots, and the Great Field three');
  den.beats.forEach((beat, bi) => {
    ok(beat.variants.length === H.LEVELS && H.LEVELS === 5, den.id + ' beat ' + (bi + 1) + ': one variant for each of the five levels');
    beat.variants.forEach((v, level) => {
      const tag = den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1), key = JSON.stringify([v.plot, v.take, v.tri, v.area, v.fence, v.most, v.rule, v.set]);
      count.variants++;
      ok(!seen.has(key), tag + ': the same plot is asked for twice on the isle'); seen.add(key);
      shape(v, level, tag);

      /* the words */
      const said = { ask: textOf(v, beat, 'ask'), hint1: textOf(v, beat, 'hint1'), rune: textOf(v, beat, 'rune') };
      plain(said.ask, 40, 215, 'what is asked', tag, true);
      plain(said.hint1, 40, 150, 'the hint', tag, true);
      plain(said.rune, 5, 32, 'the rune', tag, false);
      ok(/\{name\}/.test(said.hint1) && !/\{name\}/.test(said.rune), tag + ': the hint is not the hatchling\'s');
      ok(/\?/.test(said.rune), tag + ': the rune leaves nothing to find');
      Object.keys(longest).forEach(k => { if (said[k]) longest[k] = Math.max(longest[k], said[k].length); });
      plain(H.plotSight(new H.PlotModel(v)), 60, 180, 'what dragon sight says', tag, true);
      plain(H.plotTip(new H.PlotModel(v)), 20, 90, 'the tip', tag, true);

      /* every rectangle that could be wanted fits the field, suits the level, and can be added up from the tiles */
      const wanted = needed(v), all = [].concat(...wanted);
      ok(wanted.length >= 1 && wanted.every(a => a[0] <= v.field[0] && a[1] <= v.field[1] && a[0] * a[1] <= 144), tag + ': a plot that is wanted does not fit the field, or holds more than 144 beds');
      ok(all.every(n => { const t = tilesFor(v.tiles, n), mine = H.plotTiles(v.tiles, n); return t && t.length <= 4 && mine && mine.length === t.length && mine.reduce((a, b) => a + b, 0) === n && mine.every(x => v.tiles.includes(x)); }) || !!v.set,
        tag + ': a side that is wanted cannot be added up from four tiles or fewer');
      if (v.set) ok(wanted.every(a => { const n = v.set.w != null ? a[1] : a[0], t = tilesFor(v.tiles, n); return t && t.length <= 4; }), tag + ': the missing side cannot be added up from four tiles or fewer');
      if (level === 0) ok(all.every(n => n <= 6), tag + ': level 1 keeps every side to 6 beds');
      if (level < 3) ok(all.every(Number.isInteger), tag + ': half beds come at level 4');

      /* sown by legal moves alone, with no miss */
      const laid = [count.rects, count.tiles], m = new H.PlotModel(v), err = finish(m), wrongWith = err || flaw(v, m), after = H.plotAfter(m);
      solving.rects += count.rects - laid[0]; solving.tiles += count.tiles - laid[1];
      ok(!wrongWith && m.mistakes === 0, tag + ': it cannot be sown by legal moves with no miss: ' + wrongWith);
      plain(after, 30, 150, 'what is said after', tag, true);
      said.after = after; longest.after = Math.max(longest.after, after.length);
      if (!err) {
        ok(says(after, m.beds()), tag + ': what is said after does not say how many beds are sown');
        if (v.fence != null && !v.most) ok(says(after, v.fence), tag + ': what is said after does not walk round the fence');
        plain(H.plotSign(v), 0, 40, 'the sign', tag, false);
        ok(v.plot ? H.plotSign(v) === '' : (v.hush !== 'area' && v.area != null ? says(H.plotSign(v), v.area) : true) && (v.hush !== 'fence' && v.fence != null ? says(H.plotSign(v), v.fence) : true) && (!v.hush || !says(H.plotSign(v), v[v.hush])), tag + ': the sign does not say what is asked, or says what is to be worked out');
      }

      /* the rules and this file agree about every first sowing, and about every sowing that can follow one that was right */
      judgeAll(v, [], tag);
      if (v.plot && v.take) judgeAll(v, [[v.plot[0][2], v.plot[0][3]]], tag);
      if (v.plot && v.plot.length > 1) {
        const p = Patch.of(v.plot, unitOf(v));
        new Set(waysToCut(p, RECTS).map(way => JSON.stringify(way.slice(0, -1).map(r => [r[2], r[3]])))).forEach(firsts => {
          const list = JSON.parse(firsts);
          for (let n = 1; n <= list.length; n++) judgeAll(v, list.slice(0, n), tag);
        });
      }

      /* wrong plots a child might try */
      const tried = wrongPlots(den, bi, level, v).filter(w => tryWrong(v, w, tag)).length;
      ok(tried >= 1, tag + ': no plausible wrong plot could be tried');

      idea(den, bi, level, v, tag, said);
      for (let k = 0; k < 4; k++) playAtRandom(v, 7919 * (count.variants * 4 + k) + 13, tag);

      /* a worked example of the variant's own */
      if (v.dream) example(v.dream, den, [v], tag + ', its own example');
    });
  });
  /* worked examples: one for each plot of the field */
  ok(Array.isArray(den.dreams) && den.dreams.length === den.beats.length && !den.dreamsWords, den.id + ': a worked example for each of its plots, in words that suit every level');
  (den.dreams || []).forEach((frames, n) => example(frames, den, den.beats[n] ? den.beats[n].variants : [], den.id + ' example ' + (n + 1)));
});

// What a sum of whole numbers comes to, as it is written in a worked example: times and shares first, then the rest in order.
function worth(sum) {
  const parts = sum.split(' ');
  if (parts.length % 2 === 0 || !parts.every((p, i) => i % 2 ? /^[×÷+−]$/.test(p) : /^\d+$/.test(p))) return NaN;
  const terms = [Number(parts[0])], signs = [];
  for (let i = 1; i < parts.length; i += 2) {
    const n = Number(parts[i + 1]);
    if (parts[i] === '×') terms[terms.length - 1] *= n;
    else if (parts[i] === '÷') terms[terms.length - 1] /= n;
    else { signs.push(parts[i] === '+' ? 1 : -1); terms.push(n); }
  }
  return terms.reduce((total, t, i) => total + (i ? signs[i - 1] * t : t), 0);
}

// A worked example: three pictures of a small field, ending with something sown, in other numbers than the plots it helps with.
function example(frames, den, variants, tag) {
  ok(Array.isArray(frames) && frames.length === 3, tag + ': three pictures');
  if (!Array.isArray(frames) || frames.length !== 3) return;
  const first = frames[0].field || {}, last = frames[2].field || {};
  frames.forEach((f, i) => {
    const pic = f.field || {}, size = pic.size || [0, 0];
    const rects = (pic.mark || []).concat(pic.sown || [], pic.out ? [pic.out] : [], pic.pond ? [pic.pond] : []);
    count.frames++;
    plain(f.text, 30, 170, 'the words of picture ' + (i + 1), tag, true);
    ok(Object.keys(f).sort().join() === 'field,text' && Object.keys(pic).every(k => ['size', 'lines', 'mark', 'show', 'edge', 'out', 'sown', 'tri', 'pond', 'dry', 'note'].includes(k)), tag + ': picture ' + (i + 1) + ' has something in it that no field picture has');
    ok(size.length === 2 && size.every(n => Number.isInteger(n) && n >= 2 && n <= MAX) && same(size, first.size), tag + ': the field drawn must keep one size, 12 by 12 at most');
    ok(rects.every(r => r.length === 4 && r.every(Number.isInteger) && r[2] > 0 && r[3] > 0 && r[0] >= 0 && r[1] >= 0 && r[0] + r[2] <= size[0] && r[1] + r[3] <= size[1]), tag + ': picture ' + (i + 1) + ' draws something outside its field');
    ok(rects.length + (pic.edge ? 1 : 0) + (pic.note ? 1 : 0) >= (i ? 1 : 0), tag + ': picture ' + (i + 1) + ' shows nothing');
    ok(!pic.edge || (Object.keys(pic.edge).length === 1 && (pic.edge.w || pic.edge.h) <= size[pic.edge.w ? 0 : 1]), tag + ': a side laid out in picture ' + (i + 1) + ' does not fit');
    ok(!pic.note || (pic.note.length <= 24 && pic.note.indexOf(DASH) < 0 && !/undefined|NaN/.test(pic.note)), tag + ': the sum under picture ' + (i + 1) + ' is too long or not plain');
    ok(!pic.show || (pic.mark && pic.show.every(k => k < (pic.tri ? 3 : H.plotOutline(pic.mark).length))), tag + ': picture ' + (i + 1) + ' numbers a side its plot does not have');
    const nums = [].concat(...rects.map(r => [r[2], r[3]]), pic.edge ? Object.values(pic.edge) : []).map(num).concat(numbersIn(pic.note || ''));
    ok(!nums.length || nums.some(n => numbersIn(f.text).includes(n)), tag + ': the words of picture ' + (i + 1) + ' name none of its numbers');
    if (pic.pond) ok(pic.pond[0] > 0 && pic.pond[1] > 0 && (pic.mark || pic.sown).some(r => pic.pond[0] + pic.pond[2] < r[0] + r[2] && pic.pond[1] + pic.pond[3] < r[1] + r[3]), tag + ': the pond in picture ' + (i + 1) + ' is not inside its plot');
  });
  ok(!first.sown && !first.out && Array.isArray(last.sown) && last.sown.length >= 1 && !last.out, tag + ': the first picture sets the problem, and the last shows it sown');
  if (!last.sown) return;
  /* the sums in the last picture's words are true of what it shows */
  const beds = last.sown.reduce((a, r) => a + r[2] * r[3], 0) / (last.tri ? 2 : 1) - (last.pond && last.dry ? last.pond[2] * last.pond[3] : 0), r0 = last.sown[0];
  ok(says(frames[2].text, beds) || says(frames[2].text + ' ' + frames[1].text, fenceOf(r0[2], r0[3])), tag + ': the last picture\'s words give neither the beds nor the fence of what is sown');
  frames.forEach((f, i) => (f.text.match(/\d+( [×÷+−] \d+)+ = \d+/g) || []).concat(f.field.note && /=/.test(f.field.note) ? f.field.note.split(', ') : []).forEach(sum => {
    const parts = sum.split(' = ');
    ok(parts.length === 2 && (/\?/.test(sum) || worth(parts[0]) === Number(parts[1])), tag + ': a sum in picture ' + (i + 1) + ' is not true, or cannot be checked: ' + sum);
  }));
  /* other numbers than the plots it helps with */
  variants.forEach((v, level) => {
    const theirs = v.plot ? (v.take ? [v.plot[0], v.take] : v.plot) : answers(v).map(a => [0, 0, a[0], a[1]]);
    ok(!theirs.some(t => last.sown.some(s => same(s, t) || same(s, [t[0], t[1], t[3], t[2]]))), tag + ': it sows one of the field\'s own plots (level ' + (level + 1) + ')');
  });
}

// ---------- what the levels add, across the whole isle ----------
(function () {
  const at = level => [].concat(...dens.map(den => den.beats.map(beat => beat.variants[level])));
  const lens = v => [].concat(...needed(v)), bedsIn = v => v.plot ? Patch.of(v.plot, 0.5).beds() : Math.max(...answers(v).map(a => a[0] * a[1]));
  ok(at(0).every(v => v.grid && lens(v).every(n => n <= 6)), 'level 1 keeps sides to 6 and lets beds be counted');
  ok(at(1).some(v => lens(v).some(n => n > 6)) && at(1).filter(v => v.set).length >= 4 && at(1).every(v => !v.grid && !v.rule), 'level 2 has sides up to 12 and missing sides, and no conditions yet');
  ok(at(2).some(v => v.rule) && at(2).some(v => v.plot && H.plotSides(v).some(s => !s.text)) && at(2).every(v => lens(v).every(Number.isInteger)), 'level 3 brings a fence with a condition and sides that have lost their numbers, in whole beds');
  ok(at(3).some(v => lens(v).includes(2.5)) && at(3).some(v => bedsIn(v) > 100) && [0, 1, 2].every(l => at(l).every(v => lens(v).every(Number.isInteger))), 'level 4 brings half beds, with a side of 2½, and plots of more than 100 beds');
  ok(dens.every(den => den.beats.every(beat => beat.variants.every(v => bedsIn(v) <= 144))), 'no plot holds more than 144 beds');
  ok(at(4).filter(v => v.tri).length >= 3 && at(4).some(v => v.take) && at(4).some(v => v.old && v.old.pond) && [0, 1, 2, 3].every(l => at(l).every(v => !v.tri && !v.take && !(v.old && (v.old.tri || v.old.pond)))), 'level 5, and only level 5, brings plots with three corners and plots with a piece taken away');
  ok(['wall', 'sown', 'wide', 'narrow', 'tall', 'short', 'out', 'small', 'beds', 'fence', 'rule', 'more'].every(why => reasons[why] > 0), 'every reason for a miss should turn up among the wrong plots tried, and these did not: ' + ['wall', 'sown', 'wide', 'narrow', 'tall', 'short', 'out', 'small', 'beds', 'fence', 'rule', 'more'].filter(why => !reasons[why]));
})();

// ---------- the journal ----------
(function () {
  // Every isle's own file gives the journal a name, a power, a line and a word for what the child did. (js/isles.js adds
  // what is said on the way, for the isles it knows, and that is not this isle's file to write.)
  const t = H.ISLE_TEXT[7], parts = ['name', 'power', 'line', 'did'];
  ok(t && t.name === 'Patchwork Downs' && t.power === 'Sow' && parts.every(k => typeof t[k] === 'string'), 'the journal has no entry for isle 7 with a name, a power, a line and what the child did');
  ok(H.ISLE_TEXT.every((x, i) => !x || i === 7 || parts.every(k => k === 'did' || typeof x[k] === 'string')), 'the other isles\' entries in the journal no longer have the parts that this one copies');
  if (!t) return;
  ['name', 'power', 'line', 'did'].forEach(key => plain(t[key], 3, 60, 'the journal\'s ' + key, 'Patchwork Downs'));
  ok(/^[a-z]+( [a-z]+)?$/.test(t.did) && /ed$/.test(t.did.split(' ')[0]), 'what the child did with the power is a word or two in the past');
  ok(H.ISLE_TEXT.every((x, i) => !x || i === 7 || (x.name !== t.name && x.power !== t.power)), 'another isle in the journal has this one\'s name or power');
})();

// ---------- no long dash anywhere in the three files ----------
MINE.map(f => path.join(dir, 'js', f)).concat(__filename).forEach(file => {
  const src = fs.readFileSync(file, 'utf8');
  ok(src.indexOf(DASH) < 0, path.basename(file) + ' holds a long dash');
});

sayAndEnd('Patchwork Downs: ' + dens.length + ' fields, ' + count.variants + ' variants, each sown by legal moves with no miss (' + solving.rects + ' rectangles from ' + solving.tiles + ' tiles in all), ' +
  count.judged + ' sowings judged alike by the rules and by this check, ' + count.wrong + ' wrong plots missed for the right reason and mended, ' + count.plays + ' random games finished, ' +
  count.frames + ' pictures in the worked examples');
