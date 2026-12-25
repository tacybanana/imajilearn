import * as T from "three";
import { ball, box, paint, pick, pipe, shadow, solid, vec, type Point, type Step, type View } from "./kit";

const vein = 0xb7c984;

/** A curved leaf blade with veins. */
function leaf(parent: T.Object3D, [x, y, z]: Point, heading: number, rise: number, size: number, color: number) {
  const group = new T.Group();
  group.position.set(x, y, z);
  group.rotation.set(0, heading, rise);
  group.scale.setScalar(size);
  parent.add(group);
  const point = (t: number, side: number, lift = 0): Point => [
    t * 1.2,
    0.13 * Math.sin(Math.PI * t) * (1 - side * side) - 0.045 * side * side + lift,
    Math.sin(Math.PI * t) ** 0.82 * 0.35 * side,
  ];
  const positions: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= 16; i++) {
    for (let j = 0; j <= 6; j++) {
      positions.push(...point(i / 16, j / 3 - 1));
      const k = i * 7 + j;
      if (i < 16 && j < 6) faces.push(k, k + 7, k + 1, k + 1, k + 7, k + 8);
    }
  }
  const blade = new T.BufferGeometry();
  blade.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  blade.setIndex(faces);
  blade.computeVertexNormals();
  solid(group, blade, paint(color, { side: T.DoubleSide }));
  const line = paint(vein);
  pipe(
    group,
    [0, 0.2, 0.45, 0.7, 0.96].map((t) => point(t, 0, 0.008)),
    0.009,
    line,
  );
  for (const t of [0.2, 0.36, 0.52, 0.67]) {
    for (const side of [-1, 1]) pipe(group, [point(t, 0, 0.01), point(t + 0.08, side * 0.42, 0.01), point(t + 0.18, side * 0.85, 0.01)], 0.005, line);
  }
  return group;
}

const leaves = [
  { y: 0.97, angle: 1.6, rise: 0.2, size: 0.86, color: 0x65904f },
  { y: 1.26, angle: -2.72, rise: 0.42, size: 1.02, color: 0x5d8b4e },
  { y: 1.58, angle: -0.16, rise: 0.36, size: 1.15, color: 0x749f55 },
  { y: 1.98, angle: 2.56, rise: 0.28, size: 1.05, color: 0x4f8147 },
  { y: 2.31, angle: -1.27, rise: 0.38, size: 0.92, color: 0x638f48 },
  { y: 2.67, angle: 1.1, rise: 0.43, size: 0.82, color: 0x82a85a },
  { y: 2.89, angle: -0.85, rise: 0.72, size: 0.64, color: 0x769e4f },
];

function plantView(step: Step): View {
  const group = new T.Group();
  shadow(group, 2.1, 1.28, -0.47);
  box(group, 0x80684b, [3.6, 0.29, 2.25], [0, -0.25, 0]);
  box(group, 0x98774e, [3.64, 0.06, 2.28], [0, -0.079, 0]);
  pick(
    pipe(
      group,
      [
        [0, 0, 0],
        [0.08, 0.74, 0],
        [-0.03, 1.6, 0.03],
        [0.08, 2.38, -0.02],
        [0.03, 3.03, 0],
      ],
      0.067,
      0x527544,
    ),
    1,
  );
  for (let i = 0; i < 10; i++) {
    const [x, z] = [Math.cos(i * Math.PI * 0.21), Math.sin(i * Math.PI * 0.21)];
    const root: Point[] = [
      [0, 0.025, 0],
      [x * 0.42, -0.01, z * 0.34],
      [x * (1.07 + (i % 3) * 0.19), -0.04, z * 0.74],
    ];
    pick(pipe(group, root, 0.029 - (i % 3) * 0.005, 0xba9364), 2);
  }
  for (let i = 0; i < 35; i++) {
    ball(group, i % 2 ? 0x977856 : 0xb49a75, [((i * 61) % 347) / 100 - 1.73, -0.047, ((i * 43) % 208) / 100 - 1.04], [0.028, 0.01, 0.025]);
  }
  const blades = leaves.map(({ y, angle, rise, size, color }) => {
    const end: Point = [Math.cos(angle) * 0.34, y + 0.07, -Math.sin(angle) * 0.34];
    pipe(group, [[0.01, y, 0], end], 0.024, 0x809850);
    return pick(leaf(group, end, angle, rise, size, color), 0);
  });
  const tip = () => blades[2]!.localToWorld(vec(0.78, 0.15, 0));
  return {
    name: "Tanaman",
    group,
    target: [0, 1.38, 0],
    distance: 6.4,
    angle: 0.44,
    pitch: 0.19,
    caption: step.label,
    detail: step.detail,
    pins: [
      { label: "Daun", at: tip, go: 1, side: "right", lift: -21 },
      { label: "Batang", at: () => vec(0, 1.16, 0.16), info: "Batang menyalurkan air dari akar menuju daun.", side: "left", lift: -14 },
      { label: "Akar", at: () => vec(-0.58, 0.02, 0.52), info: "Akar menyerap air dari tanah.", side: "left", lift: 18 },
      ...route(group, step, tip()),
    ],
  };
}

const stemTop: Point = [0.02, 1.16, 0.14];

/** Draws the way of light, water, a gas or sugar as a dashed arrow, and returns its label. */
function route(group: T.Group, step: Step, leafTip: T.Vector3): View["pins"] {
  const tip = leafTip.toArray() as Point;
  const routes: Partial<Record<Step["focus"], { path: Point[]; color: number; label: string }>> = {
    light: { path: [[2.15, 2.85, 0.4], tip], color: 0xad6b18, label: "Cahaya" },
    water: { path: [[-0.65, 0.06, 0.52], stemTop, tip], color: 0x176c9a, label: "Air" },
    carbon: { path: [[2.2, 1.7, 0.45], tip], color: 0x5b4f92, label: "CO₂" },
    oxygen: { path: [tip, [2.25, 2.65, 0.5]], color: 0x286782, label: "O₂" },
    sugar: { path: [tip, stemTop, [0.55, 0.06, 0.55]], color: 0x9b522f, label: "Gula" },
  };
  const found = routes[step.focus];
  if (!found) return [];
  const points = found.path.map((point) => vec(...point));
  const end = points.at(-1)!;
  // The arrow stays visible through leaves, because it is the point of the picture.
  const line = new T.Line(new T.BufferGeometry().setFromPoints(points), new T.LineDashedMaterial({ color: found.color, dashSize: 0.08, gapSize: 0.05, depthTest: false }));
  line.computeLineDistances();
  line.renderOrder = 2;
  group.add(line);
  const direction = end.clone().sub(points.at(-2)!).normalize();
  const head = solid(group, new T.ConeGeometry(0.075, 0.16, 16), new T.MeshBasicMaterial({ color: found.color, depthTest: false }));
  head.position.copy(end).addScaledVector(direction, -0.07);
  head.quaternion.setFromUnitVectors(vec(0, 1, 0), direction);
  head.renderOrder = 2;
  const label = step.focus === "oxygen" ? end : points[0]!;
  return [{ label: found.label, at: () => label.clone(), info: step.detail, side: step.focus === "water" ? "left" : "right", lift: -24 }];
}

function leafSection(stoma: boolean): View {
  const group = new T.Group();
  shadow(group, 1.98, 1.21, -0.12);
  const outline = new T.Shape();
  outline.moveTo(-1.4, -0.57);
  outline.lineTo(1.34, -0.57);
  outline.bezierCurveTo(1.6, -0.4, 1.7, 0.25, 1.23, 0.56);
  outline.bezierCurveTo(0.67, 1.02, -0.53, 1.03, -1.2, 0.52);
  outline.bezierCurveTo(-1.6, 0.22, -1.65, -0.31, -1.4, -0.57);
  const slab = new T.ExtrudeGeometry(outline, { depth: 0.11, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 16 });
  slab.rotateX(-Math.PI / 2);
  // From the lower skin to the upper one.
  const layers = [
    { height: 0.07, color: 0x83a876 },
    { height: 0.23, color: 0xb6c983, cell: { color: 0xbacc86, size: 0.105 } },
    { height: 0.53, color: 0x87a65f, cell: { color: 0x7b9d57, size: 0.19 } },
    { height: 0.81, color: 0x618947 },
  ].map(({ height, color, cell }, index) => {
    const layer = pick(new T.Group(), 3 - index);
    layer.position.y = height;
    group.add(layer);
    solid(layer, slab, color);
    for (let n = 0; cell && n < 26; n++) {
      const x = -1.24 + (n % 9) * 0.3;
      const z = 0.49 - Math.floor(n / 9) * 0.37;
      ball(layer, cell.color, [x, 0.17, z], [0.145, cell.size, 0.14]);
      for (let q = 0; index === 2 && q < 3; q++) pick(ball(layer, 0x426e3d, [x - 0.05 + q * 0.046, 0.207 + q * 0.04, z + 0.105], [0.026, 0.038, 0.021]), 4);
    }
    return { layer, height };
  });
  const on = (index: number, x: number, y: number, z: number) => () => vec(x, layers[index]!.layer.position.y + y, z);
  return {
    name: "Penampang daun",
    parent: 0,
    group,
    target: [0, 0.61, 0],
    distance: 5.7,
    angle: 0.48,
    pitch: 0.32,
    detail: "Jaringan daun tersusun berlapis. Buka lapisan untuk melihat sel di bagian dalam.",
    slider: {
      label: "Pisahkan lapisan",
      move: (amount) =>
        layers.forEach(({ layer, height }, index) => {
          layer.position.y = height + (index - 1.5) * amount * 0.32;
        }),
    },
    pins: [
      { label: "Epidermis atas", at: on(3, 0.58, 0.12, 0.44), info: "Lapisan pelindung di permukaan atas daun.", side: "right", lift: -35 },
      { label: "Palisade", at: on(2, -1.1, 0.2, 0.55), info: "Sel rapat yang mengandung banyak kloroplas.", side: "left", lift: -15 },
      { label: "Jaringan spons", at: on(1, 0.86, 0.19, 0.6), info: "Ruang di antara sel membantu pertukaran gas di dalam daun.", side: "right", lift: 18 },
      stoma
        ? { label: "Stomata", at: on(0, -1.04, 0.06, 0.58), go: 3, side: "left", lift: 25 }
        : { label: "Epidermis bawah", at: on(0, -1.04, 0.06, 0.58), info: "Lapisan pelindung di sisi bawah daun, tempat stomata sering ditemukan.", side: "left", lift: 25 },
      { label: "Kloroplas", at: on(2, 0.602, 0.29, 0.595), go: 2, side: "right", lift: -8 },
    ],
  };
}

function chloroplast(): View {
  const group = new T.Group();
  shadow(group, 1.97, 1.27, -0.28);
  pick(solid(group, new T.CylinderGeometry(1.37, 1.28, 0.24, 64), 0x628753), 2).scale.z = 0.72;
  pick(solid(group, new T.CylinderGeometry(1.29, 1.29, 0.025, 64), 0xd4de9a, [0, 0.127, 0]), 1).scale.z = 0.67;
  const rim = pick(solid(group, new T.TorusGeometry(1.32, 0.035, 9, 70), 0x93ad61, [0, 0.147, 0]), 2);
  rim.rotation.x = -Math.PI / 2;
  rim.scale.y = 0.69;
  const stacks: Point[] = [
    [-0.88, 0.12, 4],
    [-0.54, -0.38, 5],
    [-0.36, 0.49, 4],
    [0.05, -0.06, 6],
    [0.48, -0.37, 4],
    [0.49, 0.43, 4],
    [0.89, 0.07, 5],
  ];
  for (const [x, z, count] of stacks) {
    for (let i = 0; i < count; i++) pick(solid(group, new T.CylinderGeometry(0.145, 0.145, 0.041, 28), i === count - 1 ? 0x8eb475 : 0x56854c, [x, 0.157 + i * 0.055, z]), 0);
  }
  for (const chain of [
    [0, 1, 3, 4, 6],
    [2, 5, 6],
  ]) {
    pipe(
      group,
      chain.map((index) => [stacks[index]![0], 0.158, stacks[index]![1]]),
      0.035,
      0x90ae60,
    );
  }
  return {
    name: "Kloroplas",
    parent: 1,
    group,
    target: [0, 0.08, 0],
    distance: 4.6,
    angle: 0.45,
    pitch: 0.51,
    detail: "Di dalam kloroplas, tilakoid menangkap cahaya dan stroma menjadi tempat pembentukan bahan penyusun gula.",
    pins: [
      {
        label: "Tilakoid",
        at: () => vec(0.05, 0.46, -0.06),
        info: "Cakram kecil yang tersusun seperti tumpukan. Reaksi terang terjadi di membran tilakoid.",
        side: "right",
        lift: -48,
      },
      { label: "Stroma", at: () => vec(-0.66, 0.14, 0.39), info: "Cairan di sekitar tumpukan tilakoid. Siklus Calvin berlangsung di sini.", side: "left", lift: 30 },
      { label: "Membran", at: () => vec(0.94, 0.13, 0.61), info: "Selubung yang membungkus kloroplas.", side: "right", lift: 30 },
    ],
  };
}

function stomaView(step: Step): View {
  const group = new T.Group();
  shadow(group, 1.65, 1.06, -0.27);
  ball(group, 0xaac47c, [0, -0.05, 0], [1.42, 0.16, 1.02]);
  pick(ball(group, 0x2b583b, [0, 0.11, 0], [0.24, 0.05, 0.6]), 0);
  for (const side of [-1, 1]) {
    const cell: Point[] = [
      [0, 0.17, -0.62],
      [side * 0.26, 0.23, -0.37],
      [side * 0.34, 0.24, 0],
      [side * 0.26, 0.23, 0.37],
      [0, 0.17, 0.62],
    ];
    pick(pipe(group, cell, 0.14, 0x739c58), 1);
  }
  return {
    name: "Stomata",
    parent: 1,
    group,
    target: [0, 0.04, 0],
    distance: 4.4,
    angle: 0.42,
    pitch: 0.85,
    caption: step.label,
    detail: step.detail,
    pins: [
      { label: "Pori stomata", at: () => vec(0, 0.17, 0), info: "Bukaan pada permukaan daun yang dilalui gas.", side: "left", lift: -22 },
      { label: "Sel penjaga", at: () => vec(0.34, 0.36, 0), info: "Sel di kedua sisi pori mengatur bukaan stomata.", side: "right", lift: 26 },
    ],
  };
}

/** One step of photosynthesis: the plant, and closer looks at a leaf. */
export const plant = (step: Step): View[] => [plantView(step), leafSection(Boolean(step.stoma)), chloroplast(), ...(step.stoma ? [stomaView(step)] : [])];
