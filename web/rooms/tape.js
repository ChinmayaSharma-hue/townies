// Recording a voice, and putting it in the store in pieces. Used by the library.
//   record({ onTick(ms), onEnd() }) -> Promise of { pause(), resume(), stop() -> Promise of { blob, ms, mime }, state, cancel() }. Asks for the microphone, so call it only when somebody presses record.
//   pack(blob) -> [text, ...] each under 90 KB      unpack([text, ...], mime) -> blob
export const PIECE = 90000; // letters of base64 in one value: under the 100 KB limit, and a multiple of four so that every piece stands alone
const KINDS = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
export async function record({ onTick, onEnd }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  let mr; const off = () => stream.getTracks().forEach(t => t.stop());
  try { const mimeType = KINDS.find(k => MediaRecorder.isTypeSupported(k)); mr = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24000 }); } catch (x) { off(); throw x; }
  const bits = []; let ran = 0, since = performance.now(), done; const ms = () => ran + (mr.state === 'recording' ? performance.now() - since : 0), ended = new Promise(r => { done = r; });
  const timer = setInterval(() => onTick(ms()), 250);
  mr.ondataavailable = e => { if (e.data.size) bits.push(e.data); };
  mr.onstop = () => { clearInterval(timer); off(); done({ blob: new Blob(bits, { type: mr.mimeType }), ms: Math.round(ran), mime: mr.mimeType }); onEnd?.(); };
  const count = () => { if (mr.state === 'recording') { ran += performance.now() - since; } };
  stream.getAudioTracks()[0].onended = () => { if (mr.state !== 'inactive') { count(); mr.stop(); } }; // the microphone was unplugged: what there is stays
  mr.start(1000); since = performance.now();
  return { get state() { return mr.state; }, pause() { if (mr.state === 'recording') { count(); mr.pause(); } }, resume() { if (mr.state === 'paused') { mr.resume(); since = performance.now(); } }, stop() { if (mr.state !== 'inactive') { count(); mr.stop(); } return ended; }, cancel() { if (mr.state !== 'inactive') { count(); mr.stop(); } } };
}
export async function pack(blob) {
  const b = new Uint8Array(await blob.arrayBuffer()), step = PIECE / 4 * 3, out = [];
  for (let i = 0; i < b.length; i += step) { let s = ''; const q = b.subarray(i, i + step); for (let j = 0; j < q.length; j += 8192) s += String.fromCharCode(...q.subarray(j, j + 8192)); out.push(btoa(s)); } return out;
}
export const unpack = (bits, mime) => new Blob(bits.map(s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }), { type: mime });
