import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { type GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type { GLTF };

/**
 * The glTF loader with the meshopt decoder, which the optimized assets need
 * (EXT_meshopt_compression, KHR_mesh_quantization; tools/assets/optimize.ts). Lives in gfx,
 * because three.js addons are imported only here.
 */
export function createGltfLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}
