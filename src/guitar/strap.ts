import { BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, Group, Mesh, Vector3 } from 'three';
import type { Materials } from './materials';
import { STRAP_BUTTONS, place } from './trace';

const WIDTH = 5;
const LEATHER = 9;

/** The strap hangs from the upper horn, swings behind the body and comes back to the tail. */
export function buildStrap(m: Materials): Group {
  const strap = new Group();
  const [horn, tail] = STRAP_BUTTONS.map((p) => place(p));
  /** Points on the middle of the band, each with the direction of its width. */
  const stops: [Vector3, Vector3][] = [
    [new Vector3(horn.x, horn.y + 0.3, 0.2), new Vector3(0.2, 1, 0.5)],
    [new Vector3(horn.x + 5, horn.y - 1.5, -2), new Vector3(0.5, 0.8, 0.3)],
    [new Vector3(horn.x + 4, horn.y - 9, -4.5), new Vector3(1, 0.1, 0.1)],
    [new Vector3(17, -9, -7), new Vector3(0.6, -0.8, 0)],
    [new Vector3(-6, -21, -7), new Vector3(0.4, -0.9, 0.1)],
    [new Vector3(-21, -26, -4), new Vector3(0.1, -1, 0.1)],
    [new Vector3(-31, -19, -1), new Vector3(-0.9, -0.4, 0.1)],
    [new Vector3(-29, -7, 0), new Vector3(-0.8, 0.5, 0.3)],
    [new Vector3(tail.x - 0.6, tail.y, 0.2), new Vector3(0.1, 1, 0.4)],
  ];
  const middle = new CatmullRomCurve3(stops.map(([p]) => p), false, 'centripetal');
  const widths = new CatmullRomCurve3(stops.map(([, w]) => w.normalize()), false, 'catmullrom');
  const total = middle.getLength();

  const band = (from: number, to: number, repeat: number) => {
    const steps = 90;
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = (from + ((to - from) * i) / steps) / total;
      const t = middle.getUtoTmapping(u);
      const centre = middle.getPoint(t);
      const along = middle.getTangent(t);
      const across = widths.getPoint(t);
      across.addScaledVector(along, -across.dot(along)).setLength(WIDTH / 2);
      for (const side of [-1, 1]) {
        position.push(...centre.clone().addScaledVector(across, side).toArray());
        uv.push((side + 1) / 2, ((to - from) * i) / steps / repeat);
      }
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  };
  strap.add(new Mesh(band(0, LEATHER, 1), m.leather), new Mesh(band(LEATHER - 0.6, total - LEATHER + 0.6, WIDTH * 2), m.woven), new Mesh(band(total - LEATHER, total, 1), m.leather));

  const button = new CylinderGeometry(0.75, 0.5, 0.9, 24);
  const upper = new Mesh(button, m.chrome);
  upper.position.set(horn.x, horn.y + 0.3, 0);
  const rear = new Mesh(button, m.chrome);
  rear.position.set(tail.x - 0.5, tail.y, 0);
  rear.rotation.z = Math.PI / 2;
  strap.add(upper, rear);
  return strap;
}
