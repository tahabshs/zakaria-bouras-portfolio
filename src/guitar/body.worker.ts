import { bodyGeometry } from './body';

/** Works out the body's shape away from the page, so that scrolling never waits for it. */
const geometry = bodyGeometry();
const attributes = Object.entries(geometry.attributes).map(([name, { array, itemSize }]) => ({ name, array: array as Float32Array, itemSize }));
const index = new Uint32Array(geometry.index!.array);
postMessage({ attributes, index }, { transfer: [index.buffer, ...attributes.map(({ array }) => array.buffer)] });
