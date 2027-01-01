// Runs one tests/*.test.js file in Node, with an argument as JSON. See hook.mjs for the command. ENG picks the engine folder.
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const E = await import('/engine/index.js'); const [file, arg] = process.argv.slice(2); const t = Date.now();
const log = (...a) => console.log(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
try { const r = await (await import(pathToFileURL(path.resolve(file)).href)).default(E, log, arg ? JSON.parse(arg) : undefined); console.log('PASS', file, ((Date.now() - t) / 1000).toFixed(1) + 's'); if (r !== undefined) console.log(JSON.stringify(r)); } catch (e) { console.log('FAIL', file, e.stack || e); process.exitCode = 1; }
