import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as ort from '../vendor/ort.wasm.min.mjs';
import { readClass, mark, csv, grid } from '../src/read.js'; import { Case, markNow } from '../src/case.js';
import { makeTokenizer, embed, clauses, Finder, wordsOf, runs, near } from '../src/rank.js'; import { SAMPLE, POINT, ASKED, TO } from '../src/sample.js';
const root = new URL('..', import.meta.url);
const q = () => readClass(SAMPLE).questions[0];
test('reads the sample class', () => { const x = q(); assert.equal(x.rows.length, 36); assert.equal(x.max, 3); assert.match(x.title, /steel nail/); assert.equal(x.rows[0].name, 'Meera'); });
test('reads marks', () => { assert.deepEqual(mark('1.00 / 3'), { mark: 1, max: 3 }); assert.equal(mark('2,5').mark, 2.5); assert.equal(mark('good'), null); assert.equal(mark(''), null); });
test('reads a Google Forms quiz export with several questions', () => {
  const t = '"Timestamp","Username","Total score","Your name","Your name [Score]","Your name [Feedback]","Why is the sky blue?","Why is the sky blue? [Score]","Why is the sky blue? [Feedback]","Why do ships float?","Why do ships float? [Score]","Why do ships float? [Feedback]"\n' +
    ['Ana', 'Ben', 'Cy'].map(n => `"t","${n}@x.org","2.00 / 4","${n}","-- / 0","","blue light is scattered more, ""Rayleigh""","1.00 / 2","","it pushes water aside","0.00 / 2",""`).join('\n');
  const r = readClass(t); assert.equal(r.questions.length, 2); assert.equal(r.questions[0].max, 2); assert.equal(r.questions[1].rows[1].name, 'Ben'); assert.match(r.questions[0].rows[0].answer, /"Rayleigh"/);
});
test('says what is missing', () => { assert.ok(readClass('hello').error); assert.ok(readClass('Name,Colour\nA,red\nB,blue').error); assert.ok(readClass('Name,Answer,Mark\nA,B,1\nC,D,0\nE,A,1').error); });
test('cells with new lines, commas and quotes', () => assert.deepEqual(grid('a,b\n"x, ""y""\nz",2'), [['a', 'b'], ['x, "y"\nz', '2']]));
test('a spreadsheet cannot run a name or answer as a formula', () => assert.equal(csv([['=1+1', '-2', 'a,b']]), "'=1+1,-2,\"a,b\""));
test('never lowers a mark, never passes the top, skips blanks and full marks', () => {
  const x = q(); x.rows[5].answer = ''; const A = x.rows.map(r => r.answer), c = new Case(x, 0, 1, new Finder(A, POINT, 0));
  while (c.now >= 0) { const i = c.now; assert.notEqual(i, 0); assert.notEqual(i, 5); assert.ok(x.rows[i].mark < 3); assert.ok(c.newMark(i) > x.rows[i].mark && c.newMark(i) <= 3); c.tell('no'); }
  assert.equal(c.start + c.full + c.blank + 1, 36); assert.equal(c.log.length, c.start);
});
test('undo puts everything back', () => {
  const x = q(), A = x.rows.map(r => r.answer), c = new Case(x, 0, 1, new Finder(A, POINT, 0)), a = c.now;
  c.tell('same'); const b = c.now; c.tell('no'); c.undo(); assert.equal(c.now, b); c.undo(); assert.equal(c.now, a); assert.equal(c.left.size, c.start); assert.equal(c.f.yes.length, 1); assert.equal(c.f.no.length, 0);
});
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = fs.readFileSync(new URL('vendor/ort-wasm-simd-threaded.wasm', root));
const session = await ort.InferenceSession.create(fs.readFileSync(new URL('model/reader.onnx', root)));
const tokenize = makeTokenizer(fs.readFileSync(new URL('model/words.txt', root), 'utf8'));
test('splits words the way the model expects', () => { assert.deepEqual(tokenize('The cat sat.'), [101, 1996, 4937, 2938, 1012, 102]); assert.equal(tokenize('x '.repeat(500)).length, 128); });
export async function sampleRun(say = () => {}) {
  const x = q(), A = x.rows.map(r => r.answer), P = A.map(clauses), E = await embed([POINT, ...P.flat()], { ort, session, tokenize }); let k = 1;
  const f = new Finder(A, POINT, 0, { point: E[0], clause: P.map(p => E.slice(k, k += p.length)) }), c = new Case(x, 0, TO - 1, f);
  const same = 'Divya Gopal Kiran Tara Anil Caio Hugo'.split(' '), had = 'Priya Gita'.split(' ');
  while (c.now >= 0 && c.streak < 3) { const n = x.rows[c.now].name; const w = same.includes(n) ? 'same' : had.includes(n) ? 'had' : 'no'; say(n, w, f.bestText(c.now)); c.tell(w); }
  return { c, x, same, had };
}
test('finds everyone in the sample class who made the point', async () => {
  const { c, x, same, had } = await sampleRun((...a) => process.env.SAY && console.log(...a));
  assert.deepEqual(c.raised.map(i => x.rows[i].name).sort(), [...same].sort()); assert.equal(c.had, had.length); if (process.env.SAY) console.log('read', c.log.length, 'of', c.start, 'full', c.full);
});

test('a second correction builds on the first, and a removed one is taken back', () => {
  const x = q(), A = x.rows.map(r => r.answer), one = new Case(x, 0, 1, new Finder(A, POINT, 0)), i = one.now; one.tell('same'); x.fixes.push(one.fix('hollow'));
  assert.equal(markNow(x, 0), 2); assert.equal(markNow(x, i), Math.min(3, x.rows[i].mark + 1));
  const two = new Case(x, -1, 2, new Finder(A, 'pushes water aside', null)); assert.equal(two.base[0], 2); assert.equal(two.newMark(0), 3); two.glance(); two.pick(0); x.fixes.push(two.fix('pushes'));
  assert.equal(markNow(x, 0), 3); x.fixes.shift(); assert.equal(markNow(x, 0), 3); assert.equal(markNow(x, i), x.rows[i].mark);
});
test('a glance covers everyone left, with the papers that were hard to read first', () => {
  const x = q(); x.rows[7].hard = true; const c = new Case(x, 0, 1, new Finder(x.rows.map(r => r.answer), POINT, 0)); assert.ok(!c.left.has(7)); c.tell('same');
  const before = c.unseen; c.glance(); assert.equal(c.rest()[0], 7); assert.equal(c.rest().length, before); assert.equal(c.unseen, 0); c.pick(7); assert.ok(c.raised.includes(7)); c.pick(7); assert.ok(!c.raised.includes(7));
});
test('knows when the full mark was only a guess', () => { assert.equal(readClass('Name,Answer,Mark\nA,one two three,1\nB,one two four,2\nC,one two five,0').questions[0].known, false); assert.equal(q().known, true); });
test('keeps the place of a row that had no mark', () => { const x = readClass('Name,Answer,Mark\nA,one two three,1\nB,one two four,\nC,one two five,0\nD,one two six,0').questions[0]; assert.equal(x.count, 4); assert.deepEqual(x.rows.map(r => r.line), [0, 2, 3]); });
test('handwriting: runs of lines, never the name', () => { const r = runs(['Name: Ana', '1. the ship is', 'full of air']); assert.ok(r.every(x => !/Ana/.test(x.t))); assert.ok(r.some(x => x.t === '1. the ship is full of air' && x.from === 1 && x.n === 2)); });
test('handwriting: a misread letter still matches, another word does not', () => { assert.ok(near('hollow', 'holow')); assert.ok(!near('ship', 'shop')); assert.ok(!near('nail', 'snail')); assert.ok(!near('water', 'matters')); });
const { findLines, letters, order, tensor } = await import('../src/hand.js');
test('handwriting: finds two lines of writing and their slope', () => {
  const w = 200, h = 100, p = new Float32Array(w * h); for (let x = 20; x < 180; x++) for (let d = 0; d < 10; d++) { p[(20 + d + Math.round(x * .05)) * w + x] = .9; p[(60 + d) * w + x] = .9; }
  const b = findLines(p, w, h); assert.equal(b.length, 2); const o = order(b); assert.equal(o.length, 2); assert.ok(o[0][0].y < o[1][0].y); assert.ok(Math.abs(o[0][0].a - .05) < .01); assert.ok(Math.abs(o[1][0].a) < .01);
});
test('handwriting: letters come out without repeats or blanks', () => { const L = ['a', 'b'], row = k => [0, 1, 2].map(i => i === k ? .9 : .05); assert.equal(letters([1, 1, 0, 1, 2, 2].flatMap(row), 6, 3, L).text, 'aab'); assert.equal(tensor(new Uint8ClampedArray([255, 0, 0, 255]), 1, 1)[2], 1); });
const { papers, names, isHard } = await import('../src/photos.js');
test('papers: pages are grouped, named and numbered', () => {
  assert.deepEqual(names('Asha, 31/40\nBilal\t27.5\nCaio'), [{ name: 'Asha', total: 31 }, { name: 'Bilal', total: 27.5 }, { name: 'Caio', total: null }]); const page = t => ({ lines: [{ text: t, boxes: [] }], parts: [{ t, from: 0, n: 1 }], vec: [new Float32Array(1)], sure: .95, w: 1, h: 1 }), d = papers(['the first long page', 'its second long page', 'another long page', 'the very last page'].map(page), 2, names('Asha, 31\nBo'));
  const [a, b] = d.questions[0].rows; assert.equal(a.name, 'Asha'); assert.equal(a.total, 31); assert.equal(b.total, null); assert.equal(a.pics.length, 2); assert.equal(a.parts[1].page, 1); assert.equal(isHard([page('x')]), true); assert.equal(isHard([{ ...page('the first long page'), sure: .7 }]), true); assert.equal(a.hard, false);
});
test('the sample papers are read as they were drawn', () => { const s = JSON.parse(fs.readFileSync(new URL('sample/class.json', root))); assert.equal(s.length, 36); assert.match(s[0].lines.map(l => l.text).join(' '), /hollow/); const n = s.reduce((a, p) => a + runs(p.lines.map(l => l.text)).length, 1); assert.equal(fs.statSync(new URL('sample/meaning.bin', root)).size, n * 384); });
