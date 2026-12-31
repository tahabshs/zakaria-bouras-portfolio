import {
  CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Shape,
  SphereGeometry, TubeGeometry, Vector3, type BufferGeometry, type Material,
} from 'three';
import { nameTexture, type Materials } from './materials';
import { loft } from './shapes';
import { stringAt } from './face';
import { HEAD, POSTS, SCALE, STRING_TREES, place, smooth } from './trace';

const FRETS = 22;
const BOARD_END = 17.3;
const BOARD_TOP = 3.36;
const BOARD_BASE = 2.8;
const HEAD_TOP = 2.62;
export const FRET_TOP = BOARD_TOP + 0.1;
const fretX = (fret: number) => SCALE / 2 ** (fret / 12);
const halfWidth = (x: number) => MathUtils.mapLinear(x, BOARD_END, SCALE, 2.95, 2.16);
/** The board is slightly round from side to side. */
const crown = (y: number) => (y * y) / 48;

function between(from: number, to: number, count: number): number[] {
  return Array.from({ length: count + 1 }, (_, i) => MathUtils.lerp(from, to, i / count));
}

export function buildNeck(m: Materials) {
  const neck = new Group();
  const add = (geometry: BufferGeometry, material: Material | Material[], x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    neck.add(mesh);
    return mesh;
  };

  const board = between(BOARD_END, SCALE - 0.2, 12).map((x) => {
    const w = halfWidth(x);
    return [...between(-w, w, 10).map((y) => new Vector3(x, y, BOARD_TOP - crown(y))), new Vector3(x, w, BOARD_BASE), new Vector3(x, -w, BOARD_BASE)];
  });
  add(loft(board), m.rosewood);

  // Behind the board the neck is a soft D. It runs into the body at one end and into the head at the other.
  const back = [...between(BOARD_END + 0.1, SCALE, 24), SCALE + 1.6, SCALE + 3.4].map((x) => {
    const w = Math.min(halfWidth(Math.min(x, SCALE)), 2.95) - 0.02;
    const depth = x > SCALE ? 1.5 : MathUtils.mapLinear(x, BOARD_END, SCALE, 2.05, 1.72);
    const top = x > SCALE ? HEAD_TOP - 0.12 : BOARD_BASE;
    return between(0, Math.PI, 20).map((angle) => {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      return new Vector3(x, Math.sign(c) * Math.abs(c) ** 0.8 * w, top - s ** 0.8 * (x > SCALE ? 1.24 : depth));
    });
  });
  add(loft(back, 1), m.maple);

  buildFrets(m, neck, add);

  const nutTop = BOARD_TOP + 0.16;
  add(loft([SCALE - 0.22, SCALE + 0.22].map((x) => [...between(-2.16, 2.16, 8).map((y) => new Vector3(x, y, nutTop - crown(y))), new Vector3(x, 2.16, HEAD_TOP - 0.3), new Vector3(x, -2.16, HEAD_TOP - 0.3)])), m.bone);

  const head = new Shape(HEAD.flatMap((line) => smooth(line, line.length > 6 ? 140 : 30)));
  add(new ExtrudeGeometry(head, { depth: 1.06, bevelThickness: 0.14, bevelSize: 0.14, bevelOffset: -0.14, bevelSegments: 5 }), m.maple, 0, 0, HEAD_TOP - 1.2);
  const [nameA, nameB] = [place([1691, 286]), place([1752, 190])];
  const name = add(new PlaneGeometry(7.4, 1.45), new MeshStandardMaterial({ map: nameTexture(), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0, HEAD_TOP + 0.012);
  name.position.x = (nameA.x + nameB.x) / 2 - 0.55;
  name.position.y = (nameA.y + nameB.y) / 2 + 0.5;
  name.rotation.z = Math.atan2(nameB.y - nameA.y, nameB.x - nameA.x);

  buildTuners(m, add);
  return neck;
}

function buildFrets(m: Materials, neck: Group, add: (g: BufferGeometry, material: Material, x?: number, y?: number, z?: number) => Mesh): void {
  const wire = new CylinderGeometry(0.135, 0.135, 1, 12);
  const frets = new InstancedMesh(wire, m.fret, FRETS * 6);
  const matrix = new Matrix4();
  for (let n = 1; n <= FRETS; n++) for (let part = 0; part < 6; part++) {
    // Six short pieces follow the round of the board.
    const w = halfWidth(fretX(n)) - 0.03;
    const [y0, y1] = [MathUtils.lerp(-w, w, part / 6), MathUtils.lerp(-w, w, (part + 1) / 6)];
    const [from, to] = [new Vector3(fretX(n), y0, BOARD_TOP - crown(y0)), new Vector3(fretX(n), y1, BOARD_TOP - crown(y1))];
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize());
    matrix.compose(from.clone().lerp(to, 0.5), turn, new Vector3(1, from.distanceTo(to) + 0.01, 0.9));
    frets.setMatrixAt((n - 1) * 6 + part, matrix);
  }
  neck.add(frets);
  const dot = new CylinderGeometry(0.33, 0.33, 0.04, 28).rotateX(Math.PI / 2);
  for (const n of [3, 5, 7, 9, 12, 15, 17, 19, 21]) {
    for (const y of n === 12 ? [-1.5, 1.5] : [0]) add(dot, m.pearl, (fretX(n) + fretX(n - 1)) / 2, y, BOARD_TOP - crown(y));
  }
}

function buildTuners(m: Materials, add: (g: BufferGeometry, material: Material, x?: number, y?: number, z?: number) => Mesh): void {
  const post = new CylinderGeometry(0.27, 0.3, 1.1, 20).rotateX(Math.PI / 2);
  const washer = new CylinderGeometry(0.5, 0.56, 0.12, 24).rotateX(Math.PI / 2);
  const nut = new CylinderGeometry(0.42, 0.42, 0.16, 6).rotateX(Math.PI / 2);
  const shaft = new CylinderGeometry(0.16, 0.16, 1.6, 12);
  const key = new SphereGeometry(1, 24, 16).scale(1, 0.86, 0.4);
  const [first, last] = [place(POSTS[0]), place(POSTS[5])];
  // The keys point straight out of the upper edge.
  const edge = last.clone().sub(first).normalize();
  const out = new Vector3(-edge.y, edge.x, 0);
  const turn = Math.atan2(out.y, out.x) - Math.PI / 2;
  POSTS.forEach((pixel, i) => {
    const { x, y } = place(pixel);
    add(washer, m.chrome, x, y, HEAD_TOP + 0.05);
    add(nut, m.chrome, x, y, HEAD_TOP + 0.16);
    add(post, m.chrome, x, y, HEAD_TOP + 0.55);
    const z = HEAD_TOP - 1.5;
    add(new CylinderGeometry(0.62, 0.62, 0.7, 20).rotateX(Math.PI / 2), m.chrome, x, y, z + 0.12);
    const rod = add(shaft, m.chrome, x + out.x * 1.75, y + out.y * 1.75, z + 0.2);
    const button = add(key, m.chrome, x + out.x * 2.6, y + out.y * 2.6, z + 0.35);
    rod.rotation.z = turn;
    button.rotation.set(0, [0.5, 0.2, 0.9, 1.5, 1.1, 0.3][i], turn, 'ZYX');
  });
  const tree = new CylinderGeometry(0.3, 0.22, 0.14, 20).rotateX(Math.PI / 2);
  STRING_TREES.forEach((pixel) => { const { x, y } = place(pixel); add(tree, m.chrome, x, y, HEAD_TOP + 0.42); add(post, m.screw, x, y, HEAD_TOP - 0.05).scale.set(0.4, 0.4, 0.8); });
}

/** From the nut, down to its post and twice around it. */
export function stringTail(index: number): TubeGeometry {
  const post = place(POSTS[index]);
  const y = stringAt(index, SCALE);
  const z = HEAD_TOP + 0.62;
  const side = 0.33;
  const direction = new Vector3(post.x - SCALE, post.y - y, 0).normalize();
  const start = new Vector3(post.x + direction.y * side, post.y - direction.x * side, z);
  const angle = Math.atan2(start.y - post.y, start.x - post.x);
  const wraps = between(0, Math.PI * 4, 28).map((a) => new Vector3(post.x + Math.cos(angle + a) * side, post.y + Math.sin(angle + a) * side, z - a * 0.022));
  const nut = new Vector3(SCALE + 0.1, y, BOARD_TOP + 0.2);
  return new TubeGeometry(new CatmullRomCurve3([nut, nut.clone().lerp(wraps[0], 0.5), ...wraps], false, 'centripetal'), 120, index < 3 ? 0.05 : 0.032, 6);
}

