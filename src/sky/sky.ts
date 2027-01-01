import { fragment, vertex } from './shader';

export interface SkyFrame {
  time: number;
  /** How far the eclipse has caught fire, 0 to 1. */
  lit: number;
  /** How strongly the strings swing, 0 to 1. */
  strum: number;
  /** 0 is the eclipse, 1 is full daylight. */
  dawn: number;
  look: { x: number; y: number };
  /** How far the name has been scrolled up, in parts of the window. */
  rise: number;
}

/** 256 by 256 random values. Green holds the next layer, which is red moved by 37 and 17. */
function grain(): Uint8Array {
  const random = Uint8Array.from({ length: 65536 }, () => Math.random() * 256);
  return Uint8Array.from({ length: 131072 }, (_, i) => {
    const [x, y] = [(i >> 1) & 255, i >> 9];
    return i & 1 ? random[((y + 17) & 255) * 256 + ((x + 37) & 255)] : random[y * 256 + x];
  });
}

/** The sky behind the name: one shader on its own canvas, so that it can appear long before the 3D guitar is ready. */
export class Sky {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly places = new Map<string, WebGLUniformLocation | null>();
  private readonly rings = Array.from({ length: 4 }, () => ({ born: -10, power: 0 }));
  private sun = { x: 0.5, y: 0.5, radius: 0.4 };
  private scale = 1;

  /** Fails where WebGL 2 is missing. The graphics card prepares the shader by itself meanwhile, so the page never waits for it. */
  static async create(canvas: HTMLCanvasElement, small: boolean): Promise<Sky> {
    const sky = new Sky(canvas, small);
    const { gl, program } = sky;
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    while (parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await new Promise((resolve) => { setTimeout(resolve, 30); });
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'The sky does not compile');
    sky.prepare();
    return sky;
  }

  private constructor(private readonly canvas: HTMLCanvasElement, private readonly small: boolean) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('No WebGL 2');
    this.gl = gl;
    const program = this.program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
  }

  private prepare(): void {
    const { gl, program } = this;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    // One triangle that covers the window.
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(this.at('uNoise'), 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 256, 256, 0, gl.RG, gl.UNSIGNED_BYTE, grain());
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  }

  private at(name: string): WebGLUniformLocation | null {
    if (!this.places.has(name)) this.places.set(name, this.gl.getUniformLocation(this.program, name));
    return this.places.get(name)!;
  }

  /** `sun` is in pixels of the window. `name` is a picture of the white letters on black, as large as the window. */
  resize(sun: { x: number; y: number; radius: number }, name: TexImageSource): void {
    const { gl, canvas } = this;
    // Everything here is soft, so fewer pixels than the screen has are enough.
    this.scale = this.small ? 1 : Math.min(devicePixelRatio, 1.25) * 0.8;
    canvas.width = Math.round(canvas.clientWidth * this.scale);
    canvas.height = Math.round(canvas.clientHeight * this.scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    this.sun = sun;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, name);
    gl.uniform1i(this.at('uRays'), this.small ? 20 : 34);
  }

  /** Sends a ring of light outwards. */
  ring(time: number, power: number): void {
    const oldest = this.rings.reduce((a, b) => (a.born < b.born ? a : b));
    const newest = Math.max(...this.rings.map(({ born }) => born));
    if (time - newest < 0.14) return;
    Object.assign(oldest, { born: time, power });
  }

  /** Whether rings are still on their way. */
  busy(time: number): boolean {
    return this.rings.some(({ born }) => time - born < 2.5);
  }

  render({ time, lit, strum, dawn, look, rise }: SkyFrame): void {
    const { gl, canvas, sun, scale } = this;
    gl.uniform2f(this.at('uSize'), canvas.width, canvas.height);
    gl.uniform3f(this.at('uSun'), (sun.x - look.x * 5) * scale, canvas.height - (sun.y + look.y * 5) * scale, sun.radius * (1 + dawn * 0.5) * scale);
    gl.uniform2f(this.at('uLook'), look.x, look.y);
    for (const [name, value] of Object.entries({ uTime: time % 1000, uLit: lit, uStrum: strum, uDawn: dawn, uRise: rise })) gl.uniform1f(this.at(name), value);
    gl.uniform2fv(this.at('uRings'), this.rings.flatMap(({ born, power }) => [Math.min(time - born, 10), power]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
