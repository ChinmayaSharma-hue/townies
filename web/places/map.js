// The map as a place. Everything is in web/map/. window.townMap is there for checks.
import { createMap } from '../map/index.js';
export default { id: 'map', name: 'The map', line: 'The town from the hill opposite.', open(root, ctx) {
  const d = document.createElement('div'); d.className = 'p-map'; root.append(d); const m = window.townMap = createMap(d, { ctx });
  return () => { m.destroy(); d.remove(); };
} };
