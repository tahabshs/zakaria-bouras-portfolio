import { Group, Mesh } from 'three';
import { bodyGeometry, polish } from './body';
import { buildFace } from './face';
import { joinParts } from './merge';
import { createMaterials, type Materials } from './materials';
import { buildNeck } from './neck';
import { buildStrap } from './strap';
import { Strings } from './strings';

/** Zakaria's black and white electric guitar, in centimetres. Its middle is the origin; the neck points along x. */
export class Guitar extends Group {
  readonly materials: Materials = createMaterials();
  readonly strings = new Strings();
  /** Volume and two tone knobs, from the bridge outwards. */
  readonly knobs: Group[];
  /** The end of the plug, where the cable begins. */
  readonly jack: Group;
  readonly strap: Group;
  /** Holds all parts with the bridge as origin. */
  readonly parts = new Group();

  constructor(body = bodyGeometry()) {
    super();
    polish(this.materials.lacquer);
    const { face, knobs, jack } = buildFace(this.materials);
    this.knobs = knobs;
    this.jack = jack;
    this.strap = buildStrap(this.materials);
    this.parts.add(new Mesh(body, this.materials.lacquer), face, buildNeck(this.materials), this.strings, this.strap);
    this.parts.position.x = -28;
    this.add(this.parts);
    joinParts(this.parts, knobs, this.strings);
  }

  dispose(): void {
    this.traverse((part) => { if (part instanceof Mesh) part.geometry.dispose(); });
    for (const material of Object.values(this.materials)) {
      if ('map' in material) material.map?.dispose();
      material.dispose();
    }
  }
}
