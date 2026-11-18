// Chrome food cover (cloche) rendered with three.js on a transparent canvas.
// swap(onCovered): the cover comes down over the plate, onCovered() runs while the
// plate is hidden (swap the food there), then the cover tilts up and lifts away.
import * as THREE from 'three';
import { RoomEnvironment } from '/vendor/three/RoomEnvironment.js';

const clamp01 = (t) => Math.min(1, Math.max(0, t));
const lerp = (a, b, t) => a + (b - a) * t;
const span = (t, a, b) => clamp01((t - a) / (b - a)); // remap t in [a, b] to [0, 1]
const ease = {
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Phase lengths (ms). Exported so sound effects can be lined up with the motion.
export const TIMING = { cover: 1100, hold: 350, reveal: 1300 };

function buildLid(material) {
  // Profile in unit radius, Y up: rim flange, then a slightly flattened dome.
  const dome = [new THREE.Vector2(1.06, 0), new THREE.Vector2(1.06, 0.025), new THREE.Vector2(1.0, 0.04)];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * (Math.PI / 2);
    dome.push(new THREE.Vector2(Math.cos(a) * 0.99, 0.04 + Math.sin(a) * 0.6));
  }
  const knob = [
    [0.08, 0.63], [0.05, 0.67], [0.045, 0.7], [0.1, 0.73],
    [0.125, 0.765], [0.11, 0.8], [0.06, 0.82], [0, 0.825],
  ].map(([x, y]) => new THREE.Vector2(x, y));

  const lid = new THREE.Group();
  lid.add(new THREE.Mesh(new THREE.LatheGeometry(dome, 128), material));
  lid.add(new THREE.Mesh(new THREE.LatheGeometry(knob, 64), material));
  lid.rotation.x = Math.PI / 2; // Y-up model -> Z-up world (Z points at the camera)
  return lid;
}

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(0,0,0,0.85)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.5)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function createCloche(container, { plateScale = 0.55 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = 'cloche';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(-1, 1.3, 2);
  scene.add(key);

  const steel = new THREE.MeshStandardMaterial({
    color: 0xe4e5ea,
    metalness: 1,
    roughness: 0.16,
    side: THREE.DoubleSide,
    envMapIntensity: 1.25,
  });

  // pivot sits on the near (bottom) edge of the plate so the cover hinges open from it.
  const pivot = new THREE.Group();
  const holder = new THREE.Group();
  holder.add(buildLid(steel));
  pivot.add(holder);
  pivot.visible = false;
  scene.add(pivot);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0 }),
  );
  shadow.visible = false;
  scene.add(shadow);

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 10);
  let R = 100; // plate radius in px (world units == px on the plate plane)
  let W = 1, H = 1;
  let pose = { y: 0, z: 0, theta: 0 };

  function away() {
    return { y: H * 0.95 + R * 2, z: R * 2.2, theta: 1.05 };
  }

  function setPose(p) {
    pose = p;
    pivot.position.set(0, -R + p.y, p.z);
    pivot.rotation.x = p.theta;
    // Shadow under the cover's centre, softer and fainter the higher it is.
    const cy = -R + p.y + R * Math.cos(p.theta);
    const lift = p.z + R * Math.sin(p.theta) * 0.5;
    const k = clamp01(lift / (R * 3));
    shadow.position.set(0, cy - lift * 0.15, 0.5);
    shadow.scale.setScalar(R * 2.5 * (1 + k * 0.8));
    shadow.material.opacity = 0.75 * (1 - k);
  }

  function resize() {
    W = container.clientWidth || innerWidth;
    H = container.clientHeight || innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const d = H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0, d);
    camera.near = 1;
    camera.far = d * 4;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    R = (Math.min(W, H) * plateScale) / 2;
    holder.position.set(0, R, 0);
    holder.scale.setScalar(R);
    setPose(pose);
    render();
  }

  const render = () => renderer.render(scene, camera);

  function animate(ms, frame) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const tick = (now) => {
        const t = clamp01((now - t0) / ms);
        setPose(frame(t));
        render();
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  // hooks.cover() fires as the cover starts moving in, hooks.hold() once it's closed
  // and the food has been swapped (the reveal starts TIMING.hold ms later).
  async function swap(onCovered, hooks = {}) {
    const A = away();
    pivot.visible = shadow.visible = true;

    // Cover: glide in from above, near edge lands first, then the far edge closes.
    hooks.cover?.();
    await animate(TIMING.cover, (t) => {
      const m = ease.inOut(span(t, 0, 0.7));
      return {
        y: lerp(A.y, 0, m),
        z: lerp(A.z, 0, m),
        theta: lerp(A.theta, 0, ease.inOut(span(t, 0.25, 1))),
      };
    });

    await onCovered();
    hooks.hold?.();
    await wait(TIMING.hold);

    // Reveal: tilt the far edge up, then lift away the way it came.
    await animate(TIMING.reveal, (t) => {
      const tilt = ease.inOut(span(t, 0, 0.45));
      const go = ease.in(span(t, 0.3, 1));
      return {
        y: lerp(0, A.y, go),
        z: lerp(0, A.z, ease.inOut(span(t, 0.2, 1))),
        theta: lerp(0, 0.8, tilt) + (A.theta - 0.8) * go,
      };
    });

    pivot.visible = shadow.visible = false;
    render();
  }

  addEventListener('resize', resize);
  resize();
  return { swap };
}
