import { attribute, float, vec3 } from 'three/tsl';
import { MeshSSSNodeMaterial, type Node } from 'three/webgpu';

/**
 * Soft, moist things that let light through (MR-03): the young, honeydew, resin. The colour,
 * the gloss and the softness come from the vertices (`SurfaceMesh`), an instance's own colour
 * goes over them.
 */
export class SoftMaterial extends MeshSSSNodeMaterial {
  constructor() {
    super();
    const surface = attribute('surface', 'vec2') as Node<'vec2'>;
    const colour = attribute('color', 'vec3') as Node<'vec3'>;
    this.colorNode = colour;
    this.roughnessNode = surface.x;
    this.metalness = 0;
    // Light from behind shines through, and a little of it always gets about inside.
    this.thicknessColorNode = colour.mul(vec3(1, 0.78, 0.55)).mul(surface.y);
    this.thicknessDistortionNode = float(0.3);
    this.thicknessAmbientNode = float(0.12);
    this.thicknessAttenuationNode = float(0.6);
    this.thicknessPowerNode = float(2);
    this.thicknessScaleNode = float(1.5);
  }
}
