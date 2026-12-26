import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as ort from '../vendor/ort.wasm.min.mjs';
import { readClass, mark, csv, grid } from '../src/read.js'; import { Case } from '../src/case.js';
import { makeTokenizer, embed, clauses, Finder, wordsOf } from '../src/rank.js'; import { SAMPLE, POINT, ASKED, TO } from '../src/sample.js';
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
  const x = q(); x.rows[5].answer = ''; const A = x.rows.map(r => r.answer), c = new Case(x, 0, 2, new Finder(A, POINT, 0));
  while (c.now >= 0) { const i = c.now; assert.notEqual(i, 0); assert.notEqual(i, 5); assert.ok(x.rows[i].mark < 3); assert.ok(c.newMark(i) > x.rows[i].mark && c.newMark(i) <= 3); c.tell('no'); }
  assert.equal(c.start + c.full + c.blank + 1, 36); assert.equal(c.log.length, c.start);
});
test('undo puts everything back', () => {
  const x = q(), A = x.rows.map(r => r.answer), c = new Case(x, 0, 2, new Finder(A, POINT, 0)), a = c.now;
  c.tell('same'); const b = c.now; c.tell('no'); c.undo(); assert.equal(c.now, b); c.undo(); assert.equal(c.now, a); assert.equal(c.left.size, c.start); assert.equal(c.f.yes.length, 1); assert.equal(c.f.no.length, 0);
});
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = fs.readFileSync(new URL('vendor/ort-wasm-simd-threaded.wasm', root));
const session = await ort.InferenceSession.create(fs.readFileSync(new URL('model/reader.onnx', root)));
const tokenize = makeTokenizer(fs.readFileSync(new URL('model/words.txt', root), 'utf8'));
test('splits words the way the model expects', () => { assert.deepEqual(tokenize('The cat sat.'), [101, 1996, 4937, 2938, 1012, 102]); assert.equal(tokenize('x '.repeat(500)).length, 128); });
export async function sampleRun(say = () => {}) {
  const x = q(), A = x.rows.map(r => r.answer), P = A.map(clauses), E = await embed([POINT, ...P.flat()], { ort, session, tokenize }); let k = 1;
  const f = new Finder(A, POINT, 0, { point: E[0], clause: P.map(p => E.slice(k, k += p.length)) }), c = new Case(x, 0, TO, f);
  const same = 'Divya Gopal Kiran Tara Anil Caio Hugo'.split(' '), had = 'Priya Gita'.split(' ');
  while (c.now >= 0 && c.streak < 3) { const n = x.rows[c.now].name; const w = same.includes(n) ? 'same' : had.includes(n) ? 'had' : 'no'; say(n, w, f.bestText(c.now)); c.tell(w); }
  return { c, x, same, had };
}
test('finds everyone in the sample class who made the point', async () => {
  const { c, x, same, had } = await sampleRun((...a) => process.env.SAY && console.log(...a));
  assert.deepEqual(c.raised.map(i => x.rows[i].name).sort(), [...same].sort()); assert.equal(c.had, had.length); if (process.env.SAY) console.log('read', c.log.length, 'of', c.start, 'full', c.full);
});
