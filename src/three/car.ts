/**
 * Общий код 3D-машины: загрузка модели (один раз), студийное окружение,
 * материалы «после» (глянец) и «до» (тусклая краска с паутинкой царапин).
 * Модель: «BMW M5 CS (F90)» by fvrenbld, Sketchfab, CC-BY-4.0 — подпись в подвале.
 * Подготовка модели: tools/model/prep.mjs (колёса вынесены в узлы wheel_*).
 */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export const MODEL_URL = './models/m5.glb';
export const CAR_LENGTH = 4.98; // м, реальная длина M5
export const ACCENT = new THREE.Color('#81D8D0');

/* ---------- загрузка (кэш на всю страницу) ---------- */
let gltfPromise: Promise<GLTF> | null = null;
const progressListeners = new Set<(p: number) => void>();
export function loadCarGLTF(onProgress?: (p: number) => void) {
  if (onProgress) progressListeners.add(onProgress);
  if (!gltfPromise) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    gltfPromise = loader.loadAsync(MODEL_URL, (e) => {
      if (e.total) progressListeners.forEach((f) => f(e.loaded / e.total));
    });
  }
  return gltfPromise;
}

/** Копия модели: длина 4.98 м, центр по X/Z в нуле, колёса на полу (y = 0). */
export function prepareModel(gltf: GLTF) {
  const model = gltf.scene.clone(true);
  const box0 = new THREE.Box3().setFromObject(model);
  model.scale.setScalar(CAR_LENGTH / box0.getSize(new THREE.Vector3()).x);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -box.min.y, -center.z);
  model.updateMatrixWorld(true);
  const size = box.getSize(new THREE.Vector3());
  const wheels: THREE.Object3D[] = [];
  model.traverse((o) => /^wheel_(RL|RR|FL|FR)$/.test(o.name) && wheels.push(o));
  return { model, size, wheels };
}

/* ---------- окружение: ночная студия с софтбоксами и лаймовой полосой ---------- */
export function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050506);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const panel = (color: THREE.ColorRepresentation, intensity: number, pos: number[], scale: number[], rotY = 0) => {
    const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }));
    m.position.fromArray(pos);
    m.scale.fromArray(scale);
    m.rotation.y = rotY;
    scene.add(m);
  };
  panel(0xffffff, 6, [0, 6, 0], [14, 0.1, 1.2]); // длинные софтбоксы сверху: «полосы» на глянце
  panel(0xffffff, 3, [0, 5.5, 3.2], [12, 0.1, 0.5]);
  panel(0xffffff, 3, [0, 5.5, -3.2], [12, 0.1, 0.5]);
  panel(0xffffff, 2.2, [-9, 2.5, 6], [0.3, 4, 2.5], 0.6); // боковые стойки
  panel(0xffffff, 1.6, [9, 2.5, -6], [0.3, 4, 2.5], 0.6);
  panel(ACCENT, 1.3, [0, 0.15, 7], [18, 0.25, 0.2]); // тёплые полосы у пола
  panel(ACCENT, 0.8, [0, 0.15, -7], [18, 0.25, 0.2]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.02).texture;
  pmrem.dispose();
  return env;
}

/* ---------- пол: контактная тень + тёплое свечение ---------- */
function radialTexture(stops: [number, string][]) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, col]) => grd.addColorStop(o, col));
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function floorFX(size: THREE.Vector3, glowStrength = 1) {
  const group = new THREE.Group();
  const plane = new THREE.PlaneGeometry(1, 1);
  const shadow = new THREE.Mesh(
    plane,
    new THREE.MeshBasicMaterial({ map: radialTexture([[0, 'rgba(0,0,0,0.9)'], [0.5, 'rgba(0,0,0,0.55)'], [0.9, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(size.x * 1.25, size.z * 1.6, 1);
  shadow.position.y = 0.002;
  const glow = new THREE.Mesh(
    plane,
    new THREE.MeshBasicMaterial({
      map: radialTexture([[0, 'rgba(129,216,208,0.75)'], [0.3, 'rgba(129,216,208,0.28)'], [0.62, 'rgba(129,216,208,0.06)'], [0.85, 'rgba(129,216,208,0)']]),
      transparent: true,
      opacity: glowStrength,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.scale.set(size.x * 1.45, size.z * 2.1, 1);
  glow.position.y = 0.001;
  glow.renderOrder = -1;
  group.add(glow, shadow);
  return group;
}

/** Свет студии: мягкое заполнение, ключевой сверху, акцентная подсветка снизу. */
export function studioLights(car: THREE.Object3D, scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x0b0c0e, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 8, 5);
  scene.add(key);
  const under = new THREE.PointLight(ACCENT, 0.7, 2.6, 2);
  under.position.set(0, 0.04, 1.0);
  const under2 = new THREE.PointLight(ACCENT, 0.5, 2.6, 2);
  under2.position.set(0, 0.04, -1.0);
  car.add(under, under2);
}

/**
 * Адаптивное качество: следит за временем между соседними кадрами и,
 * если устройство не тянет (~45 fps и ниже), снижает разрешение канваса ступенями до 0.75.
 * Возвращает функцию, которую надо вызывать после каждого отрисованного кадра.
 */
export function adaptiveQuality(renderer: THREE.WebGLRenderer, max: number) {
  let ratio = Math.min(window.devicePixelRatio || 1, max);
  renderer.setPixelRatio(ratio);
  let acc = 0;
  let n = 0;
  let last = 0;
  return () => {
    const now = performance.now();
    if (last && now - last < 100) {
      acc += now - last;
      n++;
    }
    last = now;
    if (n < 40) return;
    const avg = acc / n;
    acc = n = 0;
    if (avg > 22 && ratio > 0.75) {
      ratio = Math.max(0.75, ratio - 0.25);
      renderer.setPixelRatio(ratio); // three сам пересчитает размер буфера
    }
  };
}

/* ---------- процедурная «паутинка» и пыль для состояния «до» ---------- */
const WORN_GLSL = /* glsl */ `
varying vec3 vWornPos;
varying vec3 vWornNrm;
float wHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wNoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// концентрические дуги вокруг нескольких центров — следы круговой мойки
float wSwirl(vec2 p){
  float acc = 0.0;
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    vec2 c = vec2(fk * 1.3 - 2.0, sin(fk * 2.1) * 0.5 + 0.6);
    vec2 d = p - c;
    float r = length(d);
    float a = atan(d.y, d.x);
    float ring = abs(fract(r * 26.0 + wNoise(vec2(a * 2.0, r * 3.0)) * 2.0) - 0.5);
    float line = smoothstep(0.035, 0.0, ring);
    float gate = smoothstep(0.66, 0.8, wNoise(vec2(a * 5.0 + fk * 13.0, floor(r * 26.0) * 0.31)));
    acc += line * gate;
  }
  return clamp(acc, 0.0, 1.0);
}
float wScratches(vec3 p, vec3 n){
  vec3 w = abs(n); w /= (w.x + w.y + w.z + 1e-4);
  return wSwirl(p.zy) * w.x + wSwirl(p.xz) * w.y + wSwirl(p.xy) * w.z;
}
float wDust(vec3 p){ return wNoise(p.xy * 38.0 + p.z * 11.0) * wNoise(p.zy * 9.0 + p.x * 5.0); }
`;

function wornPaint(base: THREE.MeshPhysicalMaterial) {
  base.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWornPos;\nvarying vec3 vWornNrm;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvWornPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWornNrm = normalize(mat3(modelMatrix) * objectNormal);',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + WORN_GLSL)
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nfloat wS = wScratches(vWornPos, vWornNrm);\nfloat wD = wDust(vWornPos);\ndiffuseColor.rgb += vec3(0.04) * wS + vec3(0.025) * wD;',
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + wD * 0.15 - wS * 0.15, 0.05, 1.0);');
  };
  base.customProgramCacheKey = () => 'worn-paint';
  return base;
}

/* ---------- материалы «после» и «до» ---------- */
export interface Looks {
  after(): void;
  before(): void;
}

export function buildLooks(model: THREE.Object3D, env: THREE.Texture): Looks {
  const A = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0x0b0d11, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03, envMap: env, envMapIntensity: 1.5 }),
    carbon: new THREE.MeshPhysicalMaterial({ color: 0x070708, metalness: 0.4, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x030405, metalness: 0.2, roughness: 0.03, transparent: true, opacity: 0.88, envMap: env, envMapIntensity: 2, clearcoat: 1 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd8dce2, metalness: 1, roughness: 0.16, envMap: env }),
    caliper: new THREE.MeshPhysicalMaterial({ color: 0xa3121a, roughness: 0.32, metalness: 0.1, clearcoat: 1, envMap: env }), // родные красные суппорты M5 CS
    headlight: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf6ff, emissiveIntensity: 2.4 }),
  };
  const B = {
    // уставший лак: чуть светлее и мутнее, отражения размыты, лёгкая паутинка и пыль
    paint: wornPaint(new THREE.MeshPhysicalMaterial({ color: 0x15171a, metalness: 0.45, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.38, envMap: env, envMapIntensity: 1.1 })),
    carbon: wornPaint(new THREE.MeshPhysicalMaterial({ color: 0x111214, metalness: 0.3, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, envMap: env, envMapIntensity: 0.9 })),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0b0c0e, metalness: 0.15, roughness: 0.18, transparent: true, opacity: 0.9, envMap: env, envMapIntensity: 1.3 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xaeb2b8, metalness: 0.95, roughness: 0.34, envMap: env }),
    caliper: new THREE.MeshStandardMaterial({ color: 0x6e1f22, roughness: 0.75, metalness: 0, envMap: env }), // в тормозной пыли
    headlight: new THREE.MeshStandardMaterial({ color: 0xe6dfcc, emissive: 0xb8b09a, emissiveIntensity: 1.2, roughness: 0.5 }),
  };

  const pairs: { mesh: THREE.Mesh; a: THREE.Material; b: THREE.Material }[] = [];
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const src = mesh.material as THREE.MeshStandardMaterial;
    const n = src.name;
    let key: keyof typeof A | null = null;
    if (n.startsWith('DoorColor')) key = 'paint';
    else if (n.startsWith('Bodyshell')) key = 'carbon';
    else if (n.startsWith('Hubrf0021')) key = 'caliper';
    else if (n.startsWith('Misca0021')) key = 'headlight';
    else if (n.startsWith('Mesheschrome')) key = 'chrome';
    else if (n.startsWith('LicensePlate')) {
      mesh.visible = false;
      return;
    } else if (src.transparent) key = 'glass';
    if (key) {
      pairs.push({ mesh, a: A[key], b: B[key] });
      return;
    }
    // прочее (резина, пластик, салон): «после» — живой материал, «до» — запылённый и матовый
    const dark = src.color.r + src.color.g + src.color.b < 0.1;
    const a = src.clone();
    a.envMap = env;
    a.roughness = dark ? 0.6 : 0.45;
    a.metalness = dark ? 0.1 : 0.3;
    const b = src.clone();
    b.envMap = env;
    b.envMapIntensity = 0.8;
    b.roughness = dark ? 0.8 : 0.6;
    b.metalness = dark ? 0.05 : 0.2;
    b.color.lerp(new THREE.Color(0x3a3b3d), dark ? 0.15 : 0.08); // лёгкая пыль и выгоревший пластик
    pairs.push({ mesh, a, b });
  });

  return {
    after: () => pairs.forEach((p) => (p.mesh.material = p.a)),
    before: () => pairs.forEach((p) => (p.mesh.material = p.b)),
  };
}
