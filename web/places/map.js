// Placeholder so the place opens cleanly. The drawn map is not connected yet: see build/map/HANDOFF.md.
export default { id: 'map', name: 'The map', line: 'The town from above.', open(root, ctx) {
  const d = document.createElement('div'); d.className = 'p-map'; const p = document.createElement('p'); p.textContent = 'The map is still being drawn.'; const b = document.createElement('button'); b.className = 'btn alt'; b.textContent = 'Back'; b.onclick = () => ctx.close(); d.append(p, b); root.append(d); return () => d.remove();
} };
