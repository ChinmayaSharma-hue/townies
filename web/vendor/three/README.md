Three.js 0.188.0 (npm package `three`, MIT licence, see LICENSE). Used only by web/town3d/.
Unchanged, except that OrbitControls.js and MapControls.js import './three.module.js' instead of 'three', so no build step or import map is needed.
To update: `npm pack three`, copy build/three.module.js, build/three.core.js and the two controls, and make the same change.
