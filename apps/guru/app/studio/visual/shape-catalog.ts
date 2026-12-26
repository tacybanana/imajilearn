export type Corner = [x: number, y: number, z: number];

type Shape = { label: string; corners?: Corner[]; faces?: number[][]; solid?: boolean };

const flat = (...corners: [number, number][]) => corners.map(([x, y]): Corner => [x, y, 0]);
const block = (x: number, y: number, z: number): Corner[] => [
  [-x, -y, -z],
  [x, -y, -z],
  [x, y, -z],
  [-x, y, -z],
  [-x, -y, z],
  [x, -y, z],
  [x, y, z],
  [-x, y, z],
];
const blockFaces = [
  [0, 3, 2, 1],
  [4, 5, 6, 7],
  [0, 1, 5, 4],
  [3, 7, 6, 2],
  [0, 4, 7, 3],
  [1, 2, 6, 5],
];

/** Shapes without corners are round and get drawn by their id. */
export const shapes: Record<string, Shape> = {
  square: { label: "Persegi", corners: flat([-1, -1], [1, -1], [1, 1], [-1, 1]) },
  rectangle: { label: "Persegi panjang", corners: flat([-1.4, -0.85], [1.4, -0.85], [1.4, 0.85], [-1.4, 0.85]) },
  triangle: { label: "Segitiga", corners: flat([0, 1.2], [-1.0392, -0.6], [1.0392, -0.6]) },
  circle: { label: "Lingkaran" },
  parallelogram: { label: "Jajar genjang", corners: flat([-1.4, -0.8], [0.7, -0.8], [1.4, 0.8], [-0.7, 0.8]) },
  trapezoid: { label: "Trapesium", corners: flat([-1.4, -0.8], [1.4, -0.8], [0.8, 0.8], [-0.8, 0.8]) },
  rhombus: { label: "Belah ketupat", corners: flat([0, 1.3], [0.85, 0], [0, -1.3], [-0.85, 0]) },
  kite: { label: "Layang-layang", corners: flat([0, 1.2], [0.8, 0.35], [0, -1.3], [-0.8, 0.35]) },
  cube: { label: "Kubus", solid: true, corners: block(1, 1, 1), faces: blockFaces },
  cuboid: { label: "Balok", solid: true, corners: block(1.4, 0.8, 0.7), faces: blockFaces },
  triangular_prism: {
    label: "Prisma segitiga",
    solid: true,
    corners: [
      [-1, -0.8, -0.8],
      [1, -0.8, -0.8],
      [0, 1, -0.8],
      [-1, -0.8, 0.8],
      [1, -0.8, 0.8],
      [0, 1, 0.8],
    ],
    faces: [
      [0, 2, 1],
      [3, 4, 5],
      [0, 1, 4, 3],
      [1, 2, 5, 4],
      [2, 0, 3, 5],
    ],
  },
  square_pyramid: {
    label: "Limas segiempat",
    solid: true,
    corners: [
      [-1, -0.8, -1],
      [1, -0.8, -1],
      [1, -0.8, 1],
      [-1, -0.8, 1],
      [0, 1.2, 0],
    ],
    faces: [
      [0, 1, 2, 3],
      [0, 4, 1],
      [1, 4, 2],
      [2, 4, 3],
      [3, 4, 0],
    ],
  },
  cylinder: { label: "Tabung", solid: true },
  cone: { label: "Kerucut", solid: true },
  sphere: { label: "Bola", solid: true },
};

export const facesOf = ({ corners = [], faces }: Shape) => faces ?? [corners.map((_, index) => index)];

export const edgeCount = (shape: Shape) =>
  new Set(facesOf(shape).flatMap((face) => face.map((from, index) => [from, face[(index + 1) % face.length]!].sort((a, b) => a - b).join()))).size;

type Fact = { label: string; info: string; at: Corner };
const middle = (a: Corner, b: Corner): Corner => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/** What a teacher can point at, counted from the shape itself. */
export function factsOf(id: string): Fact[] {
  const shape = shapes[id]!;
  const { label, corners, solid } = shape;
  if (corners) {
    const edge = middle(corners[0]!, corners[1]!);
    const corner: Fact = { label: "Titik sudut", info: `${label} memiliki ${corners.length} titik sudut.`, at: corners[2]! };
    if (!solid) return [{ label: "Sisi", info: `${label} memiliki ${edgeCount(shape)} sisi.`, at: edge }, corner];
    const [x, y, z] = corners[facesOf(shape)[0]![0]!]!;
    return [
      { label: "Sisi", info: `${label} memiliki ${facesOf(shape).length} sisi datar.`, at: [x * 0.55, y * 0.55, z * 0.55] },
      { label: "Rusuk", info: `${label} memiliki ${edgeCount(shape)} rusuk, tempat dua sisi bertemu.`, at: edge },
      corner,
    ];
  }
  const base: Fact = { label: "Alas", info: `${label} memiliki alas berbentuk lingkaran.`, at: [0.4, -1.1, 0.4] };
  switch (id) {
    case "circle":
      return [
        { label: "Pusat", info: "Titik pusat berjarak sama ke setiap titik pada keliling lingkaran.", at: [0, 0, 0] },
        { label: "Keliling", info: "Batas lingkaran berbentuk lengkung, tanpa titik sudut.", at: [1.25, 0, 0] },
      ];
    case "sphere":
      return [{ label: "Permukaan", info: "Bola memiliki satu sisi lengkung, tanpa rusuk dan tanpa titik sudut.", at: [0.5, 0.4, 0.95] }];
    case "cone":
      return [
        { label: "Selimut", info: "Selimut kerucut melengkung dari alas menuju puncak.", at: [1, 0, 0] },
        base,
        { label: "Puncak", info: "Kerucut memiliki satu titik puncak.", at: [0, 1.1, 0] },
      ];
    default:
      return [
        { label: "Selimut", info: "Selimut tabung menghubungkan alas dan tutup berbentuk lingkaran.", at: [1, 0, 0] },
        base,
        { label: "Tutup", info: "Alas dan tutup tabung berbentuk lingkaran yang sama besar.", at: [0.3, 1.1, 0.3] },
      ];
  }
}
