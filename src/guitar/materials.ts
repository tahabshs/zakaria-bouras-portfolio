import { CanvasTexture, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';

/** The same "random" numbers on every visit. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Wood with its grain along x. The geometry gives centimetres, so `repeat` is one over the size of the picture. */
function wood(base: string, light: string, dark: string, seed: number, strokes: number) {
  const texture = paint(1024, 256, (ctx) => {
    const random = seeded(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < strokes; i++) {
      ctx.globalAlpha = random() * 0.3;
      ctx.fillStyle = random() > 0.55 ? light : dark;
      const [x, y, w] = [random() * 1024, random() * 256, 80 + random() * 420];
      for (const shift of [-1024, 0]) ctx.fillRect(x + shift, y, w, 0.6 + random() * 2);
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(1 / 26, 1 / 7);
  return texture;
}

/** The woven band: white and pale blue scrolls with gold flowers, on black between two gold lines. */
function wovenTexture() {
  const texture = paint(256, 512, (ctx) => {
    ctx.fillStyle = '#0e0f16';
    ctx.fillRect(0, 0, 256, 512);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#c08a35';
    ctx.lineWidth = 7;
    ctx.strokeRect(12, -20, 232, 552);
    const flower = (y: number, petals: number, reach: number, colour: string, heart: string) => {
      for (let i = 0; i < petals; i++) {
        ctx.save();
        ctx.translate(128, y);
        ctx.rotate((i / petals) * Math.PI * 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(reach * 0.32, reach * 0.55, 0, reach);
        ctx.quadraticCurveTo(-reach * 0.32, reach * 0.55, 0, 0);
        ctx.fillStyle = colour;
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(128, y, reach * 0.17, 0, 7);
      ctx.fillStyle = heart;
      ctx.fill();
    };
    const scroll = (x: number, y: number, turn: number, way: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const angle = turn + way * i * 0.17;
        const radius = 40 - i * 0.82;
        ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
      }
      ctx.stroke();
    };
    for (const [colour, width] of [['#6f8fd0', 15], ['#eef2fb', 9]] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      for (const y of [82, 174, 338, 430]) for (const side of [-1, 1]) {
        const up = y === 82 || y === 338 ? 1 : -1;
        scroll(128 + side * 56, y, up * Math.PI * 0.5, side * up);
      }
      ctx.beginPath();
      ctx.ellipse(128, 128, 26, 44, 0, 0, 7);
      ctx.ellipse(128, 384, 26, 44, 0, 0, 7);
      ctx.stroke();
    }
    flower(0, 8, 62, '#d39b3f', '#f7ecd4');
    flower(512, 8, 62, '#d39b3f', '#f7ecd4');
    flower(256, 8, 62, '#d39b3f', '#f7ecd4');
    flower(128, 4, 30, '#eef2fb', '#d39b3f');
    flower(384, 4, 30, '#eef2fb', '#d39b3f');
  });
  texture.wrapT = RepeatWrapping;
  return texture;
}

/** The numbers printed around a knob. */
function dialTexture() {
  return paint(512, 512, (ctx) => {
    ctx.fillStyle = '#eceae3';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#4a4c50';
    ctx.font = '600 40px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 1; i <= 10; i++) {
      ctx.save();
      ctx.translate(256, 256);
      ctx.rotate((i / 11) * Math.PI * 2);
      ctx.fillText(String(i), 0, -216);
      ctx.restore();
    }
  });
}

/** The name on the headstock, where the maker's name would be. */
export function nameTexture() {
  return paint(1024, 200, (ctx) => {
    ctx.fillStyle = '#17110c';
    ctx.fontStretch = 'extra-condensed';
    ctx.font = '800 150px "Anybody Variable", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SATORI VOYAGE', 512, 104, 1000);
  });
}

export function createMaterials() {
  const metal = (color: string, roughness: number) => new MeshStandardMaterial({ color, roughness, metalness: 1 });
  const plastic = (color: string, roughness = 0.28) => new MeshPhysicalMaterial({ color, roughness, clearcoat: 0.5, clearcoatRoughness: 0.12 });
  return {
    lacquer: new MeshPhysicalMaterial({ color: '#040404', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.025, specularIntensity: 0.12 }),
    guard: plastic('#e9eaec', 0.2),
    guardEdge: plastic('#c4c5c8', 0.4),
    cover: plastic('#ece9e0', 0.34),
    dial: new MeshPhysicalMaterial({ map: dialTexture(), roughness: 0.34, clearcoat: 0.4, clearcoatRoughness: 0.2 }),
    chrome: metal('#dcdde0', 0.12),
    fret: metal('#f2efe8', 0.38),
    steel: metal('#b9b7b2', 0.32),
    screw: metal('#8d8a86', 0.35),
    gold: metal('#e0a93f', 0.24),
    dark: new MeshStandardMaterial({ color: '#0a0909', roughness: 0.7 }),
    maple: new MeshPhysicalMaterial({ map: wood('#dfb888', '#f1d6ac', '#b98a56', 11, 420), roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.25 }),
    rosewood: new MeshStandardMaterial({ map: wood('#33201b', '#6d4638', '#120907', 5, 620), roughness: 0.62 }),
    pearl: plastic('#f1efe8', 0.3),
    bone: plastic('#f2eee2', 0.35),
    woven: new MeshStandardMaterial({ map: wovenTexture(), roughness: 0.82, side: DoubleSide }),
    leather: new MeshStandardMaterial({ color: '#0f0e10', roughness: 0.5, side: DoubleSide }),
    rubber: new MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.48 }),
  };
}

export type Materials = ReturnType<typeof createMaterials>;
