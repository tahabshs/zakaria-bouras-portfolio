import { Vector3 } from 'three';

/**
 * Where the camera stands for each chapter, in the guitar's own centimetres: the bridge is near x = -28,
 * the nut near x = 37, the strings look towards +z. `up` turns the picture, so that the guitar can stand or lean.
 */
export interface Pose {
  from: Vector3;
  to: Vector3;
  up: Vector3;
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const pose = (from: Vector3, to: Vector3, up = v(0, 1, 0)): Pose => ({ from, to, up: up.normalize() });

export type Chapter = 'hero' | 'film' | 'workshop' | 'album' | 'contact';

/** Each chapter moves from its first pose to its last while it is scrolled. */
export const wide: Record<Chapter, Pose[]> = {
  hero: [pose(v(-9, -26, 138), v(5.4, 1.4, 0), v(-0.13, 1, 0)), pose(v(-34, -44, 70), v(-16, -2, 0), v(-0.3, 1, 0))],
  film: [pose(v(-46, -34, 22), v(-25, -6, 1), v(0.3, 1, 0.2)), pose(v(-37, -30, 16), v(-27, -8.5, 3), v(0.12, 1, 0.2)), pose(v(-45, -19, 15), v(-24, -3, 3), v(-0.1, 1, 0.3))],
  workshop: [pose(v(11, -14, 58), v(13, 2.5, 3)), pose(v(12, -5, 40), v(12, 0.6, 3))],
  album: [pose(v(-38, 6, 44), v(-31, 6.5, 2)), pose(v(-39, 7.5, 27), v(-38, 6.2, 2), v(0.08, 1, 0))],
  contact: [pose(v(34, -40, 74), v(8, -3, 0), v(0.16, 1, 0)), pose(v(2, -22, 152), v(2, -19, 0), v(0.06, 1, 0))],
};

/** The guitar's entrance: the camera lies on the strings behind the bridge, then flies back to the first pose. */
export const arrival: Pose = pose(v(-50, -5, 9), v(20, 1, 3), v(0, 0.35, 1));

/** On an upright screen the guitar stands upright too. */
const left = v(-1, 0, 0);
export const tall: Record<Chapter, Pose[]> = {
  hero: [pose(v(8, -24, 205), v(15, 1, 0), v(1, 0.28, 0)), pose(v(-30, -34, 84), v(-14, 0, 0), v(1, 0.2, 0))],
  film: [pose(v(-52, -26, 34), v(-26, -6, 1), v(0.5, 1, 0.2)), pose(v(-42, -32, 26), v(-28, -9, 3), v(0.2, 1, 0.2)), pose(v(-50, -18, 24), v(-24, -4, 3), v(0, 1, 0.3))],
  workshop: [pose(v(-10, -8, 62), v(-6, 0, 3), left.clone()), pose(v(-4, 0, 34), v(-4, 0, 3), left.clone())],
  album: [pose(v(-38, 7, 52), v(-36, 5, 2)), pose(v(-39, 5, 38), v(-38.5, 3.5, 2))],
  contact: [pose(v(20, -30, 120), v(4, 0, 0), v(1, -0.3, 0)), pose(v(-40, -14, 200), v(-43, 0, 0), v(1, -0.18, 0))],
};
