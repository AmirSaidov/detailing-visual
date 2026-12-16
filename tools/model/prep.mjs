// Подготовка модели BMW M5 CS для сайта: чистка, отделение колёс, упрощение, сжатие.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, prune, simplify, quantize, meshopt, join, flatten } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';

const [, , SRC, DST, RATIO = '0.5', ERROR = '0.0008'] = process.argv;
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptEncoder });
const doc = await io.read(SRC);
const root = doc.getRoot();

// 1) мусор из салона
const JUNK = /Minion|VehicleMobilePhoneHolder|Meshpart|^Part1Mtl|^Part5Mtl|Needle|60galFuelTank/;
for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const name = prim.getMaterial()?.getName() ?? '';
    if (JUNK.test(name)) { mesh.removePrimitive(prim); prim.dispose(); }
  }
}

// 2) колёса: треугольники, все вершины которых внутри цилиндра колеса (в пространстве модели: x — длина, y — ширина, z — высота)
const WHEELS = [
  { name: 'wheel_RL', cx: 0.5, cz: 1.415, r: 1.37, y0: 45.3, y1: 47.6 },
  { name: 'wheel_RR', cx: 0.5, cz: 1.415, r: 1.37, y0: 51.9, y1: 54.0 },
  { name: 'wheel_FL', cx: 11.99, cz: 1.355, r: 1.37, y0: 45.3, y1: 47.6 },
  { name: 'wheel_FR', cx: 11.99, cz: 1.355, r: 1.37, y0: 51.9, y1: 54.0 },
];
const parent = root.listNodes().find((n) => n.listChildren().length > 50);
const wheelNodes = WHEELS.map((w) => {
  const node = doc.createNode(w.name).setTranslation([w.cx, (w.y0 + w.y1) / 2, w.cz]);
  parent.addChild(node);
  return node;
});
const wheelMeshes = WHEELS.map((w) => doc.createMesh(w.name));
wheelNodes.forEach((n, i) => n.setMesh(wheelMeshes[i]));

const inWheel = (w, x, y, z) => y >= w.y0 && y <= w.y1 && (x - w.cx) ** 2 + (z - w.cz) ** 2 < w.r * w.r;
let moved = 0;
for (const mesh of root.listMeshes()) {
  if (wheelMeshes.includes(mesh)) continue;
  for (const prim of mesh.listPrimitives()) {
    if (/Hubrf0021/.test(prim.getMaterial()?.getName() ?? '')) continue; // суппорты не крутятся
    const pos = prim.getAttribute('POSITION');
    let idx = prim.getIndices();
    const count = idx ? idx.getCount() : pos.getCount();
    const getI = (k) => (idx ? idx.getScalar(k) : k);
    const p = [0, 0, 0], q = [0, 0, 0], s = [0, 0, 0];
    const keep = [];
    const toWheel = WHEELS.map(() => []);
    for (let t = 0; t < count; t += 3) {
      const a = getI(t), b = getI(t + 1), c = getI(t + 2);
      pos.getElement(a, p); pos.getElement(b, q); pos.getElement(c, s);
      let hit = -1;
      for (let wi = 0; wi < WHEELS.length; wi++) {
        const w = WHEELS[wi];
        if (inWheel(w, ...p) && inWheel(w, ...q) && inWheel(w, ...s)) { hit = wi; break; }
      }
      if (hit < 0) keep.push(a, b, c); else toWheel[hit].push(a, b, c);
    }
    if (toWheel.every((t) => !t.length)) continue;
    // новые примитивы колёс: копируем атрибуты по списку вершин, сдвигаем к центру колеса
    toWheel.forEach((tris, wi) => {
      if (!tris.length) return;
      const w = WHEELS[wi];
      const center = [w.cx, (w.y0 + w.y1) / 2, w.cz];
      const map = new Map();
      const order = [];
      const newIdx = tris.map((v) => { if (!map.has(v)) { map.set(v, order.length); order.push(v); } return map.get(v); });
      const np = doc.createPrimitive().setMaterial(prim.getMaterial()).setMode(prim.getMode());
      for (const sem of prim.listSemantics()) {
        const src = prim.getAttribute(sem);
        const size = src.getElementSize();
        const arr = new Float32Array(order.length * size);
        const el = [];
        order.forEach((v, k) => {
          src.getElement(v, el);
          for (let d = 0; d < size; d++) arr[k * size + d] = sem === 'POSITION' ? el[d] - center[d] : el[d];
        });
        np.setAttribute(sem, doc.createAccessor().setType(src.getType()).setArray(arr).setBuffer(src.getBuffer()));
      }
      np.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(newIdx)).setBuffer(pos.getBuffer()));
      wheelMeshes[wi].addPrimitive(np);
      moved += tris.length / 3;
    });
    if (keep.length) prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(keep)).setBuffer(pos.getBuffer()));
    else { mesh.removePrimitive(prim); prim.dispose(); }
  }
}
console.log('triangles moved to wheels:', moved);

// безымянные узлы можно сливать, колёса держим по имени
for (const n of root.listNodes()) if (!n.getName().startsWith('wheel_')) n.setName('');
for (const m of root.listMeshes()) if (!m.getName().startsWith('wheel_')) m.setName('');

// 3) объединяем детали с одинаковым материалом (колёса остаются отдельными узлами), упрощаем, сжимаем
await doc.transform(
  prune(),
  dedup(),
  flatten(),
  join({ keepNamed: true }),
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: Number(RATIO), error: Number(ERROR), lockBorder: true }),
  prune(),
  quantize(),
  meshopt({ encoder: MeshoptEncoder, level: 'high' }),
);

let tris = 0;
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
console.log('meshes', root.listMeshes().length, 'materials', root.listMaterials().length, 'triangles', Math.round(tris));
console.log('wheel nodes', root.listNodes().filter((n) => n.getName().startsWith('wheel_')).map((n) => n.getName() + ':' + n.getMesh()?.listPrimitives().length));
await io.write(DST, doc);
