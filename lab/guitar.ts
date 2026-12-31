/** A page to look at the guitar alone: drag to turn it, keys 1 to 6 play a string. ?view= picks a fixed view. */
import '@fontsource-variable/anybody/wdth.css';
import { ACESFilmicToneMapping, Color, DirectionalLight, OrthographicCamera, PerspectiveCamera, Scene, SpotLight, Vector3, WebGLRenderer, type Camera } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Guitar } from '../src/guitar/guitar';
import { stageReflections } from '../src/stage/reflections';

const view = new URLSearchParams(location.search).get('view') ?? 'free';
await document.fonts.load('700 100px "Anybody Variable"');

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = ACESFilmicToneMapping;
document.body.append(renderer.domElement);

const scene = new Scene();
scene.background = new Color('#0b0908');
scene.environment = stageReflections(renderer);
const started = performance.now();
const guitar = new Guitar();
console.info(`guitar built in ${Math.round(performance.now() - started)} ms`);
scene.add(guitar);

const key = new SpotLight('#ffd8b0', 8000, 0, 0.6, 0.8, 1.8);
key.position.set(-30, 50, 70);
const fill = new DirectionalLight('#9db9e8', 0.7);
fill.position.set(40, -10, 40);
scene.add(key, key.target, fill);

const perspective = new PerspectiveCamera(28, 1, 1, 600);
let camera: Camera = perspective;
const target = new Vector3();
/** Where the camera stands and where it looks, in the guitar's own centimetres. */
const views: Record<string, [number[], number[]]> = {
  free: [[-14, -20, 150], [6, -2, 0]],
  body: [[-34, -22, 62], [-24, -1, 1]],
  bridge: [[-40, -18, 26], [-27, -3, 3]],
  neck: [[18, -20, 34], [22, 0, 3]],
  head: [[36, -10, 32], [46, 1, 2]],
  edge: [[-60, -34, 22], [-22, 0, 0]],
  hero: [[-62, -40, 66], [-4, 2, 0]],
};
if (view === 'flat') {
  // Exactly the framing of the traced photo: 1800 by 1920 pixels, 22 of them to a centimetre.
  const flat = new OrthographicCamera(-1800 / 44, 1800 / 44, 1920 / 44, -1920 / 44, 1, 400);
  const turn = Math.atan2(0.7119, 0.7023);
  guitar.rotation.z = turn;
  guitar.updateMatrixWorld(true);
  const bridge = guitar.parts.localToWorld(new Vector3());
  const [dx, dy] = [(900 - 521.8) / 22, -(960 - 1349.9) / 22];
  flat.position.set(bridge.x + dx, bridge.y + dy, 200);
  camera = flat;
} else {
  const [from, to] = views[view] ?? views.free;
  perspective.position.fromArray(from);
  target.fromArray(to);
}
const controls = new OrbitControls(perspective, renderer.domElement);
controls.target.copy(target);
controls.enableDamping = true;
controls.update();

const resize = () => {
  renderer.setSize(innerWidth, innerHeight);
  perspective.aspect = innerWidth / innerHeight;
  perspective.updateProjectionMatrix();
};
addEventListener('resize', resize);
resize();
addEventListener('keydown', ({ key: name }) => guitar.strings.pluck(Number(name) - 1));

let last = performance.now();
renderer.setAnimationLoop((now) => {
  guitar.strings.update(now / 1000, Math.min((now - last) / 1000, 0.05));
  last = now;
  if (camera === perspective) controls.update();
  renderer.render(scene, camera);
  document.body.dataset.ready = '1';
});
