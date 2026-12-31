import { BufferAttribute, BufferGeometry, Vector2, type MeshPhysicalMaterial } from 'three';
import { BODY, place, smooth } from './trace';

/** Half of the body's thickness, and how round its edge is. */
export const TOP = 2.2;
const EDGE = 1.5;
/** Above 2 the edge eases into the flat top instead of starting with a kink, which gloss black would show. */
const POWER = 2.6;
const CELL = 0.44;

const { hypot, max, min, sqrt, exp, log, ceil } = Math;

/** Signed distance to the outline (negative inside) and the direction that leads out. */
function outlineDistance(outline: Vector2[]) {
  const count = outline.length;
  const normals = outline.map((_, i) => {
    const [a, b] = [outline[(i + count - 1) % count], outline[(i + 1) % count]];
    return new Vector2(b.y - a.y, a.x - b.x).normalize();
  });
  const area = outline.reduce((sum, p, i) => sum + p.x * outline[(i + 1) % count].y - outline[(i + 1) % count].x * p.y, 0);
  if (area < 0) normals.forEach((n) => n.negate());

  // This runs tens of millions of times, so it uses plain numbers only.
  const [ax, ay, ex, ey, inverse] = [0, 1, 2, 3, 4].map(() => new Float64Array(count));
  outline.forEach((p, i) => {
    const next = outline[(i + 1) % count];
    ax[i] = p.x;
    ay[i] = p.y;
    ex[i] = next.x - p.x;
    ey[i] = next.y - p.y;
    inverse[i] = 1 / (ex[i] * ex[i] + ey[i] * ey[i]);
  });
  return (x: number, y: number, out?: Vector2): number => {
    let best = Infinity;
    let inside = false;
    let segment = 0;
    let part = 0;
    for (let i = 0; i < count; i++) {
      const wx = x - ax[i];
      const wy = y - ay[i];
      let t = (wx * ex[i] + wy * ey[i]) * inverse[i];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = wx - ex[i] * t;
      const dy = wy - ey[i] * t;
      const d = dx * dx + dy * dy;
      if (d < best) {
        best = d;
        segment = i;
        part = t;
      }
      if (wy < 0 !== wy - ey[i] < 0 && wx < (ex[i] * wy) / ey[i]) inside = !inside;
    }
    out?.lerpVectors(normals[segment], normals[(segment + 1) % count], part).normalize();
    return inside ? -sqrt(best) : sqrt(best);
  };
}

/** Where the forearm rests, the top slopes away from this line. */
const [restA, restB] = [place([226, 1100]), place([214, 1530])];
const restNormal = new Vector2(restA.y - restB.y, restB.x - restA.x).normalize();
if (restNormal.dot(place([100, 1300]).sub(restA)) < 0) restNormal.negate();
const SLOPE = 0.34;
const SOFT = 0.6;

const beyondRest = (x: number, y: number) => ((x - restA.x) * restNormal.x + (y - restA.y) * restNormal.y) / SOFT;
const topHeight = (x: number, y: number): number => {
  const beyond = beyondRest(x, y);
  return TOP - SLOPE * SOFT * (beyond > 20 ? beyond : log(1 + exp(beyond)));
};
const topSlope = (x: number, y: number): number => SLOPE / (1 + exp(-beyondRest(x, y)));

/**
 * The body as one closed surface. A plain extrusion has flat facets in its rounded edge, which gloss black shows at once,
 * so the shape is described by distances, meshed on a grid, and every point is then moved exactly onto the surface.
 */
export function bodyGeometry(): BufferGeometry {
  const outline = smooth(BODY, 420, true);
  const distance = outlineDistance(outline);
  const direction = new Vector2();

  const field = (d: number, x: number, y: number, z: number) => {
    const across = d + EDGE;
    const up = (z > 0 ? z - topHeight(x, y) : -z - TOP) + EDGE;
    return across <= 0 || up <= 0
      ? max(across, up) - EDGE
      : (across ** POWER + up ** POWER) ** (1 / POWER) - EDGE;
  };

  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const [x0, y0, z0] = [min(...xs) - CELL * 1.5, min(...ys) - CELL * 1.5, -TOP - CELL * 1.27];
  const nx = ceil((max(...xs) - x0) / CELL) + 2;
  const ny = ceil((max(...ys) - y0) / CELL) + 2;
  const nz = ceil((TOP - z0) / CELL) + 2;
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);

  const flat = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) flat[i + nx * j] = distance(x0 + i * CELL, y0 + j * CELL);
  const values = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) values[at(i, j, k)] = field(flat[i + nx * j], x0 + i * CELL, y0 + j * CELL, z0 + k * CELL);

  const positions: number[] = [];
  const normals: number[] = [];
  /** What the edge is made of at each point: how far across and up it is, and which way is out. See `polish`. */
  const edge: number[] = [];
  const out: number[] = [];
  const vertexOf = new Int32Array(nx * ny * nz).fill(-1);
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, c >> 2]);
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = corners.map(([a, b, c]) => values[at(i + a, j + b, k + c)]);
    let [cx, cy, cz, hits] = [0, 0, 0, 0];
    for (const [a, b] of edges) {
      if (v[a] < 0 === v[b] < 0) continue;
      const t = v[a] / (v[a] - v[b]);
      cx += corners[a][0] + (corners[b][0] - corners[a][0]) * t;
      cy += corners[a][1] + (corners[b][1] - corners[a][1]) * t;
      cz += corners[a][2] + (corners[b][2] - corners[a][2]) * t;
      hits++;
    }
    if (!hits) continue;
    let [x, y, z] = [x0 + (i + cx / hits) * CELL, y0 + (j + cy / hits) * CELL, z0 + (k + cz / hits) * CELL];
    let n = [0, 0, 1];
    // Well inside the outline the edge plays no part, so the exact distance is not needed.
    const deep = flat[i + nx * j] < -EDGE - CELL * 2;
    for (let step = 0; step < 3; step++) {
      const d = deep ? -EDGE * 2 : distance(x, y, direction);
      const upper = z > 0;
      const across = d + EDGE;
      const up = (upper ? z - topHeight(x, y) : -z - TOP) + EDGE;
      const lift = upper ? topSlope(x, y) : 0;
      const wAcross = across > 0 || across > up ? max(across, 1e-6) ** (POWER - 1) : 0;
      const wUp = up > 0 || up >= across ? max(up, 1e-6) ** (POWER - 1) : 0;
      n = [direction.x * wAcross + restNormal.x * lift * wUp, direction.y * wAcross + restNormal.y * lift * wUp, (upper ? 1 : -1) * wUp];
      const length = hypot(n[0], n[1], n[2]) || 1;
      n = n.map((part) => part / length);
      const off = field(d, x, y, z);
      x -= n[0] * off;
      y -= n[1] * off;
      z -= n[2] * off;
    }
    vertexOf[at(i, j, k)] = positions.length / 3;
    positions.push(x, y, z);
    normals.push(n[0], n[1], n[2]);
    const upper = z > 0;
    edge.push((deep ? flat[i + nx * j] : distance(x, y, direction)) + EDGE, (upper ? z - topHeight(x, y) : -z - TOP) + EDGE);
    out.push(direction.x, direction.y, upper ? topSlope(x, y) : 0, upper ? 1 : -1);
  }

  const index: number[] = [];
  const steps = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = at(i, j, k);
    for (let axis = 0; axis < 3; axis++) {
      const inside = values[here] < 0;
      if (inside === values[here + steps[axis]] < 0) continue;
      const [u, w] = [steps[(axis + 1) % 3], steps[(axis + 2) % 3]];
      const [a, b, c, d] = [vertexOf[here - u - w], vertexOf[here - w], vertexOf[here], vertexOf[here - u]];
      if (inside) index.push(a, b, c, a, c, d);
      else index.push(a, c, b, a, d, c);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('edge', new BufferAttribute(new Float32Array(edge), 2));
  geometry.setAttribute('outward', new BufferAttribute(new Float32Array(out), 4));
  geometry.setIndex(index);
  return geometry;
}

/**
 * Works out the direction of the surface for every pixel instead of every corner of the mesh.
 * Highlights on gloss black then run along the edge in one clean line.
 */
export function polish(material: MeshPhysicalMaterial): void {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 edge;\nattribute vec4 outward;\nvarying vec2 vEdge;\nvarying vec4 vOutward;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge;\nvOutward = outward;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vEdge;\nvarying vec4 vOutward;\nuniform mat3 normalMatrix;')
      .replace('#include <normal_fragment_begin>', /* glsl */ `#include <normal_fragment_begin>
        vec2 share = pow(max(vEdge, vec2(1e-5)), vec2(${(POWER - 1).toFixed(2)}));
        vec2 rest = vec2(${restNormal.x.toFixed(5)}, ${restNormal.y.toFixed(5)});
        normal = normalize(normalMatrix * vec3(vOutward.xy * share.x + rest * vOutward.z * share.y, sign(vOutward.w) * share.y));
        nonPerturbedNormal = normal;`);
  };
}
