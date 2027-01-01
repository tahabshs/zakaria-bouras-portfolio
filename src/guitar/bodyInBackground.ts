import { BufferAttribute, BufferGeometry } from 'three';
import { bodyGeometry } from './body';

interface Answer {
  attributes: { name: string; array: Float32Array; itemSize: number }[];
  index: Uint32Array;
}

/** The body from a worker, or made right here where workers are not allowed. */
export function bodyInBackground(): Promise<BufferGeometry> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('./body.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data: { attributes, index } }: MessageEvent<Answer>) => {
      const geometry = new BufferGeometry();
      for (const { name, array, itemSize } of attributes) geometry.setAttribute(name, new BufferAttribute(array, itemSize));
      geometry.setIndex(new BufferAttribute(index, 1));
      worker.terminate();
      resolve(geometry);
    };
    worker.onerror = () => {
      worker.terminate();
      resolve(bodyGeometry());
    };
  });
}
