import * as T from "three";
import { ball, box, paint, pick, pipe, shadow, solid, vec, type Point, type Visual, type View } from "./kit";

/** The three stages of a clot, always in this order. */
const stages = [
  { label: "Dinding pembuluh", detail: "Saat dinding pembuluh terluka, bagian yang rusak menjadi tempat trombosit menempel.", at: [0.76, -0.66, 0.48], side: "right", lift: 30 },
  { label: "Trombosit", detail: "Trombosit menempel dan berkumpul untuk membentuk sumbat sementara.", at: [-0.26, -0.34, 0.32], side: "left", lift: -25 },
  { label: "Jaring fibrin", detail: "Trombin mengubah fibrinogen menjadi fibrin. Serat fibrin menguatkan sumbat trombosit.", at: [0.46, -0.28, 0.48], side: "right", lift: -54 },
] satisfies { label: string; detail: string; at: Point; side: "left" | "right"; lift: number }[];

export const clot = (): View[] =>
  stages.map((stage, index) => {
    const group = new T.Group();
    const vessel = pick(solid(group, new T.CylinderGeometry(0.98, 0.98, 5.1, 64, 1, true, Math.PI * 0.5, Math.PI * 1.43), paint(0xbb6865, { side: T.DoubleSide })), 0);
    vessel.rotation.set(0, 0.4, Math.PI / 2);
    pick(ball(group, 0x743d46, [0, -0.78, 0.2], [0.94, 0.16, 0.45]), 0);
    const platelets = paint(0xe9b65a);
    for (let i = 0; i < (index === 0 ? 7 : 18); i++) {
      const angle = i * 2.4;
      const reach = 0.1 + Math.sqrt(i) * 0.21;
      // At first they still float by, then they pile up on the wound.
      const [x, y, z] =
        index === 0 ? [-2.1 + i * 0.62, 0.24 + (i % 3) * 0.12, Math.sin(angle) * 0.55] : [Math.cos(angle) * reach, 0.13 + (i % 4) * 0.09, Math.sin(angle) * reach * 0.61];
      pick(ball(group, platelets, [x!, y! - 0.69, z! + 0.18], [0.14, 0.058, 0.11]), 1).rotation.set(i * 0.43, i * 0.73, i * 0.62);
    }
    for (let i = 0; index === 2 && i < 12; i++) {
      const [x, z] = [Math.cos((i * Math.PI) / 6) * 0.92, Math.sin((i * Math.PI) / 6) * 0.57];
      const fiber: Point[] = [
        [x, -0.59, 0.18 + z],
        [-z * 0.6, -0.24, 0.18 + x * 0.3],
        [-x * 0.72, -0.57, 0.18 - z * 0.8],
      ];
      pick(pipe(group, fiber, 0.021, 0xffdfb7), 2);
    }
    return {
      name: stage.label,
      ...(index > 0 && { parent: index - 1 }),
      group,
      target: [0, -0.18, 0],
      distance: 7.6,
      angle: 0.26,
      pitch: 0.73,
      detail: stage.detail,
      pins: stages.slice(0, index + 2).map(({ label, detail, at, side, lift }, part) => ({
        label,
        at: () => vec(...(at as Point)),
        side,
        lift,
        ...(part === index + 1 ? { go: part } : { info: detail }),
      })),
    };
  });

function lung(parent: T.Object3D, side: 1 | -1) {
  const group = new T.Group();
  parent.add(group);
  const outline = new T.Shape();
  outline.moveTo(0.2, 0.15);
  outline.bezierCurveTo(1.12, -0.08, 1.53, 0.13, 1.47, 0.66);
  outline.bezierCurveTo(1.42, 1.59, 0.93, 2.49, 0.58, 2.58);
  outline.bezierCurveTo(0.21, 2.65, 0.18, 1.83, 0.12, 1.27);
  outline.bezierCurveTo(0.05, 0.65, 0.12, 0.33, 0.2, 0.15);
  const shape = new T.ExtrudeGeometry(outline, { depth: 0.48, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.15, bevelSegments: 5, steps: 1, curveSegments: 24 });
  solid(group, shape, 0xd88c86, [0, 0.38, -0.24]).scale.x = side;
  const fissure = (points: Point[], width: number) =>
    pipe(
      group,
      points.map(([x, y, z]) => [side * x, y, z]),
      width,
      0x985f60,
    );
  fissure(
    [
      [0.28, 2.25, 0.39],
      [0.8, 1.52, 0.4],
      [1.36, 0.99, 0.39],
    ],
    0.022,
  );
  // The right lung has three lobes, the left one two.
  if (side < 0) {
    fissure(
      [
        [0.28, 1.66, 0.4],
        [0.8, 1.62, 0.41],
        [1.25, 1.49, 0.4],
      ],
      0.018,
    );
  }
  return group;
}

export function respiratory({ parts }: Visual): View[] {
  const group = new T.Group();
  const airway = new T.Group();
  group.add(airway);
  const [right, left] = [lung(group, -1), lung(group, 1)];
  const number = (id: string) => parts.findIndex((part) => part.id === id);
  const trachea = [
    pipe(
      airway,
      [
        [0, 4.1, 0],
        [0, 3.3, 0],
        [0, 2.48, 0.02],
      ],
      0.16,
      0xd6b9a3,
    ),
  ];
  for (let i = 0; i < 12; i++) {
    const ring = solid(airway, new T.TorusGeometry(0.166, 0.035, 8, 28, Math.PI * 1.65), 0xf0d7bd, [0, 2.66 + i * 0.115, 0]);
    ring.rotation.set(Math.PI / 2, 0, -0.32);
    trachea.push(ring as (typeof trachea)[number]);
  }
  const bronchi = [-1, 1].flatMap((side) => {
    const main: Point[] = [
      [0, 2.55, 0.16],
      [side * 0.35, 2.31, 0.53],
      [side * 0.78, 1.95, 0.55],
    ];
    const branches = [0, 1, 2, 3].map((i): Point[] => [
      [side * 0.51, 2.16, 0.55],
      [side * (0.77 + i * 0.1), 2.3 - i * 0.4, 0.55],
      [side * (1 + i * 0.08), 2.51 - i * 0.51, 0.55],
    ]);
    return [pipe(airway, main, 0.105, 0xe4c0a0), ...branches.map((branch) => pipe(airway, branch, 0.038, 0xe7c5ac))];
  });
  const diaphragm = ball(group, 0xb96567, [0, 0.32, 0], [1.66, 0.28, 0.74]);
  shadow(group, 1.95, 0.9);

  trachea.forEach((mesh) => pick(mesh, number("trachea")));
  bronchi.forEach((mesh) => pick(mesh, number("bronchi")));
  [right, left].forEach((half) => pick(half, number("lungs")));
  pick(diaphragm, number("diaphragm"));

  const alveoli = parts.find((part) => part.id === "alveoli");
  const places: Record<string, { label: string; from: T.Object3D; at: Point; side: "left" | "right"; go?: number }> = {
    trachea: { label: "Trakea", from: airway, at: [0, 3.55, 0.19], side: "left" },
    bronchi: { label: "Bronkus", from: airway, at: [-0.48, 2.26, 0.55], side: "left" },
    lungs: { label: "Paru-paru", from: left, at: [1.1, 1.5, 0.5], side: "right" },
    alveoli: { label: "Alveolus", from: right, at: [-1.13, 1.1, 0.5], side: "left", go: 1 },
    diaphragm: { label: "Diafragma", from: group, at: [0.8, 0, 0.35], side: "right" },
  };
  const views: View[] = [
    {
      name: "Sistem pernapasan",
      group,
      target: [0, 2, 0],
      distance: 8.7,
      angle: 0.2,
      pitch: 0.15,
      phone: 1.2,
      detail: parts[0]!.detail,
      slider: {
        label: "Pisahkan organ",
        move: (amount) => {
          right.position.x = -amount * 0.65;
          left.position.x = amount * 0.65;
          airway.position.y = amount * 0.6;
          diaphragm.position.y = 0.32 - amount * 0.35;
        },
      },
      pins: parts.map((part) => {
        const { label, from, at, side, go } = places[part.id]!;
        return {
          label,
          at: () => (part.id === "diaphragm" ? vec(at[0], diaphragm.position.y, at[2]) : from.localToWorld(vec(...at))),
          side,
          ...(go === undefined ? { info: part.detail } : { go }),
        };
      }),
    },
  ];
  return alveoli ? [...views, alveolus(alveoli.detail)] : views;
}

function alveolus(detail: string): View {
  const group = new T.Group();
  const airway: Point[] = [
    [0, 3.7, 0],
    [0, 2.9, 0],
    [0, 2.4, 0],
  ];
  pick(pipe(group, airway, 0.16, 0xe2bea3), 0);
  for (let branch = 0; branch < 3; branch++) {
    const x = (branch - 1) * 0.75;
    const y = 1.8 + (branch % 2) * 0.4;
    const twig: Point[] = [
      [0, 2.8, 0],
      [x * 0.6, 2.3, 0],
      [x, y, 0],
    ];
    pick(pipe(group, twig, 0.095, 0xe2bea3), 0);
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.399;
      pick(ball(group, 0xe7a6a0, [x + Math.cos(angle) * 0.36, y + Math.sin(angle) * 0.35, Math.sin(i * 1.7) * 0.3], [0.3, 0.29, 0.3]), 0);
    }
    const artery: Point[] = [
      [x - 0.52, y - 0.4, 0.12],
      [x - 0.46, y + 0.4, 0.34],
      [x + 0.37, y + 0.48, 0.3],
      [x + 0.5, y - 0.2, 0.18],
    ];
    const venule: Point[] = [
      [x - 0.46, y - 0.42, 0.16],
      [x + 0.3, y - 0.48, 0.32],
      [x + 0.51, y + 0.2, 0.3],
    ];
    pipe(group, artery, 0.033, 0xb45253);
    pipe(group, venule, 0.03, 0x668aab);
  }
  return {
    name: "Alveolus",
    parent: 0,
    group,
    target: [0, 2.35, 0],
    distance: 7.1,
    angle: 0.2,
    pitch: 0.15,
    phone: 1.2,
    detail,
    pins: [{ label: "Alveolus", at: () => vec(0.75, 2, 0.55), info: detail, side: "right" }],
  };
}

const chairs = [
  { id: "opinion", label: "Pendapat", color: 0xb66d55 },
  { id: "listen", label: "Mendengarkan", color: 0x628797 },
  { id: "agreement", label: "Kesepakatan", color: 0x72966c },
  { id: "responsibility", label: "Tanggung jawab", color: 0xb99651 },
];

/** Four pupils around a table with one shared sheet. */
export function deliberation({ parts }: Visual): View[] {
  const group = new T.Group();
  const number = (id: string) => parts.findIndex((part) => part.id === id);
  pick(solid(group, new T.CylinderGeometry(1.15, 1.15, 0.12, 64), 0xbb986b, [0, 1.1, 0]), number("agreement"));
  for (const x of [-0.68, 0.68]) for (const z of [-0.55, 0.55]) box(group, 0x81684b, [0.09, 1, 0.09], [x, 0.55, z]);
  box(group, 0xfff4d6, [0.48, 0.015, 0.64], [0, 1.18, 0]);
  for (let i = 0; i < 4; i++) box(group, 0x839081, [0.32, 0.008, 0.012], [0, 1.19, -0.2 + i * 0.1]);
  shadow(group, 2.35, 2.35);
  const seats = chairs.map(({ id, color }, index) => {
    const angle = (index * Math.PI) / 2 + Math.PI / 4;
    const [x, z] = [Math.cos(angle) * 1.65, Math.sin(angle) * 1.65];
    const person = pick(new T.Group(), number(id));
    person.position.set(x, 0, z);
    person.rotation.y = -angle + Math.PI / 2;
    group.add(person);
    box(person, 0x987a56, [0.56, 0.08, 0.56], [0, 0.6, 0]);
    box(person, 0x987a56, [0.56, 0.65, 0.08], [0, 0.9, -0.3]);
    ball(person, 0xd8ae86, [0, 1.68, 0], [0.2, 0.24, 0.2]);
    ball(person, 0x4b3c31, [0, 1.84, -0.025], [0.205, 0.1, 0.19]);
    box(person, color, [0.4, 0.55, 0.28], [0, 1.16, 0]);
    for (const side of [-1, 1]) {
      const arm: Point[] = [
        [side * 0.22, 1.35, 0],
        [side * 0.32, 1.07, 0.14],
        [side * 0.2, 1.17, 0.45],
      ];
      pipe(person, arm, 0.065, color);
      box(person, 0x3e5961, [0.13, 0.55, 0.14], [side * 0.13, 0.36, 0.1]);
    }
    return { x, z, lift: index % 2 ? 22 : -22 };
  });
  return [
    {
      name: "Musyawarah kelas",
      group,
      target: [0, 0.85, 0],
      distance: 9,
      angle: 0.3,
      pitch: 0.5,
      phone: 1.2,
      detail: parts[0]!.detail,
      pins: parts.map((part) => {
        const index = chairs.findIndex(({ id }) => id === part.id);
        const { x, z, lift } = seats[index]!;
        return { label: chairs[index]!.label, at: () => vec(x, 1.8, z), info: part.detail, side: x < 0 ? "left" : "right", lift };
      }),
    },
  ];
}
