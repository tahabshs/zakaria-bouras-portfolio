import {
  CapsuleGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, Mesh, Path, Shape, TorusGeometry, TubeGeometry,
  Vector2, Vector3, type BufferGeometry, type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TOP } from './body';
import type { Materials } from './materials';
import { ARM, ARM_TIP, BRIDGE, GUARD, GUARD_SCREWS, JACK, KNOBS, PICKUPS, SWITCH, place, smooth, type Pixel } from './trace';

export const GUARD_TOP = TOP + 0.24;
const lifted = ([x, y, z]: readonly [number, number, number]) => { const p = place([x, y]); return new Vector3(p.x, p.y, z); };

/** A flat disc or post that stands on the face instead of lying along y. */
function standing(top: number, bottom: number, height: number, sides = 24): BufferGeometry {
  return new CylinderGeometry(top, bottom, height, sides).rotateX(Math.PI / 2);
}

function capsuleShape(length: number, radius: number): Shape {
  return new Shape().absarc(length / 2, 0, radius, -Math.PI / 2, Math.PI / 2).absarc(-length / 2, 0, radius, Math.PI / 2, Math.PI * 1.5);
}

/** Everything that sits on the front of the body. `knobs` turn, `jack` is where the cable leaves. */
export function buildFace(m: Materials) {
  const face = new Group();
  const add = (geometry: BufferGeometry, material: Material | Material[], x = 0, y = 0, z = 0, turn = 0, parent = face) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.z = turn;
    parent.add(mesh);
    return mesh;
  };
  const screwHead = standing(0.17, 0.2, 0.08, 16);
  const slot = new RoundedBoxGeometry(0.24, 0.045, 0.03, 1, 0.01);
  const screw = (at: Vector2, z: number) => {
    add(screwHead, m.screw, at.x, at.y, z);
    for (const turn of [0.4, 0.4 + Math.PI / 2]) add(slot, m.dark, at.x, at.y, z + 0.035, turn);
  };

  const guard = new Shape(GUARD.flatMap((line) => smooth(line, 90)));
  add(new ExtrudeGeometry(guard, { depth: 0.16, bevelThickness: 0.04, bevelSize: 0.05, bevelOffset: -0.05, bevelSegments: 2 }), [m.guard, m.guardEdge], 0, 0, TOP + 0.04);
  GUARD_SCREWS.forEach((at) => screw(place(at), GUARD_TOP + 0.02));

  const magnet = standing(0.24, 0.24, 0.1, 20);
  for (const ends of PICKUPS) {
    const [a, b] = ends.map(place);
    const middle = a.clone().lerp(b, 0.5);
    const [length, turn] = [a.distanceTo(b), Math.atan2(b.y - a.y, b.x - a.x)];
    const pickup = new Group();
    pickup.position.set(middle.x, middle.y, GUARD_TOP);
    pickup.rotation.z = turn;
    face.add(pickup);
    add(new ExtrudeGeometry(capsuleShape(length + 0.3, 0.86), { depth: 0.34, bevelThickness: 0.12, bevelSize: 0.12, bevelOffset: -0.12, bevelSegments: 5, curveSegments: 20 }), m.cover, 0, 0, 0, 0, pickup);
    for (let i = 0; i < 6; i++) add(magnet, m.steel, (i / 5 - 0.5) * length, 0, 0.47, 0, pickup);
    const reach = b.clone().sub(a).setLength(length / 2 + 1.32);
    screw(middle.clone().add(reach), GUARD_TOP + 0.02);
    screw(middle.clone().sub(reach), GUARD_TOP + 0.02);
  }

  const skirt = new LatheGeometry([[0, 0], [1.24, 0], [1.26, 0.1], [0.86, 0.52], [0.8, 0.56], [0, 0.56]].map(([x, y]) => new Vector2(x, y)), 48).rotateX(Math.PI / 2);
  const { position, uv } = skirt.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / 2.6 + 0.5, position.getY(i) / 2.6 + 0.5);
  const grip = new CylinderGeometry(0.66, 0.78, 0.86, 96, 1).rotateX(Math.PI / 2);
  const ridges = grip.attributes.position;
  for (let i = 0; i < ridges.count; i++) {
    const [x, y] = [ridges.getX(i), ridges.getY(i)];
    const factor = Math.hypot(x, y) > 0.3 ? 1 + 0.045 * Math.sin(Math.atan2(y, x) * 24) : 1;
    ridges.setXY(i, x * factor, y * factor);
  }
  grip.computeVertexNormals();
  const knobs = KNOBS.map((at) => {
    const knob = new Group();
    const { x, y } = place(at);
    knob.position.set(x, y, GUARD_TOP + 0.05);
    add(skirt, m.dial, 0, 0, 0, 0, knob);
    add(grip, m.cover, 0, 0, 0.97, 0, knob);
    add(standing(0.5, 0.58, 0.05, 32), m.cover, 0, 0, 1.41, 0, knob);
    knob.scale.setScalar(1.1);
    face.add(knob);
    return knob;
  });

  const [switchA, switchB] = SWITCH.map(place);
  const switchTurn = Math.atan2(switchB.y - switchA.y, switchB.x - switchA.x);
  const switchAt = switchA.clone().lerp(switchB, 0.5);
  add(new RoundedBoxGeometry(2.8, 0.2, 0.04, 2, 0.02), m.dark, switchAt.x, switchAt.y, GUARD_TOP + 0.01, switchTurn);
  [switchA, switchB].forEach((at) => screw(at, GUARD_TOP + 0.02));
  const lever = switchA.clone().lerp(switchB, 0.74);
  const blade = add(new RoundedBoxGeometry(0.34, 0.12, 1.1, 2, 0.05), m.steel, lever.x, lever.y, GUARD_TOP + 0.45, switchTurn);
  const tip = add(new CapsuleGeometry(0.27, 0.55, 8, 20).rotateX(Math.PI / 2), m.cover, lever.x + 0.05, lever.y, GUARD_TOP + 1.1, switchTurn);
  blade.rotation.y = tip.rotation.y = 0.16;

  buildBridge(m, add, screw);
  const jack = buildJack(m, add, screw, face);
  return { face, knobs, jack };
}

type Add = (geometry: BufferGeometry, material: Material | Material[], x?: number, y?: number, z?: number, turn?: number, parent?: Group) => Mesh;
type Screw = (at: Vector2, z: number) => void;

/** Height of a string where it leaves the bridge. */
export const SADDLE_TOP = TOP + 1.42;
/** The strings start in the middle of the bridge plate. */
export const SADDLE_X = -1.1;

function buildBridge(m: Materials, add: Add, screw: Screw): void {
  const [a, b, c, d] = BRIDGE.map((p: Pixel) => place(p));
  const centre = a.clone().add(b).add(c).add(d).divideScalar(4);
  const long = d.clone().sub(a).add(c).sub(b).multiplyScalar(0.5);
  const turn = Math.atan2(long.y, long.x) + Math.PI / 2;
  const [length, depth] = [long.length(), (a.distanceTo(b) + c.distanceTo(d)) / 2];
  const z = TOP + 0.5;
  add(new RoundedBoxGeometry(depth, length, 0.26, 3, 0.09), m.steel, centre.x, centre.y, z - 0.13, turn);
  // The folded rear edge, which holds the intonation screws.
  const rear = centre.x - depth / 2 + 0.12;
  add(new RoundedBoxGeometry(0.22, length - 0.1, 0.8, 3, 0.08), m.steel, rear, centre.y, z + 0.26, turn);
  const [saddle, wall, rod, coil] = [new RoundedBoxGeometry(1.6, 0.84, 0.2, 3, 0.07), new RoundedBoxGeometry(1.6, 0.16, 0.42, 2, 0.06), new CylinderGeometry(0.07, 0.07, 1.3, 8).rotateZ(Math.PI / 2), new TorusGeometry(0.13, 0.03, 6, 14).rotateY(Math.PI / 2)];
  for (let i = 0; i < 6; i++) {
    const y = stringAt(i, 0);
    add(saddle, m.chrome, SADDLE_X - 0.35, y, z + 0.32);
    for (const side of [-0.36, 0.36]) add(wall, m.chrome, SADDLE_X - 0.35, y + side, z + 0.46);
    add(rod, m.screw, SADDLE_X - 1.4, y, z + 0.32);
    for (let turnOf = 0; turnOf < 6; turnOf++) add(coil, m.chrome, SADDLE_X - 1.24 - turnOf * 0.11, y, z + 0.32);
    screw(new Vector2(centre.x + depth / 2 - 0.42, centre.y + (0.5 - (i + 0.5) / 6) * (length - 0.7)), z + 0.03);
  }
  const arm = new CatmullRomCurve3(ARM.map(lifted));
  add(new TubeGeometry(arm, 60, 0.24, 14), m.chrome);
  add(standing(0.34, 0.38, 0.4), m.chrome, arm.points[0].x, arm.points[0].y, z + 0.15);
  const [from, to] = ARM_TIP.map(lifted);
  const tip = add(new LatheGeometry([[0, -2], [0.24, -2], [0.3, -1.8], [0.42, 1], [0.38, 1.7], [0.2, 1.98], [0, 2]].map(([x, y]) => new Vector2(x, y)), 28), m.cover);
  tip.position.copy(from).lerp(to, 0.5);
  tip.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.sub(from).normalize());
}

function buildJack(m: Materials, add: Add, screw: Screw, face: Group) {
  const [a, b] = JACK.map(place);
  const middle = a.clone().lerp(b, 0.5);
  const turn = Math.atan2(b.y - a.y, b.x - a.x);
  const plate = new Shape().absellipse(0, 0, 4.15, 1.8, 0, Math.PI * 2);
  plate.holes.push(new Path().absellipse(0.75, 0, 2.7, 1.18, 0, Math.PI * 2));
  add(new ExtrudeGeometry(plate, { depth: 0.1, bevelThickness: 0.07, bevelSize: 0.09, bevelOffset: -0.09, bevelSegments: 3, curveSegments: 48 }), m.chrome, middle.x, middle.y, TOP, turn);
  // The dish is flat: its normals are turned inwards, so that the light falls as if it were hollow.
  const dish = new CircleGeometry(1, 48);
  const { position, normal } = dish.attributes;
  for (let i = 0; i < position.count; i++) normal.setXYZ(i, ...new Vector3(-position.getX(i), -position.getY(i), 0.8).normalize().toArray());
  const local = (x: number, y: number) => new Vector2(x, y).rotateAround(new Vector2(), turn).add(middle);
  const bowl = local(0.75, 0);
  add(dish, m.steel, bowl.x, bowl.y, TOP + 0.05, turn).scale.set(2.72, 1.2, 1);
  for (const x of [-3.55, 3.75]) screw(local(x, 0), TOP + 0.18);

  const jack = new Group();
  const root = local(-1, 0);
  jack.position.set(root.x, root.y, TOP + 0.35);
  jack.rotation.z = turn;
  face.add(jack);
  const plug = new Group();
  plug.rotation.y = -0.16;
  jack.add(plug);
  const along = (top: number, bottom: number, length: number, from: number, material: Material) => {
    add(new CylinderGeometry(top, bottom, length, 28).rotateZ(-Math.PI / 2), material, from + length / 2, 0, 0, 0, plug);
  };
  along(0.62, 0.62, 0.22, -0.1, m.chrome);
  along(0.36, 0.36, 0.9, 0.1, m.gold);
  along(0.5, 0.44, 0.7, 0.9, m.gold);
  along(0.44, 0.5, 0.8, 1.6, m.gold);
  along(0.5, 0.52, 3.6, 2.4, m.chrome);
  along(0.26, 0.42, 1.2, 6, m.rubber);
  const exit = new Group();
  exit.position.x = 7;
  plug.add(exit);
  return exit;
}

/** How far each string is from the middle, bass side first, at `along` centimetres from the bridge. */
export function stringAt(index: number, along: number): number {
  const spread = 5.3 + (3.5 - 5.3) * (along / 64.8);
  return (0.5 - index / 5) * spread;
}

