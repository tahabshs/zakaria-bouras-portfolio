import { Color, CylinderGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { SADDLE_TOP, SADDLE_X, stringAt } from './face';
import { FRET_TOP, stringTail } from './neck';
import { SCALE } from './trace';

export const STRING_COUNT = 6;
const NUT_Z = FRET_TOP + 0.12;

interface GuitarString {
  amount: number;
  uniforms: { uAmount: { value: number }; uTime: { value: number }; uSpeed: { value: number }; uRough: { value: number } };
  material: MeshStandardMaterial;
}

/** Six strings that swing between bridge and nut. */
export class Strings extends Group {
  private readonly strings: GuitarString[] = [];
  /** 0 is a clean swing, 1 is the ragged one of an overdriven amplifier. */
  roughness = 0;

  constructor() {
    super();
    for (let i = 0; i < STRING_COUNT; i++) this.addString(i);
  }

  private addString(index: number): void {
    const radius = MathUtils.lerp(0.066, 0.03, index / 5);
    const from = new Vector3(SADDLE_X, stringAt(index, 0), SADDLE_TOP - 0.42 + radius);
    const to = new Vector3(SCALE, stringAt(index, SCALE), NUT_Z);
    const length = from.distanceTo(to);
    const uniforms = { uAmount: { value: 0 }, uTime: { value: 0 }, uSpeed: { value: 70 + index * 11 }, uRough: { value: 0 } };
    const material = new MeshStandardMaterial({
      color: index < 3 ? '#c9c2b6' : '#e6e6e8', roughness: index < 3 ? 0.4 : 0.22, metalness: 1, emissive: new Color('#ff9a3c'), emissiveIntensity: 0,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uAmount, uTime, uSpeed, uRough;')
        .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
          float along = position.y / ${length.toFixed(3)} + 0.5;
          float body = sin(along * 3.14159);
          float swing = body * sin(uTime * uSpeed) + 0.3 * sin(along * 6.28318) * sin(uTime * uSpeed * 1.93);
          float teeth = abs(fract(along * 17.0 - uTime * 3.0) - 0.5) * 4.0 - 1.0;
          swing = mix(swing, swing * 0.7 + teeth * body * 0.8 * sin(uTime * uSpeed * 0.7), uRough);
          transformed.x += swing * uAmount;
          transformed.z += swing * uAmount * 0.35;`);
    };
    const mesh = new Mesh(new CylinderGeometry(radius, radius, length, 8, 160, true), material);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize());
    mesh.frustumCulled = false;
    this.add(mesh, new Mesh(stringTail(index), material));

    // Behind the saddle the string dives into the bridge.
    const rear = new Vector3(SADDLE_X - 0.95, from.y, from.z - 0.45);
    const short = new Mesh(new CylinderGeometry(radius, radius, rear.distanceTo(from), 8), material);
    short.position.copy(rear).lerp(from, 0.5);
    short.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), from.clone().sub(rear).normalize());
    this.add(short);
    this.strings.push({ amount: 0, uniforms, material });
  }

  /** Sets a string moving. `power` goes from 0 to 1. */
  pluck(index: number, power = 1): void {
    const string = this.strings[index];
    if (string) string.amount = Math.max(string.amount, 0.12 + 0.22 * MathUtils.clamp(power, 0, 1));
  }

  /** True while at least one string is visibly moving. */
  get moving(): boolean {
    return this.strings.some(({ amount }) => amount > 0.002);
  }

  update(time: number, delta: number): void {
    for (const string of this.strings) {
      string.amount *= Math.exp(-delta * 1.7);
      if (string.amount < 0.001) string.amount = 0;
      string.uniforms.uAmount.value = string.amount;
      string.uniforms.uTime.value = time;
      string.uniforms.uRough.value = this.roughness;
      string.material.emissiveIntensity = Math.min(string.amount * 5, 1.2);
    }
  }
}
