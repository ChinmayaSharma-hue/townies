// Colours by hour and season. Everything is a flat tone mixed towards one tint, so the whole town changes together.
const rgb = {}, parse = h => rgb[h] ||= [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, k) => { const p = parse(a), q = parse(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
// h = hour on a day whose sun rises at 6.3 and sets at 18.3. sky = four flat bands, top to bottom. k = how far everything leans to the tint.
const KEYS = [
  { h: 0, sky: ['#0b1b38', '#102a4c', '#1a3d66', '#2f5f7a'], tint: '#0d2450', k: .6, n: 1 }, { h: 5, sky: ['#0d2040', '#143057', '#28507a', '#5b7690'], tint: '#122a58', k: .57, n: 1 },
  { h: 6.2, sky: ['#1d4a78', '#5d6a94', '#d98f8a', '#fbdf9a'], tint: '#6b5a86', k: .34, n: .6 }, { h: 7.6, sky: ['#7fb9c9', '#a5cfd3', '#dbe3cf', '#fbe3b0'], tint: '#ffd9a0', k: .12, n: .12 },
  { h: 10, sky: ['#6fb0c4', '#8cc3cf', '#b5d9d8', '#e4ead0'], tint: '#fff5e1', k: 0, n: 0 }, { h: 15, sky: ['#6fb0c4', '#8cc3cf', '#b5d9d8', '#ecebcb'], tint: '#fbdf9a', k: .03, n: 0 },
  { h: 17, sky: ['#5b93ad', '#a9b9b5', '#f0b58c', '#fbdf9a'], tint: '#f08c5a', k: .17, n: .2 }, { h: 18.4, sky: ['#1d4170', '#5d5487', '#c96f74', '#f6b27c'], tint: '#4a3f78', k: .38, n: .7 },
  { h: 19.6, sky: ['#0f2746', '#1f3e68', '#3f5d86', '#8a7f9c'], tint: '#16306078'.slice(0, 7), k: .54, n: 1 }, { h: 21, sky: ['#0b1b38', '#102a4c', '#1a3d66', '#2f5f7a'], tint: '#0d2450', k: .6, n: 1 }, { h: 24, sky: ['#0b1b38', '#102a4c', '#1a3d66', '#2f5f7a'], tint: '#0d2450', k: .6, n: 1 }];
export const SUN = { winter: [7.4, 16.6], spring: [6.2, 18.6], summer: [5.1, 20.2], autumn: [6.7, 17.8] };
const LAND = {
  spring: { grass: '#6fa57c', grass2: '#82b487', wood: '#3c7a5a', wood2: '#f2aaa2', crop: '#a8c07a', crop2: '#8fae6c', hill: '#4f8a7c', hill2: '#3b7272' },
  summer: { grass: '#649b6e', grass2: '#78ab77', wood: '#2f6b50', wood2: '#3c7a5a', crop: '#e2c068', crop2: '#cfa94f', hill: '#47806f', hill2: '#33696a' },
  autumn: { grass: '#8a9f67', grass2: '#9dac70', wood: '#b5562f', wood2: '#d98a3d', crop: '#c99b54', crop2: '#a87d48', hill: '#7d7c58', hill2: '#56686a' },
  winter: { grass: '#c3d3d3', grass2: '#d5dfdb', wood: '#4d6f6c', wood2: '#8ba3a3', crop: '#b4c4c4', crop2: '#a3b6b8', hill: '#9db5bb', hill2: '#7f9dab' } };
export const seasonOf = t => ['spring', 'summer', 'autumn', 'winter'][Math.floor((((t | 0) % 12 + 12) % 12) / 3)];   // month 0 is March
export function light(hour, season) {
  const [up, down] = SUN[season], h = hour < up ? hour * 6.3 / up : hour < down ? 6.3 + (hour - up) * 12 / (down - up) : 18.3 + (hour - down) * 5.7 / (24 - down);
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++; const a = KEYS[i], b = KEYS[i + 1], f = Math.min(1, Math.max(0, (h - a.h) / (b.h - a.h))), num = k => a[k] + (b[k] - a[k]) * f;
  const tint = mix(a.tint, b.tint, f), k = num('k'), memo = {}, dark = {}, c = x => memo[x] ||= mix(x, tint, k);
  return { hour, sun: h, season, n: num('n'), sky: a.sky.map((s, j) => mix(s, b.sky[j], f)), tint, k, c, d: (x, by = .2) => dark[x + by] ||= c(mix(x, '#14203a', by)), land: LAND[season], lit: '#fbdf9a', lit2: '#f6c36f', glass: mix(season === 'winter' ? '#8fb2c0' : '#84adba', '#14294a', Math.min(1, k * 1.45)), snow: season === 'winter' };
}
