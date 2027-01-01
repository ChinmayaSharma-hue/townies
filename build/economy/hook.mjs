// Lets the browser tests run in Node (faster than Chrome; needs Node 22 or newer). From the repo folder: ENG=engine node --import ./build/economy/hook.mjs build/economy/t.mjs tests/fuzz.test.js '{"seeds":[1]}'
import { registerHooks } from 'node:module'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const dir = path.resolve(process.env.ENG || 'engine');
registerHooks({ resolve(s, c, n) { return s.startsWith('/engine/') ? { url: pathToFileURL(path.join(dir, s.slice(8))).href, shortCircuit: true } : n(s, c); } });
