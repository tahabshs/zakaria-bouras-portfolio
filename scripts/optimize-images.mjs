/**
 * Turns the original photos into web sizes: npm run images -- "path/to/Pictures" [name ...]
 * The originals are only read. Metadata, including GPS, is dropped, and nothing is ever enlarged.
 */
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const [source = process.env.PHOTOS, ...only] = process.argv.slice(2);
if (!source) throw new Error('Give the folder with the original photos.');

const out = 'public/photos';
const WIDE = [640, 1080, 1600, 2400];
const TALL = [480, 800, 1200, 1600];

/** `file` is the start of the original's name. `crop` is left, top, width, height as parts of the picture. */
const photos = [
  { name: 'gap-cable', file: 'image00002', sizes: WIDE },
  { name: 'gap-cable-tall', file: 'image00003', sizes: TALL },
  { name: 'gap-curtain', file: 'image00007', sizes: WIDE },
  { name: 'gap-rehearsal', file: 'DSCF2449', sizes: WIDE },
  { name: 'gap-residency', file: '450387663', sizes: [480, 800, 1080] },
  // Four frames of the same L'Uzine evening. Their logo stays in the picture.
  { name: 'gap-luzine-1', file: '459459107', sizes: [480, 800, 1080] },
  { name: 'gap-luzine-2', file: '459486323', sizes: [480, 800, 1080] },
  { name: 'gap-luzine-3', file: '459557933', sizes: [480, 800, 1080] },
  { name: 'gap-luzine-4', file: '459656123', sizes: [480, 800, 1080] },
  { name: 'portrait-guitar', file: 'P1011411', sizes: TALL },
  { name: 'portrait-playing', file: 'P1011417', sizes: TALL },
  { name: 'portrait-profile', file: 'P1011418', sizes: TALL },
  { name: 'portrait-down', file: 'P1011421', sizes: TALL },
  { name: 'portrait-close', file: 'P1011440', sizes: TALL },
  { name: 'street', file: '339691866', sizes: [480, 768] },
  { name: 'film-rooftop', file: '433671988', sizes: [480, 800, 1080] },
  // Pictures that only exist inside Zakaria's portfolio PDF, exported from it.
  { name: 'film-medina', file: 'pdf-medina', sizes: [640, 1053] },
  { name: 'film-still', file: 'pdf-film-still', sizes: [480, 694] },
  { name: 'album-cover', file: 'pdf-cover', sizes: [320, 562] },
  { name: 'album-head', file: 'pdf-head', sizes: [480, 736] },
  // The 3D guitar itself, photographed in the browser, for before it loads and where it cannot run.
  { name: 'guitar-wide', file: 'guitar-wide', sizes: [960, 1440, 2160] },
  { name: 'guitar-tall', file: 'guitar-tall', sizes: [480, 960] },
  // Gentle Tides at Otto Bar. `fade` is where the picture has sunk into the dark page: from the left, right, top and bottom, as parts of the picture.
  { name: 'tides-bar', file: 'tides-wide', sizes: [640, 1080, 1600], fade: [0.13, 0.08, 0, 0.28] },
  { name: 'tides-floor', file: 'tides-tall', sizes: [480, 800, 1066], fade: [0.13, 0.08, 0.12, 0.16] },
  // A frame of the Totem & Friends video.
  { name: 'totem', file: 'totem-frame', sizes: [640, 960, 1280] },
  // Covers of the two singles.
  { name: 'cover-star', file: 'cover-star', sizes: [480, 800, 1200, 1600] },
  { name: 'cover-maze', file: 'cover-maze', sizes: [480, 800, 990] },
  // Hands and guitars only: the children in these pictures are not shown.
  { name: 'workshop-electric', file: '446224965', sizes: [360, 560], crop: [0.34, 0.265, 0.66, 0.29] },
  { name: 'workshop-acoustic', file: '446223713', sizes: [360, 560], crop: [0.4, 0.235, 0.6, 0.25] },
];

/** The colour of the page, --stage in the styles. */
const STAGE = [11, 9, 8];

/** Brightens a dark photo a little and lets its edges sink into the page. In the picture itself, because masks and blending are slow to draw. */
async function sink(image, [left, right, top, bottom]) {
  const { data, info: { width, height, channels } } = await image.removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const ramp = (at, start, end) => Math.min(1, start ? at / start : 1, end ? (1 - at) / end : 1);
  for (let y = 0, i = 0; y < height; y++) {
    const across = ramp(y / (height - 1), top, bottom);
    for (let x = 0; x < width; x++, i += channels) {
      const seen = across * ramp(x / (width - 1), left, right);
      for (let c = 0; c < 3; c++) {
        const bright = Math.min(255, Math.max(0, (Math.min(255, data[i + c] * 1.26) - 127.5) * 1.08 + 127.5));
        data[i + c] = Math.round(STAGE[c] + Math.max(0, bright - STAGE[c]) * seen);
      }
    }
  }
  return sharp(data, { raw: { width, height, channels } });
}

async function find(folder, start) {
  for (const entry of await readdir(folder, { recursive: true })) {
    if (path.basename(entry).startsWith(start) && (await stat(path.join(folder, entry))).isFile()) return path.join(folder, entry);
  }
  return null;
}

async function convert({ name, file, sizes, crop, fade }) {
  const original = await find(source, file);
  if (!original) return null;
  let image = sharp(await readFile(original)).rotate();
  const upright = await image.toBuffer({ resolveWithObject: true });
  let { width, height } = upright.info;
  image = sharp(upright.data);
  if (crop) {
    const [left, top, w, h] = crop.map((part, i) => Math.round(part * (i % 2 ? height : width)));
    [width, height] = [Math.min(w, width - left), Math.min(h, height - top)];
    image = image.extract({ left, top, width, height });
  }
  if (fade) image = await sink(image, fade);
  const widths = sizes.filter((size) => size <= width);
  if (!widths.length || (widths.at(-1) < width && width < sizes.at(-1))) widths.push(width);
  await Promise.all(widths.flatMap((size) => [
    image.clone().resize(size).avif({ quality: 52, effort: 3 }).toFile(`${out}/${name}-${size}.avif`),
    image.clone().resize(size).webp({ quality: 76 }).toFile(`${out}/${name}-${size}.webp`),
  ]));
  console.log(name, widths.join(' '));
  return [name, { width, height, widths }];
}

await mkdir(out, { recursive: true });
const manifest = 'src/data/photos.json';
const known = JSON.parse(await readFile(manifest, 'utf8').catch(() => '{}'));
for (const photo of photos.filter(({ name }) => !only.length || only.includes(name))) {
  const result = await convert(photo);
  if (result) known[result[0]] = result[1];
}
await mkdir('src/data', { recursive: true });
await writeFile(manifest, `${JSON.stringify(known, null, 2)}\n`);
