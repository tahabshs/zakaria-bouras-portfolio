import {
  ACESFilmicToneMapping, DirectionalLight, MathUtils, Mesh, PerspectiveCamera, Plane, Raycaster, Scene, SpotLight, SRGBColorSpace, Texture, TextureLoader, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { bodyInBackground } from '../guitar/bodyInBackground';
import { Guitar } from '../guitar/guitar';
import { stringAt } from '../guitar/face';
import { SCALE } from '../guitar/trace';
import { mirror, type Mirror } from './mirror';
import { arrival, tall, wide, type Chapter, type Pose } from './poses';
import { stageReflections } from './reflections';

const STRING_PLANE = 3.6;
/** Lets the browser draw and react between two steps of preparation. */
const breathe = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });
const { clamp, lerp, damp } = MathUtils;

export interface StageFrame {
  time: number;
  delta: number;
  chapter: Chapter;
  /** 0 when the chapter begins, 1 when it ends. */
  progress: number;
  /** Pointer from -1 to 1. */
  pointer: { x: number; y: number };
  still: boolean;
  /** Whether the camera floats a little by itself. */
  drift: boolean;
}

/** One guitar, its lights and its camera, drawn on a transparent canvas behind the page. */
export class Stage {
  readonly guitar: Guitar;
  /** How distorted the amplifier is, from 0 to 1. Turns the volume knob and roughens the strings. */
  drive = 0;
  private readonly renderer: WebGLRenderer;
  private readonly fullRatio: number;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 1, 500);
  private readonly key = new SpotLight('#ffe2c4', 0, 0, 0.5, 0.9, 1.8);
  private readonly rim = new DirectionalLight('#8fb2e6', 0.9);
  /** The sun behind the guitar in the opening. It only draws the edges. */
  private readonly sun = new DirectionalLight('#ff9a48', 0);
  private readonly mirror: Mirror;
  private readonly ray = new Raycaster();
  private readonly plane = new Plane(new Vector3(0, 0, 1), -STRING_PLANE);
  private readonly now: Pose = { from: new Vector3(), to: new Vector3(), up: new Vector3(0, 1, 0) };
  private readonly goal: Pose = { from: new Vector3(), to: new Vector3(), up: new Vector3() };
  private readonly view: Pose = { from: new Vector3(), to: new Vector3(), up: new Vector3() };
  private readonly sway = new Vector2();
  private readonly point = new Vector3();
  private width = 1;
  private height = 1;
  private chapter: Chapter | null = null;
  private born = 0;
  private resized = false;
  private entering = false;

  /** Prepares everything in small steps, so that the page stays smooth meanwhile. */
  static async create(host: HTMLElement): Promise<Stage> {
    const body = bodyInBackground();
    const stage = new Stage(host, new Guitar(await body));
    await breathe();
    stage.scene.environment = stageReflections(stage.renderer);
    await breathe();
    await stage.renderer.compileAsync(stage.scene, stage.camera);
    const textures = new Set<Texture>();
    stage.guitar.traverse((part) => {
      if (part instanceof Mesh) for (const value of Object.values(part.material)) if (value instanceof Texture) textures.add(value);
    });
    for (const texture of textures) {
      if (texture.image) stage.renderer.initTexture(texture);
      await breathe();
    }
    if (import.meta.env.DEV) console.info('guitar:', stage.renderer.info.programs?.length, 'shaders');
    return stage;
  }

  private constructor(private readonly host: HTMLElement, guitar: Guitar) {
    this.guitar = guitar;
    const small = Math.min(innerWidth, innerHeight) < 600;
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.fullRatio = Math.min(devicePixelRatio, small ? 1.75 : 2);
    this.renderer.setPixelRatio(this.fullRatio);
    // Looking for shader errors makes the browser wait for the graphics card.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.setClearColor(0, 0);
    const art = new TextureLoader().load('/photos/album-head-736.webp');
    art.colorSpace = SRGBColorSpace;
    this.mirror = mirror(this.guitar.materials.lacquer, art);
    this.rim.position.set(40, 14, -20);
    const fill = new DirectionalLight('#ffe7cf', 0.35);
    fill.position.set(10, -20, 50);
    this.sun.position.set(6, 16, -34);
    this.scene.add(this.sun, this.guitar, this.key, this.key.target, this.rim, fill);
    this.resize();
    host.append(this.renderer.domElement);
  }

  /** Changed size, still lit for the first time, or with strings that sound. */
  get restless(): boolean {
    const changed = this.resized;
    this.resized = false;
    return changed || !this.born || performance.now() / 1000 - this.born < 3 || this.guitar.strings.moving;
  }

  /** Draws with a share of the full number of pixels, for a device that cannot keep up. */
  sharpen(share: number): void {
    this.renderer.setPixelRatio(Math.max(0.75, this.fullRatio * share));
    this.resized = true;
  }

  get portrait(): boolean {
    return this.width < this.height;
  }

  resize(): void {
    if (this.host.clientWidth === this.width && this.host.clientHeight === this.height) return;
    this.resized = true;
    this.width = this.host.clientWidth;
    this.height = this.host.clientHeight;
    this.camera.aspect = this.width / this.height;
    // On a wide but low window the guitar keeps its width, on a narrow one its height.
    this.camera.fov = this.portrait ? 30 : clamp(2 * MathUtils.radToDeg(Math.atan(0.43 / this.camera.aspect)), 24, 44);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  }

  private aim(chapter: Chapter, progress: number): void {
    const poses = (this.portrait ? tall : wide)[chapter];
    const place = clamp(progress, 0, 1) * (poses.length - 1);
    const index = Math.min(Math.floor(place), poses.length - 2);
    const t = place - index;
    const eased = t * t * (3 - 2 * t);
    this.goal.from.lerpVectors(poses[index].from, poses[index + 1].from, eased);
    this.goal.to.lerpVectors(poses[index].to, poses[index + 1].to, eased);
    this.goal.up.lerpVectors(poses[index].up, poses[index + 1].up, eased);
  }

  render({ time, delta, chapter, progress, pointer, still, drift }: StageFrame): void {
    if (!this.born) this.born = time;
    this.aim(chapter, progress);
    // Within a chapter the camera travels; the cut to another one happens out of sight.
    const ease = this.chapter === chapter && !still ? 1 - Math.exp(-delta * 9) : 1;
    for (const part of ['from', 'to', 'up'] as const) this.now[part].lerp(this.goal[part], ease);
    // Seen for the first time in the opening, the guitar makes an entrance.
    const age = time - this.born;
    if (!this.chapter && chapter === 'hero' && !still && progress < 0.15) this.entering = true;
    this.entering &&= chapter === 'hero' && age < 3.6;
    this.chapter = chapter;

    const reach = still ? 0 : 1;
    this.sway.x = damp(this.sway.x, pointer.x * reach, 3, delta);
    this.sway.y = damp(this.sway.y, pointer.y * reach, 3, delta);
    const { from, to, up } = this.view;
    // Slow at first, along the strings, then ever calmer into its place.
    const t = this.entering ? clamp(age / 3.6, 0, 1) : 1;
    const arrived = t < 1 ? 1 - (1 - t * t * (3 - 2 * t)) ** 2.2 : 1;
    from.lerpVectors(arrival.from, this.now.from, arrived);
    to.lerpVectors(arrival.to, this.now.to, arrived);
    up.lerpVectors(arrival.up, this.now.up, arrived).normalize();
    const distance = from.distanceTo(to);
    this.camera.up.copy(up);
    this.camera.position.copy(from);
    this.camera.lookAt(to);
    this.camera.translateX(this.sway.x * distance * 0.09 + (still || !drift ? 0 : Math.sin(time * 0.35) * distance * 0.012));
    this.camera.translateY(this.sway.y * distance * 0.07);
    this.camera.lookAt(to);

    // The key light crosses the stage once, then follows the pointer a little.
    const entrance = still ? 1 : 1 - (1 - clamp((time - this.born) / 2.6, 0, 1)) ** 3;
    this.key.position.set(lerp(-110, -24, entrance) + this.sway.x * 26, 52 + this.sway.y * 14, 64);
    this.key.target.position.set(lerp(-60, -6, entrance), 0, 0);
    this.key.intensity = 7600 * entrance;
    this.sun.intensity = damp(this.sun.intensity, chapter === 'hero' ? 9 : 0, 4, delta);

    const { strings, knobs } = this.guitar;
    strings.roughness = damp(strings.roughness, this.drive, 6, delta);
    knobs[0].rotation.z = lerp(1.9, -2.7, strings.roughness);
    strings.update(time, delta);

    // Behind the track list the reflection steps back, so that the text stays easy to read.
    const facing = chapter === 'album' ? lerp(1, this.portrait ? 0.14 : 0.24, clamp(progress * 3.2 - 0.5, 0, 1)) : 0;
    this.mirror.strength.value = damp(this.mirror.strength.value, facing, 2.4, delta);
    this.mirror.time.value = still ? 0 : time;
    this.mirror.ripple.value = damp(this.mirror.ripple.value, 0.25, 1.1, delta);
    this.renderer.render(this.scene, this.camera);
  }

  pluck(index: number, power = 1): void {
    this.guitar.strings.pluck(index, power);
    this.mirror.ripple.value = Math.min(this.mirror.ripple.value + 0.5, 1.6);
  }

  ripple(): void {
    this.mirror.ripple.value = 1.6;
  }

  /** Where the cable leaves the guitar, in pixels of the window. */
  jack(): { x: number; y: number } {
    this.guitar.jack.getWorldPosition(this.point).project(this.camera);
    return { x: ((this.point.x + 1) / 2) * this.width, y: ((1 - this.point.y) / 2) * this.height };
  }

  private onStrings(x: number, y: number): Vector3 | null {
    this.ray.setFromCamera(new Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2), this.camera);
    const hit = this.ray.ray.intersectPlane(this.plane, this.point);
    return hit ? this.guitar.parts.worldToLocal(hit.clone()) : null;
  }

  /** The strings that a pointer crossed between two places in the window, in the order it met them. */
  crossed(x0: number, y0: number, x1: number, y1: number): number[] {
    const [a, b] = [this.onStrings(x0, y0), this.onStrings(x1, y1)];
    if (!a || !b) return [];
    const met: [number, number][] = [];
    for (let i = 0; i < 6; i++) {
      const [da, db] = [a.y - stringAt(i, a.x), b.y - stringAt(i, b.x)];
      if (da * db >= 0) continue;
      const t = da / (da - db);
      const along = lerp(a.x, b.x, t);
      if (along > 0 && along < SCALE) met.push([t, i]);
    }
    return met.sort(([a0], [b0]) => a0 - b0).map(([, i]) => i);
  }
}
