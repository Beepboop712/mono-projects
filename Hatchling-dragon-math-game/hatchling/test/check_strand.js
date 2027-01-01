// Checks the piers of Longstrand without a browser: the rules of a pier (js/line.js), and every den, beat and level
// of the route (js/strand.js). Every variant is solved by a solver that makes only moves the model allows and never
// misses. A plausible wrong leap is shown to be counted, and then mended without starting again. Tile caps are shown to
// force the leap they are there to teach. Numbers are held to their level, and every word a child will read is read.
// It prints what failed, if anything did, then one summary line, and exits with code 1 if anything failed.
//   node hatchling/test/check_strand.js
const path = require('path'), fs = require('fs');
const dir = path.resolve(process.argv[2] || path.join(__dirname, '..'));          // the game to check: this one, unless another is named
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL: ' + msg); } };
const skipped = [];
/* Whatever is thrown while a part is being checked is a failure of that part, and the check goes on to the rest. */
const guard = (tag, part) => { try { part(); } catch (e) { ok(false, tag + ': could not be checked (' + String(e && e.message).split('\n')[0] + ')'); } };
const finish = line => {
  const note = skipped.length ? ' (left to check_logic.js, which names ' + (skipped.length === 1 ? 'it' : 'them') + ': ' + skipped.map(f => 'js/' + f).join(', ') + ' did not load)' : '';
  console.log(line + (fails ? ': ' + fails + ' FAILED' : ': all strand checks passed') + note);
  process.exit(fails ? 1 : 0);
};

// ---------- the scripts check_logic.js loads, and then the pier's own two ----------
/* The list is read out of check_logic.js itself, so that the two checks cannot drift apart: the one that belongs to the
   game being checked, or failing that the one beside this file. Should that file ever load its scripts some other
   way, the list falls back to what it was when this check was last touched.
   The pier's own two files are loaded after the rest, unless check_logic.js has come to name them itself. A script
   of another isle that does not load is no fault of the pier's: it is named in the summary line and left to
   check_logic.js, which cannot run without it. This check fails for it only if the pier cannot be checked at all. */
function shared() {
  const was = ['util.js', 'frac.js', 'ring.js', 'ratio.js', 'balance.js', 'dens.js', 'wood.js', 'sand.js', 'jungle.js', 'frost.js', 'isles.js', 'terrain.js', 'music.js', 'shop.js', 'folk.js', 'cloud.js', 'ending.js', 'replay.js'];
  for (const file of [path.join(dir, 'test', 'check_logic.js'), path.join(__dirname, 'check_logic.js')]) {
    try {
      const src = fs.readFileSync(file, 'utf8'), re = /\[([^\]]*)\]\s*\.forEach\(\s*\(?\s*\w+\s*\)?\s*=>\s*require\(/g, list = [];
      let m;
      while ((m = re.exec(src))) (m[1].match(/['"][^'"]+\.js['"]/g) || []).forEach(s => { if (list.indexOf(s.slice(1, -1)) < 0) list.push(s.slice(1, -1)); });
      if (list.length) return list;
    } catch (e) { /* no such file: try the next */ }
  }
  return was;
}
const list = shared(), own = ['line.js', 'strand.js'].filter(f => list.indexOf(f) < 0);
list.forEach(f => { try { require(path.join(dir, 'js', f)); } catch (e) { skipped.push(f); } });
const H = globalThis.H, before = H && H.DENS ? H.DENS.map(d => d.id) : [];
own.forEach(f => { try { require(path.join(dir, 'js', f)); } catch (e) { ok(false, 'js/' + f + ' did not load: ' + String(e.message).split('\n')[0]); } });
['line.js', 'strand.js'].forEach(f => { if (skipped.indexOf(f) >= 0) ok(false, 'js/' + f + ' did not load'); });
if (!H || !H.LineModel || !H.LINE || !H.DENS || !H.densOn || !H.denById || !H.LEVELS || !H.ISLE_TEXT) { ok(false, 'the pier and its dens are not there to be checked'); finish('Longstrand'); }
process.on('uncaughtException', e => { ok(false, 'the check broke off: ' + String(e && e.message).split('\n')[0]); finish('Longstrand'); });

const DASH = String.fromCharCode(8212), MINUS = '−', num = H.lineNum;
const h = n => Math.round(n * 100);                         // sums are checked in whole hundredths, apart from the model's own
const words = (t, v, m) => typeof t === 'function' ? t(v, m) : t;
const clean = t => typeof t === 'string' && t.indexOf(DASH) < 0 && !/undefined|NaN|null|\s\s/.test(t);
const plain = (t, most) => clean(t) && t.length > 20 && t.length <= most && /[.?]$/.test(t);
/* Every number written in some words. */
function numbers(t) {
  const re = new RegExp(MINUS + '?\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|' + MINUS + '?\\d+(?:\\.\\d+)?', 'g'), out = [];
  let m;
  while ((m = re.exec(t))) out.push(Number(m[0].replace(/,/g, '').replace(MINUS, '-')));
  return out;
}
const says = (t, n) => numbers(t).some(x => h(x) === h(n));
/* Does a leap from a to b cross a multiple of k, or land on one? The mark it starts from does not count. */
const meets = (a, b, k) => b > a ? Math.floor(h(b) / h(k)) > Math.floor(h(a) / h(k)) : Math.ceil(h(b) / h(k)) < Math.ceil(h(a) / h(k));
const orders = list => list.length < 2 ? [list] : [].concat.apply([], list.map((x, i) => orders(list.slice(0, i).concat(list.slice(i + 1))).map(rest => [x].concat(rest))));

// ---------- the solver: it makes only moves the model allows ----------
/* Every handful of `size` tiles, tried on the bench itself: a tile is put down with add and taken back with undo, and
   both are free. Tiles are taken in the order they are offered, so that each handful is tried once.
   found(plan, sum) is told of each handful, and ends the search by returning true. */
function handfuls(m, size, found) {
  return (function go(from, sum) {
    if (m.plan.length === size) return found(m.plan.slice(), sum);
    for (let k = from; k < m.v.tiles.length; k++) {
      if (!m.add(m.v.tiles[k]).ok) continue;
      const stop = go(k, sum + h(m.v.tiles[k]));
      m.undo();
      if (stop) return true;
    }
    return false;
  })(0, 0);
}
/* The fewest tiles that carry the hatchling from where it stands to a mark, or null. Nothing is leapt to find them. */
function fewestTo(m, mark) {
  const need = h(mark) - h(m.at);
  let best = null;
  for (let size = 1; size <= m.room() && !best; size++) handfuls(m, size, (plan, sum) => sum === need && !!(best = plan));
  return best;
}
/* Every handful the bench will hold that makes the leap to a mark. */
function everyWay(m, mark) {
  const need = h(mark) - h(m.at), out = [];
  for (let size = 1; size <= m.room(); size++) handfuls(m, size, (plan, sum) => { if (sum === need) out.push(plan); return false; });
  return out;
}
/* Put these tiles on the bench and leap. */
function send(m, tiles) { return tiles.every(t => m.add(t).ok) ? m.leap() : { ok: false, why: 'a tile was refused' }; }
/* Light lanterns at these marks, in this order, each with the fewest tiles. Returns the leaps made, or what went wrong. */
function play(m, marks) {
  const leaps = [];
  for (const mark of marks) {
    const from = m.at, tiles = fewestTo(m, mark);
    if (!tiles) return 'no tiles on offer make the leap from ' + from + ' to ' + mark;
    const res = send(m, tiles);
    if (!res.ok) return 'the leap from ' + from + ' to ' + mark + ' lit nothing (' + res.why + ')';
    if (res.from !== from || res.to !== mark || m.at !== mark || h(res.leap) !== h(mark) - h(from) || m.plan.length || !m.lit[res.i] || h(m.v.lamps[res.i]) !== h(mark)) return 'the leap to ' + mark + ' was not reported as it was made';
    leaps.push({ from: from, to: mark, tiles: tiles });
  }
  return leaps;
}
/* The marks a child would make for, worked out only from what the child is told: a hidden lantern from its journey,
   the nearest lantern from how far each one is. */
function targets(v) {
  if (v.trip) return [(h(v.at) - v.trip.reduce((s, leg) => s + h(leg), 0)) / 100];
  if (v.near) return [v.lamps.slice().sort((a, b) => Math.abs(h(a) - h(v.at)) - Math.abs(h(b) - h(v.at)))[0]];
  return v.lamps.slice();
}

// ---------- the rules of a pier ----------
guard('the rules of a pier', function () {
  const M = H.LineModel, ROOM = H.LINE.ROOM;
  const v = { at: 36, lamps: [59, 46, 64], tiles: [10, 1, -1, -10], ends: [30, 70], post: 10 };
  let m = new M(v), r, i;
  ok(m.at === 36 && m.lit.join() === 'false,false,false' && !m.plan.length && !m.trail.length && !m.done && m.mistakes === 0 && m.left() === 3 && m.room() === ROOM && m.total() === 0,
    'a pier starts with the hatchling on its mark, every lantern dark and the bench empty');
  /* tiles are free */
  ok(m.can(5).why === 'none' && m.add(5).ok === false && m.add(0).why === 'none' && !m.plan.length, 'a tile that is not on offer is refused');
  ok(m.add(10).ok && m.add(10).ok && m.add(1).ok && m.total() === 21 && m.plan.join() === '10,10,1' && m.room() === ROOM - 3, 'the leap is the sum of the tiles on the bench');
  ok(m.undo() && m.total() === 20 && m.undo() && m.undo() && !m.undo() && m.total() === 0 && m.mistakes === 0, 'tiles are taken back one at a time, the last first');
  for (i = 0; i < ROOM; i++) m.add(i % 2 ? -1 : 1);
  r = m.add(10);
  ok(m.plan.length === ROOM && !r.ok && r.why === 'cap' && r.cap === ROOM && m.room() === 0 && m.mistakes === 0 && /first\.$/.test(H.lineRefused(r)), 'the bench holds so many tiles, and one more is refused without counting');
  /* leaps that cannot be made */
  r = m.leap();
  ok(!r.ok && r.why === 'still' && m.canLeap().why === 'still' && m.plan.length === ROOM && m.clear() && !m.plan.length && !m.clear(), 'tiles that add up to nothing make no leap, and the bench can be cleared');
  ok(m.leap().why === 'empty' && m.canLeap().why === 'empty', 'an empty bench makes no leap');
  [10, 10, 10, 10].forEach(t => m.add(t)); r = m.leap();
  ok(!r.ok && r.why === 'off' && r.end === 70 && m.plan.length === 4 && m.at === 36, 'a leap past the far end of the pier is refused');
  m.clear(); m.add(-10); r = m.leap();
  ok(!r.ok && !r.miss && r.why === 'off' && r.end === 30 && m.mistakes === 0 && m.trail.length === 0, 'and so is a leap back past its first mark: neither is counted, and neither is called a miss');
  ok(['empty', 'still', 'off', 'lit', 'cap'].every(why => plain(H.lineRefused({ why: why, cap: 3, end: 70, i: 0 }), 120)) && H.lineRefused({ why: 'none' }) === '' && /3 tiles/.test(H.lineRefused({ why: 'cap', cap: 3 })) && /1 tile /.test(H.lineRefused({ why: 'cap', cap: 1 })),
    'every refusal has something plain to say');
  /* misses */
  m.clear(); m.add(10); m.add(10); r = m.leap();
  ok(!r.ok && r.miss === true && !r.near && r.why === 'short' && r.i === 0 && r.off === 3 && r.from === 36 && r.to === 56 && r.leap === 20 && m.mistakes === 1 && m.at === 36 && m.plan.join() === '10,10' && m.lit.indexOf(true) < 0,
    'a leap that lands before the lantern is a miss: it is counted, the hatchling is back on its mark and the tiles are still on the bench');
  ok(H.lineMiss(r) === 'A leap of +20 from 36 lands on 56. The lantern hangs further on.', 'a miss says where the leap landed and which way the lantern lies');
  [1, 1, 1, 1].forEach(t => m.add(t)); r = m.leap();
  ok(!r.ok && r.miss && r.why === 'past' && r.i === 0 && r.off === 1 && r.to === 60 && m.mistakes === 2 && m.plan.length === 6 && /past the lantern\.$/.test(H.lineMiss(r)), 'a leap that goes over the lantern is a miss as well');
  m.clear(); m.add(-1); r = m.leap();
  ok(!r.ok && r.miss && r.why === 'away' && r.i === 1 && r.off === 11 && r.to === 35 && r.leap === -1 && m.mistakes === 3 && /other way\.$/.test(H.lineMiss(r)), 'and so is a leap the wrong way');
  ok(!says(H.lineMiss(r), r.off) && /^A leap of −1 from 36 lands on 35\. /.test(H.lineMiss(r)), 'a miss never says how far off it was');
  /* lighting */
  m.clear(); m.add(10); r = m.leap();
  ok(r.ok && !r.miss && r.i === 1 && r.from === 36 && r.to === 46 && r.leap === 10 && r.tiles.join() === '10' && r.left === 2 && m.at === 46 && !m.plan.length && m.lit.join() === 'false,true,false' && !m.done && m.mistakes === 3,
    'a leap onto a dark lantern lights it, and the hatchling stays there with an empty bench');
  ok(H.lineLit(r) === 'Alight! 36 + 10 = 46. 2 more lanterns.', 'a lantern that lights says its sum, and how many are left');
  r = send(m, [10, 1, 1, 1]);
  ok(r.ok && r.i === 0 && r.from === 46 && r.to === 59 && r.left === 1 && m.at === 59 && H.lineLit(r) === 'Alight! 46 + 13 = 59. One more lantern.', 'the next leap begins from the lantern just lit');
  r = send(m, [-10, -1, -1, -1]);
  ok(!r.ok && !r.miss && r.why === 'lit' && r.i === 1 && m.mistakes === 3 && m.at === 59 && m.plan.length === 4, 'a leap onto a lantern that is alight is refused, and costs nothing');
  m.clear(); r = send(m, [1, 1, 1, 1, 1]);
  ok(r.ok && r.i === 2 && r.left === 0 && m.done && m.left() === 0 && H.lineLit(r) === 'Alight! 59 + 5 = 64.', 'the last lantern finishes the pier');
  ok(m.add(1).why === 'done' && m.leap().why === 'done' && m.canLeap().why === 'done' && !m.undo() && !m.clear() && m.mistakes === 3, 'and then nothing more changes');
  ok(m.trail.map(l => l.from + '>' + l.to + ':' + l.tiles.length).join() === '36>46:1,46>59:4,59>64:5' && H.lineAfter(v, m) === '36 + 10 = 46. Then 46 + 13 = 59. Then 59 + 5 = 64.', 'the leaps that lit lanterns are kept, in order');
  m.reset();
  ok(m.at === 36 && m.lit.indexOf(true) < 0 && !m.plan.length && !m.trail.length && !m.done && m.mistakes === 3 && m.left() === 3, 'starting again keeps the misses');

  /* tenths and hundredths add up exactly, and a cap on the tiles */
  const d = { at: 2.35, lamps: [3.33], tiles: [1, 0.1, 0.01, -0.01], ends: [2.3, 3.4], post: 0.1, step: 0.01, cap: 3 };
  m = new M(d);
  ok(m.room() === 3 && H.lineRoom(d) === 3 && m.add(0.1).ok && m.add(0.1).ok && m.add(0.1).ok && m.total() === 0.3 && m.room() === 0, 'three tenths are 0.3, not nearly 0.3');
  r = m.add(0.01);
  ok(!r.ok && r.why === 'cap' && r.cap === 3 && m.plan.length === 3 && m.mistakes === 0, 'a tile past the cap is refused without counting');
  r = m.leap();
  ok(!r.ok && r.why === 'short' && r.to === 2.65 && r.off === 0.68 && m.mistakes === 1 && m.at === 2.35, 'a leap of 0.3 from 2.35 lands on 2.65');
  m.clear(); r = send(m, [1, -0.01, -0.01]);
  ok(r.ok && r.to === 3.33 && r.leap === 0.98 && m.done && H.lineAfter(d, m) === '2.35 + 1 − 0.02 = 3.33. So 2.35 + 0.98 = 3.33.', 'a jump of 1 and two steps back of 0.01 make a leap of 0.98');
  ok(H.lineAdd(0.1, 0.2) === 0.3 && H.lineAdd(2.35, 0.98) === 3.33 && H.lineAdd(-4, 4) === 0 && H.lineAdd(12, -33) === -21 && H.lineStones(3.36, [0.1, 0.1, 0.01]).join() === '3.46,3.56,3.57' && H.lineStones(8, [-10, -10, 1]).join() === '-2,-12,-11',
    'numbers on a pier add exactly');

  /* the nearest of two lanterns */
  const n = { at: 37, lamps: [30, 40], tiles: [1, -1], ends: [30, 40], post: 10, near: true };
  m = new M(n);
  ok(H.lineWanted(n).join() === 'false,true' && H.lineWanted(v).join() === 'true,true,true' && m.left() === 1, 'where the nearest is asked for, only one lantern is to be lit');
  r = send(m, [-1, -1, -1, -1, -1, -1, -1]);
  ok(!r.ok && r.miss && r.near === true && r.why === 'far' && r.i === 0 && r.to === 30 && r.off === undefined && m.mistakes === 1 && m.at === 37 && m.plan.length === 7 && m.lit.indexOf(true) < 0, 'the lantern that is further off will not light: landing on it is a miss');
  ok(H.lineMiss(r) === 'From 37 to 30 is 7. That lantern will not light, because the other one is nearer.', 'and the miss says how far it was');
  m.clear(); r = send(m, [-1, -1]);
  ok(!r.ok && r.miss && r.near === true && r.why === 'short' && r.i === 0 && r.to === 35 && m.mistakes === 2 && H.lineMiss(r) === 'A leap of ' + MINUS + '2 from 37 lands on 35. No lantern hangs on that mark. Leap all the way to the nearest one.',
    'a miss between two lanterns is measured against the one the leap was making for, and its words do not say which way the nearest lies');
  m.clear(); r = send(m, [1, 1, 1, 1]);
  ok(!r.ok && r.why === 'off' && m.mistakes === 2, 'a leap past a lantern at the end of the pier would land in the water');
  m.clear(); r = send(m, [1, 1, 1]);
  ok(r.ok && r.i === 1 && r.left === 0 && m.done && m.lit.join() === 'false,true' && H.lineAfter(n, m) === '37 is 3 from 40 and 7 from 30. To the nearest ten, 37 is 40.', 'the nearest lantern finishes the pier, and the other stays dark');

  /* numbers and jumps in writing */
  ok(num(3000) === '3,000' && num(10000) === '10,000' && num(999) === '999' && num(-12) === MINUS + '12' && num(2.5) === '2.5' && num(0.05) === '0.05' && num(3.3) === '3.3' && num(1234.5) === '1,234.5' && num(0) === '0' && num(-0.3) === MINUS + '0.3' && num(-2700) === MINUS + '2,700',
    'numbers are written as a pier writes them');
  ok(H.lineJump(10) === '+10' && H.lineJump(-0.1) === MINUS + '0.1' && H.lineJump(1000) === '+1,000' && H.lineJump(0) === '0' && H.lineJumpWords(10) === '10 forward' && H.lineJumpWords(-0.01) === '0.01 back', 'a jump is written with its sign, and said as forward or back');
  ok(H.lineUnit(10) === 'ten' && H.lineUnit(-100, true) === 'hundreds' && H.lineUnit(1000) === 'thousand' && H.lineUnit(1) === 'one' && H.lineUnit(0.1) === 'tenth' && H.lineUnit(-0.01, true) === 'hundredths' && H.lineUnit(7) === '', 'sizes of jump have names');
  ok(H.lineEq(36, 59) === '36 + 23 = 59' && H.lineEq(73, 41) === '73 ' + MINUS + ' 32 = 41' && H.lineEq(-14, 9) === MINUS + '14 + 23 = 9' && H.lineEq(12, -21) === '12 ' + MINUS + ' 33 = ' + MINUS + '21' && H.lineEq(2.35, 3.33) === '2.35 + 0.98 = 3.33',
    'a leap is written as a number sentence');

  /* the fewest tiles, the plain way, and a whole pier */
  const one = { at: 36, lamps: [59], tiles: [10, 1, -1, -10], ends: [30, 70], post: 10 }, capped = { at: 37, lamps: [46], tiles: [10, 1, -1], ends: [30, 60], post: 10, cap: 2 };
  ok(H.lineTiles(one, 23).join() === '10,10,1,1,1' && H.lineTiles(one, -19).join() === '-10,-10,1' && H.lineTiles(one, 26).join() === '10,10,10,-1,-1,-1,-1' && H.lineTiles(one, 0) === null, 'the fewest tiles for a leap, big jumps first');
  ok(H.lineTiles(capped, 9).join() === '10,-1' && H.lineTiles(capped, 8) === null && H.lineTiles({ tiles: [10, 1] }, 130) === null && H.lineTiles({ tiles: [10] }, 15) === null, 'and none where the leap will not hold enough, or no sum of the tiles makes it');
  ok(H.lineWay(one, 26).join() === '10,10,1,1,1,1,1,1' && H.lineWay(one, -19).join() === '-10,-1,-1,-1,-1,-1,-1,-1,-1,-1' && H.lineWay(capped, 9).join() === '10,-1' && H.lineWay(one, 0) === null,
    'the plain way counts on or counts back, unless the leap will not hold that many tiles');
  let sol = H.lineSolve(v);
  ok(sol.map(s => s.to).join() === '46,59,64' && sol.reduce((s, x) => s + x.tiles.length, 0) === 10 && H.lineSolve(v, { at: 46, lit: [false, true, false] }).map(s => s.to).join() === '59,64' && H.lineSolve({ at: 36, lamps: [59], tiles: [10] }) === null && H.lineSolve(n).map(s => s.to).join() === '40',
    'a pier is finished in the order that takes the fewest tiles, from the start or from where it stands');

  /* what is drawn */
  const blank = { at: 61, lamps: [36], tiles: [10, 1, -1, -10], ends: [30, 90], post: 10, blank: true, trip: [25] }, two = { at: 63, lamps: [37], tiles: [10, 1, -1, -10], ends: [30, 90], post: 10, blank: true, trip: [30, -4] };
  let marks = H.lineMarks(v), at = k => marks.filter(x => x.n === k)[0];
  ok(marks.length === 41 && marks[0].n === 30 && marks[0].x === 0 && marks[40].n === 70 && marks[40].x === 1 && marks[20].x === 0.5 && marks.filter(x => x.post).map(x => x.text).join() === '30,40,50,60,70', 'a pier has a mark for every step and a numbered post at every ten');
  ok(at(36).here && at(36).text === '36' && at(59).lamp === 0 && at(59).text === '59' && at(46).lamp === 1 && at(37).text === '' && at(37).lamp === -1 && !at(37).here && marks.filter(x => x.here).length === 1, 'the hatchling and the lanterns stand on their marks, and say their numbers');
  m = new M(v); send(m, [10]); marks = H.lineMarks(v, m);
  ok(at(46).here && !at(36).here && at(36).text === '36' && H.lineMarks(v, { at: 46, lit: [] }).filter(x => x.here)[0].n === 46, 'the hatchling moves, and the mark where it began keeps its number');
  ok(H.lineX(v, 30) === 0 && H.lineX(v, 70) === 1 && H.lineX(v, 46) === 0.4 && marks.every(x => x.x === H.lineX(v, x.n)) && H.lineX({ ends: [-20, 20] }, -10) === 0.25 && H.lineX({ ends: [2.4, 2.5] }, 2.43) === 0.3, 'any number has its place along the pier');
  marks = H.lineMarks(blank);
  ok(marks.filter(x => x.text).map(x => x.n + ':' + x.text).join() === '36:?,61:61' && marks.filter(x => x.post).length === 7, 'on a blank pier only the hatchling and the lantern say anything, and a hidden lantern says a question mark');
  m = new M(blank); r = send(m, [10, 10, 1, 1, 1, 1, 1]);
  ok(!r.ok && r.why === 'away' && r.to === 86 && m.mistakes === 1, 'making a journey again, and not undoing it, is a miss');
  m.clear(); send(m, H.lineTiles(blank, -25)); marks = H.lineMarks(blank, m);
  ok(m.done && at(36).text === '36' && at(36).here && at(61).text === '61' && H.lineAfter(blank, m) === '36 + 25 = 61. The journey began at 36.', 'a hidden lantern says its number once it is lit');

  /* dragon sight */
  let s = H.lineSight(one);
  ok(s.marks.join() === '46,56,57,58' && s.hops.join() === '10,10,1,1,1' && s.to === 0 && s.half === null && plain(s.text, 170), 'dragon sight lights the stepping stones of the plain way, and not the lantern\'s own mark');
  s = H.lineSight(capped);
  ok(s.marks.join() === '47' && s.hops.join() === '10,-1' && /past it/.test(s.text), 'where a cap forbids the plain way, it shows the way past the lantern and back');
  s = H.lineSight(n);
  ok(s.marks.join() === '35' && s.half === 35 && !s.hops.length && s.to === -1 && /35/.test(s.text) && !/37/.test(s.text), 'where the nearest is asked for, it shows the halfway mark and no more');
  s = H.lineSight(two);
  ok(s.hops.join() === '1,1,1,1,-10,-10,-10' && s.marks.join() === '64,65,66,67,57,47' && /last part/.test(s.text) && H.lineSight(blank).marks.join() === '51,41,40,39,38,37' && !/last part/.test(H.lineSight(blank).text), 'a journey is shown walked backwards, its last part first');
  m = new M(v); send(m, [10]);
  ok(H.lineSight(v).marks.length === 0 && /single jump/.test(H.lineSight(v).text) && H.lineSight(v, m).to === 0 && H.lineSight(v, m).marks.join() === '56,57,58', 'dragon sight follows the hatchling to the nearest dark lantern');

  /* the rune and the tip */
  ok(H.lineRune(one) === '36 + ? = 59' && H.lineRune({ at: 73, lamps: [41], tiles: [-10, -1] }) === '73 ' + MINUS + ' ? = 41' && H.lineRune(n) === '37 is nearest to ?' && H.lineRune(blank) === '? + 25 = 61' && H.lineRune(two) === '? + 30 ' + MINUS + ' 4 = 63',
    'a pier is written as a number sentence with a question mark');
  ok(H.lineRune(v, m) === '46 + ? = 59' && (send(m, [10, 1, 1, 1]), send(m, [1, 1, 1, 1, 1]), H.lineRune(v, m)) === '59 + 5 = 64', 'the rune follows the hatchling, and ends with the last leap made');
  /* what is said at the end of one plain leap */
  const said = (variant, tiles) => { const t = new M(variant); send(t, tiles); return H.lineAfter(variant, t); };
  ok(said(one, [10, 10, 1, 1, 1]) === '36 + 23 = 59: 2 tens and 3 ones on.' && said(one, [1, 10, 1, 10, 1]) === '36 + 23 = 59: 2 tens and 3 ones on.' && said(one, [10, 10, 10, -1, -1, -1, -1, -1, -1, -1]) === '36 + 23 = 59.',
    'one plain leap ends with its jumps counted by size, unless they went both ways');
  ok(said({ at: 73, lamps: [62], tiles: [-10, -1], ends: [60, 80], post: 10 }, [-10, -1]) === '73 ' + MINUS + ' 11 = 62: 1 ten and 1 one back.' && said({ at: 2.4, lamps: [4.7], tiles: [1, 0.1], ends: [2, 6], post: 1, step: 0.1 }, [1, 1, 0.1, 0.1, 0.1]) === '2.4 + 2.3 = 4.7: 2 ones and 3 tenths on.' &&
    said({ at: 38, lamps: [62], tiles: [10, 1], ends: [30, 70], post: 10, blank: true }, [10, 10, 1, 1, 1, 1]) === '38 and 62 are 24 apart: 38 + 24 = 62.', 'and the count is said in the pier\'s own sizes, and gives way to how far apart on a blank pier');
  m = new M(capped);
  ok(H.lineTip(m) === 'Choose jump tiles. The leap is their sum. One leap holds 2 tiles at most here.' && (m.add(10), H.lineTip(m)) === 'The leap is +10 so far. Room for 1 more tile.' && (m.add(-1), H.lineTip(m)) === 'The leap is +9 so far. No more tiles fit.' && (m.leap(), H.lineTip(m)) === 'The lantern is alight.',
    'the tip says what is on the bench, and how much more a capped leap will hold');
  m = new M(one);
  ok(H.lineTip(m) === 'Choose jump tiles. The leap is their sum.' && (m.add(1), m.add(-1), H.lineTip(m)) === 'The tiles add up to nothing so far.' && (m.add(10), H.lineTip(m)) === 'The leap is +10 so far.', 'and says nothing of room where there is plenty');
});

// ---------- Longstrand: every pier, every beat, every level ----------
const LEVEL = [
  { what: 'up to 100, in tens and ones', lo: 0, hi: 100, steps: [1], sizes: [10, 1] },
  { what: 'up to 1,000, with hundreds', lo: 0, hi: 1000, steps: [1, 10], sizes: [100, 10, 1], meet: 100 },
  { what: 'up to 10,000, across thousands', lo: 0, hi: 10000, steps: [1, 10, 100], sizes: [1000, 100, 10, 1], meet: 1000 },
  { what: 'tenths and hundredths', lo: 0, hi: 100, steps: [0.1, 0.01], sizes: [1, 0.1, 0.01] },
  { what: 'below zero', lo: -100, hi: 100, steps: [1], sizes: [10, 1] }
];
const piers = H.densOn(6);
let variants = 0, leapsMade = 0, tilesUsed = 0, mended = 0, caps = 0, examples = 0, longest = 0;
(function () {
  ok(piers.map(d => d.id).join() === 'leap1,leap2,leap3,leap4,leap5,leapElder' && piers.every(d => d.isle === 6 && d.power === 'leap') && piers.slice(0, 5).every((d, k) => d.kind === 'den' && d.slot === k) && piers[5].kind === 'elder',
    'Longstrand has five piers in their places and the Great Pier, all for the Leap power');
  ok(piers.every(d => clean(d.name) && clean(d.skill) && plain(d.detail, 140) && /^Grades? \d/.test(d.grade) && d.claws >= 1 && d.claws <= 3 && H.denById(d.id) === d), 'every pier has a name, a skill, a line for the journal and its claws');
  ok(['id', 'name', 'skill'].every(k => new Set(piers.map(d => d[k])).size === piers.length && H.DENS.every(d => d.isle === 6 || piers.every(p => p[k] !== d[k]))), 'a pier shares an id, a name or a skill with another den, here or on another isle');
  if (own.indexOf('strand.js') >= 0) ok(H.DENS.length === before.length + 6 && before.every((id, k) => H.DENS[k].id === id), 'the dens of the other isles are as they were');
  const t = H.ISLE_TEXT[6];
  ok(!!t && t.name === 'Longstrand' && t.power === 'Leap' && clean(t.line) && t.line.length > 20 && t.line.length <= 60 && typeof t.did === 'string' && t.did.length > 3 && /^[a-z ]+$/.test(t.did), 'the journal knows Longstrand, its power, and what the child did with it');

  const seen = new Set();
  piers.forEach(den => {
    const elder = den.kind === 'elder', sizesAsked = [], stepsAt4 = new Set();
    ok(den.beats.length === (elder ? 3 : 2), den.id + ': a pier has two beats, and the Great Pier three');
    den.beats.forEach((beat, bi) => {
      ok(beat.variants.length === H.LEVELS, den.id + ' beat ' + (bi + 1) + ': one variant for each level');
      ok(typeof beat.rune === 'function', den.id + ' beat ' + (bi + 1) + ': no rune');
      beat.variants.forEach((v, level) => guard(den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1), () => {
        const tag = den.id + ' beat ' + (bi + 1) + ' level ' + (level + 1), L = LEVEL[level], step = v.step || 1, key = v.at + '|' + v.lamps.join();
        const all = [v.at].concat(v.lamps, v.tiles, v.ends, [v.post], v.trip || []), count = (h(v.ends[1]) - h(v.ends[0])) / h(step) + 1;
        variants++;
        ok(!seen.has(key), tag + ': the same pier is set twice'); seen.add(key);
        ok(!seen.has(level + ' from ' + v.at), tag + ': another pier of this level starts from the same mark'); seen.add(level + ' from ' + v.at);

        /* the shape of a variant */
        ok(all.every(x => typeof x === 'number' && isFinite(x)) && v.lamps.length >= 1 && v.lamps.length <= 3 && v.ends.length === 2 && v.ends[0] < v.ends[1] && v.post > 0, tag + ': a number is missing');
        ok([100, 10, 1, 0.1, 0.01].indexOf(step) >= 0 && all.every(x => Math.abs(x * 100 - h(x)) < 1e-9 && h(x) % h(step) === 0), tag + ': a number is not a whole count of steps, so a leap could land between marks');
        ok(v.ends.every(x => h(x) % h(v.post) === 0) && h(v.post) > h(step), tag + ': the pier does not begin and end at a post');
        ok(count >= 11 && count <= H.LINE.MARKS && H.lineMarks(v).length === count, tag + ': a pier of ' + count + ' marks cannot be drawn');
        ok([v.at].concat(v.lamps).every(x => x >= v.ends[0] && x <= v.ends[1]) && new Set([v.at].concat(v.lamps).map(h)).size === v.lamps.length + 1, tag + ': the hatchling and the lanterns do not each have a mark of their own on the pier');
        ok(v.tiles.length >= 2 && v.tiles.length <= 4 && new Set(v.tiles).size === v.tiles.length && v.tiles.every(x => H.lineUnit(x) !== ''), tag + ': between two and four different jumps are on offer, each a ten, a one, or the like');
        ok(v.cap === undefined || (Number.isInteger(v.cap) && v.cap >= 1 && v.cap < H.LINE.ROOM), tag + ': a cap that caps nothing');
        ok(Object.keys(v).every(k => ['at', 'lamps', 'tiles', 'ends', 'post', 'step', 'cap', 'blank', 'near', 'trip', 'ask', 'hint1'].indexOf(k) >= 0), tag + ': a field the pier does not know');

        /* numbers stay inside the level's range */
        ok(v.ends[0] >= L.lo && v.ends[1] <= L.hi && L.steps.indexOf(step) >= 0 && v.tiles.every(x => L.sizes.indexOf(Math.abs(x)) >= 0), tag + ': level ' + (level + 1) + ' is ' + L.what + ', and this pier is not');
        if (level === 1 || level === 2) ok(v.ends[1] > L.hi / 10, tag + ': the numbers are no bigger than the level below has');
        if (level === 3) { stepsAt4.add(step); ok(!Number.isInteger(v.at), tag + ': the hatchling stands on a whole number'); }
        if (level === 4) ok(v.ends[0] < 0 && (v.near ? v.at < 0 : true), tag + ': the pier does not run below zero');

        /* solved, with only legal moves and no miss: in the order the lanterns are named, and in every other order */
        const want = targets(v), m = new H.LineModel(v), leaps = play(m, want);
        ok(typeof leaps !== 'string', tag + ': ' + leaps);
        if (typeof leaps === 'string') return;
        ok(m.done && m.mistakes === 0 && m.left() === 0 && m.trail.length === want.length && m.lit.every((lit, k) => lit === want.some(x => h(x) === h(v.lamps[k]))), tag + ': the solver did not finish the pier cleanly');
        leapsMade += leaps.length; leaps.forEach(l => { tilesUsed += l.tiles.length; longest = Math.max(longest, l.tiles.length); });
        ok(leaps.every(l => l.tiles.length <= 7), tag + ': a leap needs more than seven tiles');
        const totals = orders(want).map(o => { const t = play(new H.LineModel(v), o); return typeof t === 'string' ? -1 : t.reduce((s, l) => s + l.tiles.length, 0); });
        ok(totals.every(t => t > 0), tag + ': the lanterns cannot be lit in every order');
        const sol = H.lineSolve(v);
        ok(!!sol && sol.reduce((s, l) => s + l.tiles.length, 0) === Math.min.apply(null, totals) && sol.map(l => h(l.to)).sort().join() === want.map(h).sort().join(), tag + ': lineSolve does not find the way with the fewest tiles');
        ok(leaps.every(l => { const t = H.lineTiles(v, (h(l.to) - h(l.from)) / 100); return !!t && t.length === l.tiles.length && t.reduce((s, x) => s + h(x), 0) === h(l.to) - h(l.from); }), tag + ': lineTiles does not find the fewest tiles');
        const jumps = leaps.map(l => Math.abs(h(l.to) - h(l.from)) / 100);
        if (!v.near) jumps.forEach(j => { ok(sizesAsked.every(x => x.level !== level || x.beat === bi || x.j !== j), tag + ': two beats of this pier ask for the same leap'); sizesAsked.push({ level: level, beat: bi, j: j }); });

        /* what the level adds is really there */
        if (L.meet) ok(leaps.some(l => meets(l.from, l.to, L.meet)), tag + ': no leap crosses a ' + H.lineUnit(L.meet) + ' or lands on one');
        if (level === 4 && !v.near) ok(leaps.some(l => l.from * l.to < 0), tag + ': no leap crosses zero');

        /* what each pier is there to teach is forced by its numbers */
        const ahead = v.lamps.every(x => x > v.at), behind = v.lamps.every(x => x < v.at), fwd = v.tiles.some(x => x > 0), back = v.tiles.some(x => x < 0);
        ok(!!v.cap === (den.id === 'leap3') && !!v.near === (den.id === 'leap5') && !!v.trip === elder && !!v.blank === (den.id === 'leap4' || elder), tag + ': a cap, a nearest lantern, mist or a journey on the wrong pier');
        if (den.id === 'leap1') ok(ahead && v.lamps.length === bi + 1 && v.lamps.every((x, k) => !k || x > v.lamps[k - 1]) && (bi > 0 || !back), tag + ': Cockle Pier counts on, to one lantern with only jumps forward, and then to two');
        if (den.id === 'leap2') ok(behind && v.lamps.length === bi + 1 && v.lamps.every((x, k) => !k || x < v.lamps[k - 1]) && (bi > 0 || !fwd), tag + ': Ebb Tide Pier counts back, to one lantern with only jumps back, and then to two');
        if (den.id === 'leap3' || den.id === 'leap4') ok(v.lamps.length === 1 && (bi === 0 ? ahead : behind) && fwd && back, tag + ': one lantern, ahead in the first beat and behind in the second, with jumps both ways');
        if (den.id === 'leap4' || elder || v.lamps.length > 1 && !v.near) ok(v.tiles.length === 4 && v.tiles.every(x => v.tiles.indexOf(-x) >= 0), tag + ': every jump is offered both ways, so that the tiles give nothing away and no order of lighting is a dead end');
        if (!v.cap) {       // the plain way, all in one direction, is always open
          ok(leaps.every(l => { const w = H.lineWay(v, (h(l.to) - h(l.from)) / 100); return !!w && w.length <= 9 && w.every(x => x * (l.to - l.from) > 0); }), tag + ': counting on or back the plain way does not fit on the bench');
        }

        /* a tile cap: only a leap past the lantern and a step back will do */
        if (v.cap) {
          caps++;
          const ways = everyWay(new H.LineModel(v), v.lamps[0]), dir = v.lamps[0] > v.at ? 1 : -1;
          const free = { at: v.at, lamps: v.lamps, tiles: v.tiles.filter(x => x * dir > 0), ends: v.ends, post: v.post, step: v.step }, direct = fewestTo(new H.LineModel(free), v.lamps[0]);
          ok(leaps[0].tiles.length === v.cap, tag + ': the cap is looser than the shortest leap, which takes ' + leaps[0].tiles.length + ' tiles');
          ok(ways.length >= 1 && ways.every(w => w.some(x => x > 0) && w.some(x => x < 0)), tag + ': the cap can be met without a step back');
          ok(free.tiles.length >= 1 && (direct === null || direct.length > v.cap), tag + ': counting ' + (dir > 0 ? 'on' : 'back') + ' fits under the cap, so nothing is learned');
          ok(Math.abs(leaps[0].tiles.filter(x => x * dir > 0).reduce((s, x) => s + h(x), 0)) > Math.abs(h(v.lamps[0]) - h(v.at)), tag + ': the big jumps do not go past the lantern');
          const full = new H.LineModel(v);
          leaps[0].tiles.forEach(x => full.add(x));
          const r = full.add(v.tiles[0]);
          ok(!r.ok && !r.miss && r.why === 'cap' && r.cap === v.cap && full.plan.length === v.cap && full.mistakes === 0 && plain(H.lineRefused(r), 120) && says(H.lineRefused(r), v.cap), tag + ': a tile past the cap is not refused, or is counted');
        }

        /* the nearest of two lanterns */
        if (v.near) {
          const lo = Math.min.apply(null, v.lamps), up = Math.max.apply(null, v.lamps), unit = H.lineUnit(up - lo);
          ok(v.lamps.length === 2 && lo === v.ends[0] && up === v.ends[1] && v.at > lo && v.at < up, tag + ': Twin Lantern Pier runs from one lantern to the other, with the hatchling between');
          ok(Math.abs(h(v.at) - h(lo)) !== Math.abs(h(up) - h(v.at)) && (bi === 0 ? want[0] === up : want[0] === lo), tag + ': the nearest lantern is ahead in the first beat and behind in the second, and never a tie');
          ok(unit !== '' && (h(lo) + h(up)) % (2 * h(step)) === 0, tag + ': the lanterns are not a round number apart, with a mark halfway');
        }

        /* a journey to undo */
        if (v.trip) {
          const began = want[0], again = (h(v.at) + v.trip.reduce((s, leg) => s + h(leg), 0)) / 100, path = H.lineStones(began, v.trip);
          ok(v.lamps.length === 1 && h(v.lamps[0]) === h(began) && h(path[path.length - 1]) === h(v.at), tag + ': the lantern does not hang where the journey began');
          ok(path.every(x => x >= v.ends[0] && x <= v.ends[1]) && again >= v.ends[0] && again <= v.ends[1], tag + ': the journey, or the journey made again, runs off the pier');
          ok(v.trip.length === (bi === 2 ? 2 : 1) && (bi === 0 ? v.trip[0] > 0 : (bi === 1 ? v.trip[0] < 0 : v.trip[0] * v.trip[1] < 0)), tag + ': the Great Pier asks for a journey forward, then one back, then one in two parts that go opposite ways');
        }

        /* a plausible wrong leap is a miss, and it is mended without starting again */
        const first = leaps[0].tiles, tries = [], lands = tiles => (h(v.at) + tiles.reduce((s, x) => s + h(x), 0)) / 100;
        const open = x => x !== v.at && x >= v.ends[0] && x <= v.ends[1] && v.lamps.every(y => h(y) !== h(x));       // a mark a leap can land on and light nothing
        /* one tile of the right leap is forgotten: the last one chosen, or failing that any other */
        const lost = first.map((x, k) => first.length - 1 - k).filter(k => open(lands(first.filter((x, j) => j !== k))))[0];
        if (lost !== undefined) tries.push({ what: 'one tile forgotten', tiles: first.filter((x, j) => j !== lost), why: ['short', 'past', 'away'], mend: t => t.add(first[lost]).ok });
        const more = first.concat([v.tiles.filter(x => x * (want[0] - v.at) > 0).sort((a, b) => Math.abs(a) - Math.abs(b))[0]]), over = lands(more);
        if (!v.cap && open(over)) tries.push({ what: 'one tile too many', tiles: more, why: ['past'], mend: t => t.undo() });
        if (v.near) tries.push({ what: 'the lantern that is further off', tiles: fewestTo(new H.LineModel(v), v.lamps.filter(x => x !== want[0])[0]), why: ['far'], mend: t => t.clear() && first.every(x => t.add(x).ok) });
        if (v.trip) tries.push({ what: 'the journey made again', tiles: fewestTo(new H.LineModel(v), (h(v.at) + v.trip.reduce((s, leg) => s + h(leg), 0)) / 100), why: ['away'], mend: t => t.clear() && first.every(x => t.add(x).ok) });
        ok(tries.length >= 1 && tries.every(t => !!t.tiles), tag + ': no plausible wrong leap could be made');
        tries.filter(t => !!t.tiles).forEach(t => {
          const w = new H.LineModel(v), r = send(w, t.tiles), said = r.ok === false && r.to !== undefined ? H.lineMiss(r) : '';
          ok(!r.ok && r.miss === true && !!r.near === !!v.near && t.why.indexOf(r.why) >= 0 && w.mistakes === 1 && w.at === v.at && w.plan.join() === t.tiles.join() && w.lit.indexOf(true) < 0 && !w.trail.length && !w.done, tag + ': ' + t.what + ' is not counted as a miss that leaves the pier as it was (' + r.why + ')');
          ok(plain(said, 150) && !/\d,\s/.test(said) && says(said, r.to) && (r.why === 'far' || !says(said, r.off) || [r.from, r.to, r.leap].some(x => Math.abs(h(x)) === h(r.off))), tag + ': a miss does not say where the leap landed, or says how far off it was');
          if (v.near && r.why !== 'far') ok(!/further|other way|past the/.test(said), tag + ': a miss says which way the nearest lantern lies');
          const fixed = t.mend(w) && w.leap(), rest = fixed && fixed.ok ? play(w, want.filter(x => h(x) !== h(fixed.to))) : 'the mended leap lit nothing';
          ok(typeof rest !== 'string' && w.done && w.mistakes === 1 && h(w.trail[0].from) === h(v.at), tag + ': after ' + t.what + ' the pier could not be finished from where it stood');
          mended++;
        });

        /* the words */
        const ask = words(v.ask || beat.ask, v), hint = words(v.hint1 || beat.hint1, v), rune = beat.rune(v), after = H.lineAfter(v, m), runeDone = beat.rune(v, m);
        ok(plain(ask, 215) && plain(hint, 150) && plain(after, 150), tag + ': what is asked, the hint or what is said after is not plain words (' + [ask, hint, after].map(x => x && x.length).join() + ')');
        ok(/\{name\}/.test(hint) && /\{name\}/.test(ask), tag + ': the hint is not the hatchling\'s, or the hatchling is not in what is asked');
        ok([ask, hint, after, H.lineSight(v).text].every(x => !/\d,\s/.test(x)), tag + ': a comma comes straight after a number, which reads badly beside 3,000');
        ok(clean(rune) && rune.length >= 9 && rune.length <= 26 && rune.split('?').length === 2 && clean(runeDone) && runeDone.indexOf('?') < 0 && runeDone.replace(/[^=]/g, '').length <= 1, tag + ': the rune is not one short sentence with one question mark, answered when the pier is done');
        ok(says(ask, v.at) && (v.trip ? v.trip.every(leg => ask.indexOf(H.lineJumpWords(leg)) > 0) : v.lamps.every(x => says(ask, x))), tag + ': what is asked does not say where the hatchling stands and ' + (v.trip ? 'how the journey went' : 'where the lanterns hang'));
        if (v.cap) ok(ask.indexOf(v.cap + ' tiles') > 0, tag + ': what is asked does not say how many tiles a leap holds');
        if (v.trip) ok(!says(ask + ' ' + hint, began(v)) && !says(ask + ' ' + hint, -began(v)) && says(after, v.lamps[0]) && says(runeDone, v.lamps[0]), tag + ': the hidden number is given away, or never told');
        else if (v.near) ok(numbers(hint).length === 0 && says(after, want[0]) && /To the nearest (ten|hundred|thousand|whole number|tenth),/.test(after), tag + ': the hint names a number, or the rounding is not said at the end');
        else ok(jumps.every(j => !says(ask + ' ' + hint, j) && !says(rune, j)) && jumps.every(j => says(after, j)), tag + ': how far the leap is is given away, or never told');
        if (v.cap) ok(/\. So /.test(after) && after.indexOf(H.lineEq(v.at, v.lamps[0])) > 0, tag + ': the leap past and the step back are not put together at the end');
        if (den.id === 'leap4') ok(/ apart: /.test(after), tag + ': how far apart the two marks are is not said at the end');
        if ((den.id === 'leap1' || den.id === 'leap2') && bi === 0) ok(new RegExp(': \\d+ \\w+ and \\d+ \\w+ ' + (den.id === 'leap1' ? 'on' : 'back') + '\\.$').test(after), tag + ': the jumps of each size are not counted at the end');

        /* what is drawn, before and after */
        const drawn = H.lineMarks(v), done = H.lineMarks(v, m), lampText = (set, k) => set.filter(x => x.lamp === k)[0].text;
        ok(drawn.filter(x => x.here).length === 1 && drawn.filter(x => x.here)[0].n === v.at && drawn.filter(x => x.here)[0].text === num(v.at) && done.filter(x => x.here)[0].n === m.at, tag + ': the hatchling is not drawn on its mark, with its number');
        ok(v.lamps.every((x, k) => drawn.filter(y => y.lamp === k).length === 1 && lampText(drawn, k) === (v.trip ? '?' : num(x)) && lampText(done, k) === num(x)), tag + ': a lantern is not drawn on its mark, or a hidden number shows too soon');
        ok(drawn.filter(x => x.post).length === (h(v.ends[1]) - h(v.ends[0])) / h(v.post) + 1 && drawn.filter(x => x.post && x.lamp < 0 && !x.here).every(x => x.text === (v.blank ? '' : num(x.n))), tag + ': the posts are not numbered, or are numbered in the mist');

        /* dragon sight, from the start and from every lantern on the way */
        const walk = new H.LineModel(v);
        [null].concat(leaps.slice(0, -1)).forEach(l => {
          if (l) send(walk, l.tiles);
          const s = H.lineSight(v, walk), on = x => x >= v.ends[0] && x <= v.ends[1] && h(x) % h(step) === 0;
          ok(plain(s.text, 170) && s.marks.length >= 1 && s.marks.every(on) && s.marks.every(x => v.lamps.every(y => h(y) !== h(x))), tag + ': dragon sight shows nothing, or something that is not a mark between');
          if (v.near) ok(s.half !== null && h(s.half) * 2 === h(v.lamps[0]) + h(v.lamps[1]) && s.marks.length === 1 && !s.hops.length && !says(s.text, want[0] - v.at) && numbers(s.text).every(x => [s.half].concat(v.lamps).some(y => h(y) === h(x))), tag + ': dragon sight does not show the halfway mark, and only that');
          else {
            const lamp = v.lamps[s.to], stones = H.lineStones(walk.at, s.hops), t = new H.LineModel(v);
            if (l) leaps.slice(0, leaps.indexOf(l) + 1).forEach(p => send(t, p.tiles));
            ok(s.half === null && numbers(s.text).length === 0 && h(stones[stones.length - 1]) === h(lamp) && stones.every(on) && s.marks.join() === stones.slice(0, -1).join() && send(t, s.hops).ok, tag + ': the stepping stones do not lead to a lantern by tiles the bench will hold');
            if (v.cap) ok(s.hops.length === v.cap, tag + ': dragon sight shows a way the cap forbids');
            else if (v.trip) ok(s.hops.join() === v.trip.slice().reverse().map(leg => H.lineWay(v, -leg).join()).join(), tag + ': dragon sight does not walk the journey backwards');
            else ok(s.hops.every(x => x * (lamp - walk.at) > 0), tag + ': dragon sight does not count on or back the plain way');
          }
        });

        /* the tip under the den's name */
        const tip = new H.LineModel(v), tips = [H.lineTip(tip)];
        first.forEach(x => { tip.add(x); tips.push(H.lineTip(tip)); });
        ok(tips.concat([H.lineTip(m)]).every(x => clean(x) && x.length >= 15 && x.length <= 90 && /\.$/.test(x)) && !!v.cap === /at most/.test(tips[0]) && !!v.cap === /No more tiles fit\.$/.test(tips[first.length]), tag + ': the tip is not plain, or does not speak of the cap');
      }));
    });
    if (stepsAt4.size !== 2) ok(false, den.id + ': level 4 does not have a beat in tenths and a beat in hundredths');

    /* worked examples: three pictures of another pier, with other numbers */
    ok(Array.isArray(den.dreams) && den.dreams.length >= 1 && den.dreams.length <= den.beats.length && !den.dreamsWords, den.id + ': worked examples, one for each beat at most, in words that suit every level');
    (den.dreams || []).forEach((frames, n) => guard(den.id + ' example ' + (n + 1), () => {
      const tag = den.id + ' example ' + (n + 1), a = frames[0].pier, z = frames[frames.length - 1].pier, on = x => Number.isInteger(x) && x >= a.ends[0] && x <= a.ends[1];
      examples++;
      ok(frames.length === 3 && frames.every(f => plain(f.text, 170) && f.pier && Array.isArray(f.pier.hops) && Array.isArray(f.pier.lit) && f.pier.lit.length === f.pier.lamps.length), tag + ': three pictures, each with plain words');
      if (frames.length !== 3 || !frames.every(f => f.pier && Array.isArray(f.pier.hops) && Array.isArray(f.pier.lit))) return;
      ok(frames.every(f => ['ends', 'post', 'lamps', 'blank', 'trip', 'from'].every(k => JSON.stringify(f.pier[k]) === JSON.stringify(a[k]))) && a.ends.every(x => x % a.post === 0) && a.post === 10 && !a.step, tag + ': the pier changes between pictures, or does not run from post to post');
      ok(on(a.at) && a.lamps.every(on) && a.from === a.at && !a.hops.length && a.lit.indexOf(true) < 0 && !a.half && frames[1].pier.at === a.at && frames[1].pier.lit.indexOf(true) < 0, tag + ': the first picture shows more than how things stand, or the second has leapt already');
      ok(frames.every(f => H.lineStones(f.pier.from, f.pier.hops).every(on)) && frames[1].pier.hops.every((x, k) => x === z.hops[k]) && (frames[1].pier.hops.length > 0 || !!frames[1].pier.half), tag + ': the hops run off the pier, or the second picture does not begin what the third finishes');
      const end = H.lineStones(z.from, z.hops).pop(), hit = z.lamps.indexOf(z.at), near = den.id === 'leap5', size = Math.abs(z.at - z.from);
      ok(end === z.at && hit >= 0 && z.lit[hit] && z.lit.filter(Boolean).length === 1, tag + ': the last picture does not end on a lantern, alight');
      ok(says(frames[0].text, a.at) && a.lamps.every(x => !!a.trip !== says(frames[0].text, x)) && frames.slice(1).every(f => !f.pier.hops.length || says(f.text, H.lineStones(f.pier.from, f.pier.hops).pop())), tag + ': the words do not name the numbers in their pictures, or name a hidden one');
      ok(frames.every(f => { const mk = H.lineMarks(f.pier, f.pier); return mk.filter(x => x.here).length === 1 && mk.filter(x => x.lamp >= 0).every(x => x.text === (a.trip && !f.pier.lit[x.lamp] ? '?' : num(x.n))); }), tag + ': the pictures cannot be drawn by lineMarks');
      if (near) ok(a.lamps.length === 2 && a.lamps.every(x => a.ends.indexOf(x) >= 0) && frames[1].pier.half * 2 === a.lamps[0] + a.lamps[1] && says(frames[1].text, frames[1].pier.half) && Math.abs(z.at - z.from) < Math.abs(z.lamps[1 - hit] - z.from) && /To the nearest ten,|to the nearest ten,/.test(frames[2].text), tag + ': the example does not find the halfway mark and the nearest lantern');
      else if (a.trip) ok(a.blank && a.lamps[0] === a.from - a.trip.reduce((s, x) => s + x, 0) && a.trip.every(leg => frames[0].text.indexOf(H.lineJumpWords(leg)) > 0) && /began at/.test(frames[2].text) && says(frames[2].text, a.lamps[0]), tag + ': the example does not undo its journey');
      else ok(a.lamps.length === 1 && says(frames[2].text, size), tag + ': the last picture does not say how far the leap was');
      ok(n >= den.beats.length || den.beats[n].variants.every(v => !!v.blank === !!a.blank && !!v.trip === !!a.trip && (v.near || v.trip ? true : (v.lamps[0] > v.at) === (a.lamps[0] > a.from))) && (!a.trip || den.beats[n].variants.every(v => v.trip.map(x => x > 0).join() === a.trip.map(x => x > 0).join())),
        tag + ': the example is not of the same kind as the beat it helps with');
      /* a worked example has other numbers than the beats it helps with */
      den.beats.forEach(beat => beat.variants.forEach(v => {
        ok(v.at !== a.from && v.lamps.every(x => a.lamps.indexOf(x) < 0), tag + ': it stands on one of the pier\'s own marks');
        if (!near) ok(targets(v).every((x, k) => Math.abs(h(x) - h(k ? targets(v)[k - 1] : v.at)) !== h(size)), tag + ': it makes a leap the pier itself asks for');
      }));
    }));
  });
  function began(v) { return targets(v)[0]; }
})();

// ---------- the three files themselves ----------
['js/line.js', 'js/strand.js', 'test/check_strand.js'].forEach(f => {
  const file = f.indexOf('test/') === 0 ? path.join(__dirname, path.basename(f)) : path.join(dir, f);
  let src = '';
  try { src = fs.readFileSync(file, 'utf8'); } catch (e) { ok(false, f + ' cannot be read'); }
  ok(src.indexOf(DASH) < 0, f + ' has an em dash in it');
});

finish('Longstrand: ' + piers.length + ' piers, ' + variants + ' variants solved in ' + leapsMade + ' leaps and ' + tilesUsed + ' tiles with no miss (at most ' + longest + ' tiles in a leap), ' +
  mended + ' wrong leaps missed and mended, ' + caps + ' caps that force a leap past and a step back, ' + examples + ' worked examples');
