/**
 * The single door to three.js. Code outside `src/view3d/gfx` imports three.js only from here,
 * so everything that depends on the renderer (WebGPU, TSL) stays in this folder.
 * `three/webgpu` also re-exports the core classes (shared with the classic build).
 */
export * from 'three/webgpu';
