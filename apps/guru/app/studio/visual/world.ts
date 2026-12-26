import * as T from "three";
import coast from "./indonesia-coast.json";
import { ball, box, paint, pick, pipe, shadow, solid, vec, type Point, type Visual, type View } from "./kit";

type Body = { label: string; color: number; size: number; radius: number; angle: number };

const orbits: Record<"earth" | "sun", Body[]> = {
  earth: [
    { label: "Bumi", color: 0x4c82ad, size: 0.42, radius: 0, angle: 0 },
    { label: "Bulan", color: 0x9fa6a0, size: 0.13, radius: 1.16, angle: 2.55 },
    { label: "Matahari", color: 0xf4b941, size: 0.28, radius: 2.22, angle: 0.53 },
  ],
  sun: [
    { label: "Matahari", color: 0xf4b941, size: 0.46, radius: 0, angle: 0 },
    { label: "Merkurius", color: 0xa59482, size: 0.09, radius: 0.87, angle: 2.8 },
    { label: "Venus", color: 0xdca05c, size: 0.15, radius: 1.28, angle: -1.9 },
    { label: "Bumi", color: 0x4c82ad, size: 0.17, radius: 1.76, angle: 0.72 },
    { label: "Mars", color: 0xb76549, size: 0.12, radius: 2.22, angle: -0.42 },
  ],
};

export const solar = ({ steps }: Visual): View[] =>
  steps.map((step, index) => {
    const group = new T.Group();
    const old = step.focus === "earth";
    const pins: View["pins"] = orbits[old ? "earth" : "sun"].map(({ label, color, size, radius, angle }, number) => {
      if (radius) {
        const track = new T.MeshBasicMaterial({ color: 0x859784, side: T.DoubleSide });
        solid(group, new T.RingGeometry(radius - 0.012, radius + 0.012, 96), track).rotation.x = -Math.PI / 2;
      }
      const glow = label === "Matahari" ? { emissive: color, emissiveIntensity: 0.32 } : {};
      const center: Point = [radius * Math.cos(angle), size * 0.24, radius * Math.sin(angle)];
      pick(ball(group, paint(color, glow), center, [size, size, size]), number);
      return {
        label,
        at: () => vec(center[0], center[1] + size * 0.6, center[2]),
        info: !radius ? step.detail : old ? `${label} digambarkan mengelilingi Bumi dalam model historis ini.` : `${label} mengorbit Matahari.`,
        side: number % 2 ? "left" : "right",
        lift: number * 12 - 25,
      };
    });
    const next = steps[index + 1];
    if (next) pins.push({ label: next.label, at: () => vec(1.55, 0, 1.55), go: index + 1, side: "right", lift: 46 });
    return {
      name: old ? "Geosentris" : "Heliosentris",
      ...(index > 0 && { parent: 0 }),
      group,
      target: [0, 0, 0],
      distance: 8,
      angle: 0.2,
      pitch: 0.85,
      caption: step.label,
      detail: step.detail,
      pins,
    };
  });

const islands: Record<string, { label: string; place: [lng: number, lat: number]; color: number }> = {
  sumatra: { label: "Sumatra", place: [101, -0.7], color: 0x829d65 },
  java: { label: "Jawa", place: [110, -7.3], color: 0x9caa76 },
  kalimantan: { label: "Kalimantan", place: [114, -0.6], color: 0x78946e },
  sulawesi: { label: "Sulawesi", place: [121, -2.5], color: 0x9ca46b },
  papua: { label: "Papua", place: [137, -4.5], color: 0x6c8c67 },
};
const onMap = ([lng, lat]: number[]): [number, number] => [(lng! - 118) * 0.2, (lat! + 2) * 0.2];

export function indonesia({ parts }: Visual): View[] {
  const group = new T.Group();
  box(group, 0xb5ced1, [9.8, 0.045, 4.1], [0, -0.06, 0]);
  const colors = new Map(Object.entries(islands).map(([id, { color }]) => [id, paint(color, { roughness: 0.85 })]));
  for (const ring of coast) {
    const outline = new T.Shape(ring.map((point) => new T.Vector2(...onMap(point))));
    const middle = ring.reduce((sum, [lng, lat]) => [sum[0]! + lng! / ring.length, sum[1]! + lat! / ring.length], [0, 0]);
    // Small islands take the color and the explanation of the nearest big one.
    const away = ({ place }: { place: [number, number] }) => Math.hypot(place[0] - middle[0]!, place[1] - middle[1]!);
    const [id] = Object.entries(islands).sort(([, a], [, b]) => away(a) - away(b))[0]!;
    const land = solid(group, new T.ExtrudeGeometry(outline, { depth: 0.075, bevelEnabled: false, curveSegments: 1 }), colors.get(id)!);
    land.rotation.x = -Math.PI / 2;
    const number = parts.findIndex((part) => part.id === id);
    if (number >= 0) pick(land, number);
  }
  return [
    {
      name: "Peta Indonesia",
      group,
      target: [0, 0, 0],
      distance: 14.3,
      angle: 0,
      pitch: 1.35,
      phone: 1.05,
      detail: parts[0]!.detail,
      pins: parts.map((part) => {
        const { label, place } = islands[part.id]!;
        const [x, y] = onMap(place);
        return { label, at: () => vec(x, 0.08, -y), info: part.detail, side: x < 0 ? "left" : "right", lift: part.id === "java" ? 35 : -15 };
      }),
    },
  ];
}

const organisms: Record<string, { label: string; build: (root: T.Group) => void }> = {
  grass: {
    label: "Rumput",
    build: (root) => {
      for (let i = 0; i < 13; i++) {
        const [angle, reach] = [i * 2.399, (i % 3) * 0.15];
        const blade = new T.Shape();
        blade.moveTo(-0.045, 0);
        blade.quadraticCurveTo(-0.3, 0.6, -0.12, 1.05 + (i % 4) * 0.1);
        blade.quadraticCurveTo(0.15, 0.5, 0.045, 0);
        const shape = new T.ExtrudeGeometry(blade, { depth: 0.015, bevelEnabled: false, curveSegments: 8 });
        solid(root, shape, i % 2 ? 0x6d924c : 0x91ab60, [Math.cos(angle) * reach, 0.08, Math.sin(angle) * reach]).rotation.y = angle;
      }
    },
  },
  rabbit: {
    label: "Kelinci",
    build: (root) => {
      const [fur, pale] = [0xd5c6aa, 0xc5b697];
      ball(root, fur, [0, 0.55, 0], [0.47, 0.4, 0.29]);
      ball(root, fur, [0.3, 0.91, 0.03], [0.27, 0.27, 0.24]);
      for (const z of [-0.09, 0.1]) {
        ball(root, fur, [0.29, 1.3, z], [0.08, 0.4, 0.09]);
        ball(root, 0xba8e83, [0.34, 1.33, z + 0.025], [0.035, 0.26, 0.05]);
        ball(root, 0x35413c, [0.48, 1, z > 0 ? 0.21 : -0.17], [0.025, 0.035, 0.025]);
        ball(root, pale, [-0.12, 0.25, z * 2.4], [0.28, 0.14, 0.12]);
        ball(root, pale, [0.37, 0.23, z * 1.7], [0.18, 0.1, 0.09]);
      }
      ball(root, 0xece3cf, [-0.46, 0.63, 0], [0.15, 0.16, 0.16]);
      ball(root, 0xab7e70, [0.55, 0.89, 0.06], [0.045, 0.035, 0.04]);
    },
  },
  snake: {
    label: "Ular",
    build: (root) => {
      const body: Point[] = [
        [-0.48, 0.2, 0.28],
        [-0.2, 0.22, -0.36],
        [0.32, 0.25, -0.22],
        [0.1, 0.29, 0.28],
        [-0.14, 0.5, 0.2],
        [0.2, 0.71, 0.14],
      ];
      pipe(root, body, 0.11, 0x6d8751);
      ball(root, 0x7b965b, [0.27, 0.73, 0.14], [0.2, 0.13, 0.14]);
      for (const z of [0.02, 0.25]) ball(root, 0x2c3d32, [0.34, 0.79, z], [0.025, 0.025, 0.025]);
      pipe(
        root,
        [
          [0.43, 0.71, 0.14],
          [0.55, 0.7, 0.14],
        ],
        0.012,
        0xb26657,
      );
    },
  },
  eagle: {
    label: "Elang",
    build: (root) => {
      const [dark, yellow] = [0x514c3d, 0xc69b47];
      box(root, 0x87623f, [0.85, 0.09, 0.16], [0, 0.26, 0]);
      ball(root, 0x806749, [0, 0.83, 0], [0.27, 0.43, 0.23]);
      ball(root, 0xe1d8bd, [0.12, 1.24, 0.02], [0.22, 0.21, 0.2]);
      solid(root, new T.ConeGeometry(0.1, 0.22, 16), yellow, [0.36, 1.19, 0.02]).rotation.z = -Math.PI / 2;
      for (const z of [-0.16, 0.18]) {
        ball(root, dark, [-0.04, 0.85, z], [0.23, 0.35, 0.08]);
        ball(root, 0x273933, [0.23, 1.3, z], [0.025, 0.025, 0.025]);
        const foot: Point[] = [
          [-0.04, 0.53, z],
          [0.05, 0.3, z],
          [0.2, 0.3, z],
        ];
        pipe(root, foot, 0.025, yellow);
      }
      ball(root, dark, [-0.2, 0.5, 0], [0.15, 0.31, 0.1]).rotation.z = -0.35;
    },
  },
};

/** The parts arrive in the order of who gets eaten. */
export function foodChain({ parts }: Visual): View[] {
  const group = new T.Group();
  const xOf = (index: number) => (index - (parts.length - 1) / 2) * 1.85;
  parts.forEach(({ id }, index) => {
    const x = xOf(index);
    const root = pick(new T.Group(), index);
    root.position.x = x;
    group.add(root);
    solid(root, new T.CylinderGeometry(0.7, 0.74, 0.11, 32), 0x9c865f, [0, 0.02, 0]);
    organisms[id]!.build(root);
    if (index === parts.length - 1) return;
    const arrow: Point[] = [
      [x + 0.62, 0.15, 0.52],
      [x + 1, 0.15, 0.52],
      [x + 1.24, 0.15, 0.52],
    ];
    pipe(group, arrow, 0.024, 0x927a4c);
    solid(group, new T.ConeGeometry(0.09, 0.18, 12), 0x927a4c, [x + 1.23, 0.15, 0.52]).rotation.z = -Math.PI / 2;
  });
  shadow(group, parts.length * 0.95, 0.9);
  return [
    {
      name: "Rantai makanan",
      group,
      target: [0, 0.65, 0],
      distance: Math.max(7, parts.length * 2.9),
      angle: 0,
      pitch: 0.25,
      phone: 1.15,
      detail: parts[0]!.detail,
      pins: parts.map((part, index) => ({
        label: organisms[part.id]!.label,
        at: () => vec(xOf(index), 0.8, 0.18),
        info: part.detail,
        side: index < parts.length / 2 ? "left" : "right",
        lift: index % 2 ? 24 : -24,
      })),
    },
  ];
}
