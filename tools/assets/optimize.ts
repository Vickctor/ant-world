import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

/** Bump when the steps below change, so cached outputs are rebuilt. */
export const OPTIMIZE_VERSION = 4;

/**
 * Raw .glb → runtime .glb (docs/ASSETS.md): dedup, prune, weld, then meshopt compression with
 * quantisation. No Draco: its decoder is heavier and gains nothing below 1 MB of geometry.
 * Animations are dropped: the game plays them from the baked bone table (bakeAnim.ts), and a
 * rigged model keeps its skin for a later SkinnedMesh.
 * `prune` keeps the UVs although the palette material has no texture in the file: the game
 * binds its own palette texture to them.
 */
export async function optimizeGlb(input: Uint8Array): Promise<Uint8Array> {
  await MeshoptEncoder.ready;
  const io = new NodeIO()
    .setLogger(new Logger(Logger.Verbosity.WARN))
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const document = await io.readBinary(input);
  document.setLogger(new Logger(Logger.Verbosity.WARN));
  for (const animation of document.getRoot().listAnimations()) {
    animation.dispose();
  }
  await document.transform(
    dedup(),
    prune({ keepAttributes: true, keepLeaves: true }),
    weld(),
    // 'high' (ADR-0155) packs the normals into 8 bits; places, UVs and weights stay as they were.
    // 14 bits: a UV also picks a place inside a palette cell (the leaves' atlas, MR-04).
    meshopt({ encoder: MeshoptEncoder, level: 'high', quantizeTexcoord: 14 }),
  );
  return io.writeBinary(document);
}
