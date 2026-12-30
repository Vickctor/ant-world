import { vertexColor } from 'three/tsl';
import { DoubleSide, MeshBasicNodeMaterial } from 'three/webgpu';

/** Faces in their own painted colours, whatever the light and the haze. */
export class PaintedMaterial extends MeshBasicNodeMaterial {
  constructor() {
    super();
    this.colorNode = vertexColor();
    this.side = DoubleSide;
    this.fog = false;
  }
}
