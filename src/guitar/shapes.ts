import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/** A skin over cross-sections that all have the same number of points. Texture coordinates are centimetres along x and y. */
export function loft(sections: Vector3[][], crease = 0.6): BufferGeometry {
  const width = sections[0].length;
  const points = sections.flat();
  const index: number[] = [];
  for (let s = 0; s < sections.length - 1; s++) for (let i = 0; i < width; i++) {
    const [a, b] = [s * width + i, s * width + ((i + 1) % width)];
    index.push(a, a + width, b, b, a + width, b + width);
  }
  for (const [start, flip] of [[0, false], [(sections.length - 1) * width, true]] as const) {
    for (let i = 1; i < width - 1; i++) index.push(start, start + (flip ? i + 1 : i), start + (flip ? i : i + 1));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points.flatMap((p) => p.toArray())), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(points.flatMap((p) => [p.x, p.y + p.z * 0.6])), 2));
  geometry.setIndex(index);
  return toCreasedNormals(geometry, crease);
}
