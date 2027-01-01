// The town in 3D, as a place. Everything is in web/town3d/. window.town3d is there for checks.
import { createTown3d } from '/web/town3d/index.js';
export default { id: 'town3d', name: 'The town in 3D', line: 'The same town, from a balloon.', open(root, ctx) { const d = document.createElement('div'); d.className = 'p-town3d'; root.append(d); const m = window.town3d = createTown3d(d, { ctx }); return () => { m.destroy(); d.remove(); }; } };
