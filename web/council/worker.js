import * as council from '/engine/council.js';
onmessage = e => { try { postMessage({ n: e.data.n, r: council.forecast(JSON.parse(e.data.S), e.data.d) }); } catch (x) { postMessage({ n: e.data.n, error: String(x) }); } };
