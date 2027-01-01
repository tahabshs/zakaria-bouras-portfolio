import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

interface Photo { width: number; height: number; widths: number[] }

/** Writes `<photo name alt sizes>` in index.html out as a full <picture> with every size the photo has. */
function photos(): Plugin {
  return {
    name: 'photos',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const known: Record<string, Photo> = JSON.parse(readFileSync('src/data/photos.json', 'utf8'));
        return html.replace(/<photo\s([^>]*?)\/?>/g, (_, source: string) => {
          const attributes = Object.fromEntries([...source.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]));
          const { name, alt = '', sizes = '100vw', tall, eager, class: className } = attributes;
          const set = (photo: string, type: string) => known[photo].widths.map((w) => `/photos/${photo}-${w}.${type} ${w}w`).join(', ');
          const sources = (photo: string, media = '') => ['avif', 'webp'].map((type) => `<source type="image/${type}"${media} srcset="${set(photo, type)}" sizes="${sizes}"${media ? ` width="${known[photo].width}" height="${known[photo].height}"` : ''}>`).join('');
          const { width, height, widths } = known[name];
          const loading = eager === undefined ? 'loading="lazy" decoding="async"' : 'fetchpriority="high"';
          return `<picture${className ? ` class="${className}"` : ''}>${tall ? sources(tall, ' media="(orientation: portrait)"') : ''}${sources(name)}<img src="/photos/${name}-${widths.at(-1)}.webp" alt="${alt}" width="${width}" height="${height}" ${loading}></picture>`;
        });
      },
    },
  };
}

export default defineConfig({ plugins: [photos()], worker: { format: 'es' }, build: { target: 'es2022', chunkSizeWarningLimit: 700 } });
