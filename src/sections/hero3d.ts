/**
 * 3D-машина в герое (three.js). Грузится лениво после первой отрисовки.
 * Общие части (модель, окружение, материалы) — в src/three/car.ts.
 * Рендер только по требованию: кадр рисуется, когда что-то в сцене изменилось.
 */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { finePointer } from '../fx/motion';
import { CAR_LENGTH, loadCarGLTF, prepareModel, studioEnvironment, buildLooks, floorFX, studioLights, adaptiveQuality } from '../three/car';

export interface Car3D {
  /** Добавляет въезд машины в таймлайн интро. */
  intro(tl: gsap.core.Timeline, at: number): void;
  startLoops(): void;
}

/** Создаёт сцену и грузит модель. Резолвится, когда всё готово к первому кадру. */
export async function createCar3D(host: HTMLElement, onProgress: (p: number) => void): Promise<Car3D> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  const quality = adaptiveQuality(renderer, 1.25);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const env = studioEnvironment(renderer);
  scene.environment = env;
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);

  /* ---------- модель ---------- */
  const gltf = await loadCarGLTF(onProgress);
  const { model, size, wheels } = prepareModel(gltf);
  buildLooks(model, env).after();

  const car = new THREE.Group(); // двигаем при въезде
  const pivot = new THREE.Group(); // крутим скроллом
  car.add(model, floorFX(size));
  pivot.add(car);
  scene.add(pivot);
  studioLights(car, scene);

  // колёса: вращаем вокруг локальной оси Y (ось ступицы в пространстве модели)
  const wheelBase = wheels.map((w) => w.quaternion.clone());
  const wheelR = wheels[0] ? new THREE.Box3().setFromObject(wheels[0]).getSize(new THREE.Vector3()).y / 2 : 0.34;
  const axisY = new THREE.Vector3(0, 1, 0);
  const tmpQ = new THREE.Quaternion();
  const setWheelAngle = (a: number) => wheels.forEach((w, i) => w.quaternion.copy(wheelBase[i]).multiply(tmpQ.setFromAxisAngle(axisY, a)));

  // бегущий блик: точечный свет проезжает над кузовом
  const sweep = new THREE.PointLight(0xffffff, 0, 5, 1.2);
  sweep.position.set(-4, 2.4, 2.2);
  scene.add(sweep);

  /* ---------- камера и кадр ---------- */
  const view = { az: 38, el: 9, dist: 1 }; // азимут/наклон камеры в градусах
  const mouse = { x: 0, y: 0 };
  const target = new THREE.Vector3(0, size.y * 0.42, 0);
  const visual = host.parentElement as HTMLElement; // .hero__visual
  let dirty = true;

  const resize = () => {
    const W = host.clientWidth;
    const H = host.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // машина вписывается в рамку .hero__visual, центр рамки — точка проекции
    const vw = visual.offsetWidth;
    const vh = visual.offsetHeight;
    const cx = -host.offsetLeft + vw * 0.5;
    const cy = -host.offsetTop + vh * 0.5;
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    const ppu = (vw * 0.84) / CAR_LENGTH; // пикселей на метр
    view.dist = H / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * ppu);
    camera.updateProjectionMatrix();
    dirty = true;
  };
  host.append(renderer.domElement);
  resize();
  new ResizeObserver(resize).observe(host);

  const placeCamera = () => {
    const az = THREE.MathUtils.degToRad(view.az + mouse.x * 10);
    const el = THREE.MathUtils.degToRad(view.el + mouse.y * 3);
    camera.position.set(Math.sin(az) * Math.cos(el) * view.dist, target.y + Math.sin(el) * view.dist, Math.cos(az) * Math.cos(el) * view.dist);
    camera.lookAt(target);
  };

  /* ---------- мышь ---------- */
  if (finePointer) {
    const mx = gsap.quickTo(mouse, 'x', { duration: 1.2, ease: 'power3' });
    const my = gsap.quickTo(mouse, 'y', { duration: 1.2, ease: 'power3' });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mx((e.clientX / window.innerWidth - 0.5) * 2);
      my((e.clientY / window.innerHeight - 0.5) * 2);
    });
  }

  /* ---------- скролл: машина разворачивается ---------- */
  gsap.to(pivot.rotation, {
    y: -0.9,
    ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.8 },
  });

  /* ---------- рендер: только когда герой виден и что-то сдвинулось ---------- */
  let visible = true;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    dirty = true;
  }).observe(host);
  let lastSig = '';
  const signature = () =>
    [mouse.x, mouse.y, view.az, view.el, pivot.rotation.y, car.position.x, sweep.intensity, sweep.position.x].map((v) => v.toFixed(4)).join('|');
  gsap.ticker.add(() => {
    if (!visible) return;
    const sig = signature();
    if (!dirty && sig === lastSig) return; // сцена не изменилась — GPU отдыхает
    lastSig = sig;
    dirty = false;
    placeCamera();
    renderer.render(scene, camera);
    quality();
  });

  // прогреваем шейдеры, чтобы первый кадр интро не дёрнулся
  placeCamera();
  renderer.compile(scene, camera);
  renderer.render(scene, camera);

  const drive = { x: 0 };
  return {
    intro(tl, at) {
      const startX = -CAR_LENGTH * 3.2;
      car.position.x = startX;
      drive.x = startX;
      view.az = 8;
      view.el = 4;
      setWheelAngle(0);
      tl.to(
        drive,
        {
          x: 0,
          duration: 2.1,
          ease: 'power3.out',
          onUpdate: () => {
            car.position.x = drive.x;
            setWheelAngle((drive.x - startX) / wheelR);
          },
        },
        at,
      ).to(view, { az: 38, el: 9, duration: 2.4, ease: 'power2.inOut' }, at + 1.1);
    },
    startLoops() {
      // блик раз в 3.5 с
      gsap.fromTo(sweep.position, { x: -4 }, { x: 4, duration: 1.4, ease: 'power2.inOut', repeat: -1, repeatDelay: 2.1 });
      gsap.fromTo(sweep, { intensity: 0 }, { intensity: 40, duration: 0.7, ease: 'sine.inOut', yoyo: true, repeat: -1, repeatDelay: 2.1 });
    },
  };
}
