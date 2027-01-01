import { BufferGeometry, Mesh, type Group, type Material, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Joins all parts that never move and share a material, so that the graphics card gets a handful of orders
 * for each picture instead of hundreds. Everything in `moving` is joined within itself and keeps its place,
 * `alone` is left as it is.
 */
export function joinParts(root: Group, moving: Object3D[], alone: Object3D): void {
  for (const own of moving) join(own, []);
  join(root, [...moving, alone]);
}

function join(root: Object3D, skip: Object3D[]): void {
  root.updateWorldMatrix(true, true);
  const back = root.matrixWorld.clone().invert();
  const groups = new Map<string, { material: Material; meshes: Mesh[] }>();
  const collect = (part: Object3D) => {
    if (skip.includes(part)) return;
    if (part instanceof Mesh && part !== root && part.constructor === Mesh && !Array.isArray(part.material) && !part.children.length) {
      const material = part.material as Material;
      const key = `${material.uuid} ${Object.keys(part.geometry.attributes).sort().join()} ${part.renderOrder}`;
      const group = groups.get(key) ?? { material, meshes: [] };
      group.meshes.push(part);
      groups.set(key, group);
    }
    part.children.forEach(collect);
  };
  collect(root);
  for (const { material, meshes } of groups.values()) {
    if (meshes.length < 2) continue;
    const pieces = meshes.map((mesh) => {
      const piece: BufferGeometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      const place = back.clone().multiply(mesh.matrixWorld);
      piece.applyMatrix4(place);
      return piece;
    });
    const joined = mergeGeometries(pieces);
    if (!joined) continue;
    const mesh = new Mesh(joined, material);
    mesh.renderOrder = meshes[0].renderOrder;
    for (const old of meshes) { old.removeFromParent(); old.geometry.dispose(); }
    pieces.forEach((piece) => piece.dispose());
    root.add(mesh);
  }
}
