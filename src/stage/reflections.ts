import { Color, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, type Texture, type WebGLRenderer } from 'three';

/** What the lacquer and metal reflect: a dark stage with a few lit panels. */
export function stageReflections(renderer: WebGLRenderer): Texture {
  const stage = new Scene();
  stage.background = new Color('#050403');
  const panel = (color: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const mesh = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }));
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    stage.add(mesh);
  };
  // A long tungsten strip above, a cold one behind, and a small bright window for the metal.
  panel('#ffb066', 9, 12, 1.6, -3, 8, 5);
  panel('#ffd9b0', 5, 2.4, 6, -11, 2, 5);
  panel('#8fb2e6', 5, 1.6, 11, 11, 3, -3);
  panel('#fff4e6', 10, 1.4, 2.6, 4, 7, 9);
  panel('#5a2418', 1.4, 16, 5, 0, -9, 4);
  // Wide and dim in front, so that metal seen face-on is not black. Lacquer hardly picks it up.
  panel('#cfc6ba', 0.55, 22, 16, 2, 1, 14);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(stage, 0.02);
  generator.dispose();
  return texture;
}
