// Small helpers shared by the Gazette, the first evening and the story screens.
export const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const k in props) k === 'class' ? e.className = props[k] : k.startsWith('on') ? e[k] = props[k] : props[k] === false || props[k] == null ? 0 : e.setAttribute(k, props[k] === true ? '' : props[k]); e.append(...kids.flat(3).filter(x => x !== null && x !== undefined && x !== false)); return e; };
// The writing is typed with straight quotes; print it with curled ones.
export const curl = s => String(s ?? '').replace(/(^|[\s(\[—])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[“])'/g, '$1‘').replace(/'/g, '’');
export const para = (a, cls) => [].concat(a || []).map(x => h('p', cls ? { class: cls } : {}, curl(x)));
export const svg = (w, hgt, inner, label) => { const d = document.createElement('div'); d.innerHTML = `<svg viewBox="0 0 ${w} ${hgt}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} preserveAspectRatio="xMidYMax slice">${inner}</svg>`; return d.firstChild; };
export const style = id => { if (!document.querySelector(`link[href$="/places/${id}.css"]`)) document.head.append(h('link', { rel: 'stylesheet', href: `/web/places/${id}.css` })); };
export const naming = ctx => ({ ...(ctx.names || {}), ...(ctx.store.get('town:name') ? { town: ctx.store.get('town:name') } : {}) });
export const solo = ctx => !!ctx.store.get('town:solo');
