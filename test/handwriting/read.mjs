// Reads a folder of drawn pages with the app's own reader: node read.mjs FOLDER   (npm i @napi-rs/canvas first)
import fs from 'node:fs'; import { createCanvas, loadImage } from '@napi-rs/canvas'; import * as ort from '../../vendor/ort.wasm.min.mjs'; import { readPage } from '../../src/hand.js';
const root = new URL('../..', import.meta.url), open = f => ort.InferenceSession.create(fs.readFileSync(new URL('model/' + f, root))), dir = process.argv[2];
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = fs.readFileSync(new URL('vendor/ort-wasm-simd-threaded.wasm', root));
const tools = { ort, lines: await open('lines.onnx'), words: await open('letters.onnx'), letters: fs.readFileSync(new URL('model/letters.txt', root), 'utf8').split('\n'), canvas: createCanvas }, out = {};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.jpg'))) { const i = await loadImage(dir + '/' + f); out[f] = await readPage(i, i.width, i.height, tools); console.log(f); }
fs.writeFileSync(dir + '/read.json', JSON.stringify(out));
