import * as T from "three";
import { ball, box, paint, pick, pipe, shadow, solid, vec, type Point, type Visual, type View } from "./kit";

export function angklung({ parts }: Visual): View[] {
  const group = new T.Group();
  const tubes = new T.Group();
  group.add(tubes);
  const [bamboo, dark] = [0xc9ac62, 0x856b3b];
  const frame: T.Object3D[] = [box(group, dark, [2.5, 0.12, 0.12], [0, 3.35, 0])];
  const sticks: T.Object3D[] = [];
  box(group, dark, [2.6, 0.14, 0.4], [0, 0.2, 0]);
  for (const x of [-1.15, 1.15]) {
    frame.push(solid(group, new T.CylinderGeometry(0.075, 0.085, 3.5, 20), bamboo, [x, 1.95, 0]));
    for (const y of [0.65, 3.1]) {
      const knot: Point[] = [
        [x - 0.12, y, 0.07],
        [x, y + 0.05, 0.1],
        [x + 0.12, y, 0.07],
      ];
      frame.push(pipe(group, knot, 0.018, dark));
    }
  }
  [-0.55, 0.5].forEach((x, index) => {
    const height = 2.1 - index * 0.52;
    const radius = 0.21 - index * 0.025;
    const open = paint(bamboo, { side: T.DoubleSide });
    const ring = (y: number, size: number, width: number, arc?: number) => {
      const mesh = solid(tubes, new T.TorusGeometry(size, width, 8, arc ? 24 : 40, arc), dark, [x, y, 0]);
      mesh.rotation.x = Math.PI / 2;
      return mesh;
    };
    sticks.push(
      solid(tubes, new T.CylinderGeometry(radius, radius, height * 0.65, 40, 1, true), open, [x, 0.55 + height * 0.325, 0]),
      // A tuned tube is cut open at the top. Plain bamboo is not.
      solid(tubes, new T.CylinderGeometry(radius, radius, height * 0.35, 24, 1, true, Math.PI / 2, Math.PI), open, [x, 0.55 + height * 0.825, 0]),
      ring(0.55, radius, 0.022),
      ring(0.55 + height, radius, 0.022, Math.PI),
    );
    for (const y of [0.8, 1.3]) ring(y, radius + 0.004, 0.012);
    box(tubes, bamboo, [0.18, 0.18, 0.55], [x, 0.38, 0.05]);
    pipe(
      group,
      [
        [x, 0.55 + height, 0],
        [x, 3.34, 0],
      ],
      0.017,
      dark,
    );
  });
  shadow(group, 1.65, 0.6);
  const number = (id: string) => parts.findIndex((part) => part.id === id);
  frame.forEach((mesh) => pick(mesh, number("frame")));
  sticks.forEach((mesh) => pick(mesh, number("bamboo")));
  const places: Record<string, { label: string; from: T.Object3D; at: Point; side: "left" | "right" }> = {
    bamboo: { label: "Tabung bambu", from: tubes, at: [-0.55, 1.6, 0.21], side: "left" },
    frame: { label: "Rangka", from: group, at: [1.15, 2.9, 0.06], side: "right" },
    shake: { label: "Digoyangkan", from: tubes, at: [0, 0.4, 0.2], side: "left" },
    sound: { label: "Bunyi", from: tubes, at: [0.5, 2.13, 0.2], side: "right" },
  };
  return [
    {
      name: "Angklung",
      group,
      target: [0, 1.9, 0],
      distance: 7.6,
      angle: 0.2,
      pitch: 0.15,
      phone: 1.2,
      detail: parts[0]!.detail,
      slider: { label: "Pisahkan tabung", move: (amount) => tubes.position.setZ(amount * 1.15) },
      pins: parts.map((part) => {
        const { label, from, at, side } = places[part.id]!;
        return { label, at: () => from.localToWorld(vec(...at)), info: part.detail, side };
      }),
    },
  ];
}

/** The same circuit twice, with the switch open and closed. Pressing the switch moves between them. */
export const circuit = ({ parts }: Visual): View[] =>
  [false, true].map((closed) => {
    const group = new T.Group();
    const [battery, lamp] = [new T.Group(), new T.Group()];
    group.add(battery, lamp);
    box(group, 0xcbb48b, [3.8, 0.14, 2.7], [0, 0, 0]);
    shadow(group, 2.4, 1.8, -0.15);
    solid(battery, new T.CylinderGeometry(0.24, 0.24, 1.35, 32), 0x527885, [-1.1, 0.32, 0]).rotation.x = Math.PI / 2;
    for (const z of [-0.72, 0.72]) solid(battery, new T.SphereGeometry(0.16, 16, 8), 0xd9bc71, [-1.1, 0.32, z]).scale.z = 0.35;
    solid(lamp, new T.CylinderGeometry(0.29, 0.38, 0.2, 32), 0xd5cbb6, [1, 0.19, 0]);
    solid(lamp, new T.CylinderGeometry(0.16, 0.16, 0.25, 32), 0x8b8e83, [1, 0.38, 0]);
    const glass = paint(closed ? 0xffda76 : 0xd5dfd9, { transparent: true, opacity: 0.85, emissive: closed ? 0xf3ac31 : 0, emissiveIntensity: 0.55 });
    ball(lamp, glass, [1, 0.75, 0], [0.31, 0.39, 0.31]);
    const lever = box(group, 0xb77957, [0.65, 0.12, 0.2], [0, 0.22, -0.9]);
    lever.rotation.z = closed ? 0 : 0.55;
    for (const x of [-0.35, 0.35]) solid(group, new T.CylinderGeometry(0.07, 0.07, 0.16, 16), 0xc0a45c, [x, 0.18, -0.9]);
    const [red, blue] = [0xb8594d, 0x4b7185];
    const wires: [Point[], number][] = [
      [
        [
          [-1.1, 0.32, -0.72],
          [-1.1, 0.13, -0.9],
          [-0.35, 0.13, -0.9],
        ],
        red,
      ],
      [
        [
          [0.35, 0.13, -0.9],
          [1, 0.13, -0.9],
          [1, 0.25, -0.2],
        ],
        red,
      ],
      [
        [
          [1, 0.25, 0.2],
          [1, 0.13, 0.9],
          [-1.1, 0.13, 0.9],
          [-1.1, 0.32, 0.72],
        ],
        blue,
      ],
    ];
    const number = (id: string) => parts.findIndex((part) => part.id === id);
    for (const [points, color] of wires) pick(pipe(group, points, 0.035, color), number("wire"));
    pick(battery, number("battery"));
    pick(lamp, number("bulb"));
    pick(lever, number("switch"));
    const places: Record<string, { label: string; from: T.Object3D; at: Point; side: "left" | "right" }> = {
      battery: { label: "Baterai", from: battery, at: [-1.1, 0.4, 0.25], side: "left" },
      wire: { label: "Kabel", from: group, at: [-0.4, 0.14, 0.9], side: "left" },
      switch: { label: "Sakelar", from: group, at: [0, 0.26, -0.9], side: "right" },
      bulb: { label: "Lampu", from: lamp, at: [1, 0.8, 0], side: "right" },
    };
    return {
      name: closed ? "Sakelar tertutup" : "Sakelar terbuka",
      ...(closed && { parent: 0 }),
      group,
      target: [0, 0.3, 0],
      distance: 7.9,
      angle: 0.28,
      pitch: 0.65,
      phone: 1.2,
      detail: parts[0]!.detail,
      slider: {
        label: "Pisahkan komponen",
        move: (amount) => {
          battery.position.y = amount * 0.7;
          lamp.position.y = amount * 0.7;
        },
      },
      pins: parts.map((part) => {
        const { label, from, at, side } = places[part.id]!;
        return { label, at: () => from.localToWorld(vec(...at)), side, ...(part.id === "switch" ? { go: closed ? 0 : 1 } : { info: part.detail }) };
      }),
    };
  });

const tones = { clay: 0xc57e63, sage: 0x81a66c, ochre: 0xd7ae66, blue: 0x77a5b5, ink: 0x647d86 };

function partShape(shape: string, width: number, depth: number, height: number) {
  if (shape === "slab") return new T.BoxGeometry(width, height, depth).translate(0, height / 2, 0);
  if (shape === "cylinder") return new T.CylinderGeometry(width / 2, width / 2, height, 40).translate(0, height / 2, 0);
  const outline = new T.Shape();
  if (shape === "ring") {
    outline.absarc(0, 0, width / 2, 0, Math.PI * 2);
    outline.holes.push(new T.Path().absarc(0, 0, width * 0.26, 0, Math.PI * 2, true));
    return new T.ExtrudeGeometry(outline, { depth: height, bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2);
  }
  outline.moveTo(-width / 2, 0);
  outline.lineTo(width / 2, 0);
  outline.lineTo(0, height);
  outline.closePath();
  return new T.ExtrudeGeometry(outline, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

/** Things built from simple shapes. The server has checked that no two parts share space. */
export function assembly({ parts }: Visual): View[] {
  const group = new T.Group();
  const bounds = new T.Box3();
  const scaled = (values: number[] | undefined) => (values ?? [0, 0, 0]).map((value) => value * 0.016) as Point;
  const built = parts.map((part, index) => {
    const [width, depth, height] = scaled(part.size);
    const [x, z, y] = scaled(part.at);
    const [dx, dz, dy] = scaled(part.spread);
    const [origin, motion] = [vec(x, y, z), vec(dx, dy, dz)];
    const mesh = pick(solid(group, partShape(part.shape ?? "slab", width, depth, height), tones[part.tone ?? "clay"], [x, y, z]), index);
    mesh.geometry.computeBoundingBox();
    const space = mesh.geometry.boundingBox!.clone().translate(origin);
    bounds.union(space).union(space.clone().translate(motion));
    return { mesh, origin, motion, top: vec(part.shape === "ring" ? width * 0.37 : 0, height, 0) };
  });
  return [
    {
      name: "Model",
      group,
      target: bounds.getCenter(vec(0, 0, 0)).toArray(),
      distance: Math.max(2.8, bounds.getSize(vec(0, 0, 0)).length() * 1.65),
      angle: 0.48,
      pitch: 0.32,
      caption: parts[0]!.label,
      detail: parts[0]!.detail,
      slider: { label: "Pisahkan bagian", move: (amount) => built.forEach(({ mesh, origin, motion }) => mesh.position.copy(origin).addScaledVector(motion, amount)) },
      pins: parts.map((part, index) => ({
        label: part.label ?? part.id,
        at: () => built[index]!.mesh.localToWorld(built[index]!.top.clone()),
        info: part.detail,
        side: index % 2 ? "right" : "left",
      })),
    },
  ];
}
