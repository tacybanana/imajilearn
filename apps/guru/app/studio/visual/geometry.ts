import * as T from "three";
import { paint, pick, solid, vec, type Point, type Visual, type View } from "./kit";
import { facesOf, factsOf, shapes } from "./shape-catalog";

const colors = [0x83a876, 0xe3b56f, 0x7fa9ac, 0xc78365, 0xacc280, 0x88a4bf];
const face = (color: number) => paint(color, { roughness: 0.65, side: T.DoubleSide });
const round = (radius: number, y: number | null) =>
  Array.from({ length: 65 }, (_, i): Point => {
    const [x, other] = [radius * Math.cos((i * Math.PI) / 32), radius * Math.sin((i * Math.PI) / 32)];
    return y === null ? [x, other, 0.006] : [x, y, other];
  });

function line(parent: T.Object3D, points: Point[]) {
  parent.add(new T.Line(new T.BufferGeometry().setFromPoints(points.map((point) => vec(...point))), new T.LineBasicMaterial({ color: 0x37564c })));
}

/** Builds a shape whose faces can move apart. */
function build(id: string) {
  const { corners, solid: volume, ...shape } = shapes[id]!;
  const group = new T.Group();
  const moving: { part: T.Object3D; from: T.Vector3; along: T.Vector3 }[] = [];
  const dots: T.Object3D[] = [];
  if (corners) {
    facesOf({ corners, ...shape }).forEach((indexes, number) => {
      const points = indexes.map((index) => corners[index]!);
      const part = new T.Group();
      group.add(part);
      const triangles = points.slice(1, -1).flatMap((point, index) => [...points[0]!, ...point, ...points[index + 2]!]);
      const surface = new T.BufferGeometry();
      surface.setAttribute("position", new T.Float32BufferAttribute(triangles, 3));
      surface.computeVertexNormals();
      pick(solid(part, surface, face(colors[number % colors.length]!)), 0);
      line(part, [...points, points[0]!]);
      const middle = points.reduce((sum, point) => sum.add(vec(...point)), vec(0, 0, 0));
      moving.push({ part, from: vec(0, 0, 0), along: middle.normalize() });
    });
    for (const corner of corners) dots.push(pick(solid(group, new T.SphereGeometry(0.044, 12, 8), face(0xb44c33), corner), volume ? 2 : 1));
  } else {
    const surface = {
      circle: () => new T.CircleGeometry(1.25, 64),
      sphere: () => new T.SphereGeometry(1.2, 48, 32),
      cone: () => new T.CylinderGeometry(0, 1, 2.2, 64, 1, true),
      cylinder: () => new T.CylinderGeometry(1, 1, 2.2, 64, 1, true),
    }[id]!;
    pick(solid(group, surface(), face(colors[0]!)), 0);
    if (id === "circle") line(group, round(1.25, null));
    for (const y of { cone: [-1.1], cylinder: [-1.1, 1.1] }[id] ?? []) {
      const lid = new T.Group();
      lid.position.y = y;
      group.add(lid);
      pick(solid(lid, new T.CircleGeometry(1, 64), face(colors[1]!)), 1).rotation.x = -Math.PI / 2;
      line(lid, round(1, 0.005));
      moving.push({ part: lid, from: vec(0, y, 0), along: vec(0, Math.sign(y), 0) });
    }
  }
  const move = (amount: number) => {
    // A corner belongs to three faces, so it hides once they part.
    dots.forEach((dot) => (dot.visible = amount < 0.03));
    moving.forEach(({ part, from, along }) => part.position.copy(from).addScaledVector(along, amount * 1.05));
  };
  return { group, move };
}

export function geometry({ title, parts }: Visual): View[] {
  const many = parts.length > 1;
  const single = parts.map(({ id, detail }): View => {
    const { group, move } = build(id);
    const { label, solid: volume } = shapes[id]!;
    return {
      name: label,
      ...(many && { parent: 0 }),
      group,
      target: [0, 0, 0],
      distance: 8,
      angle: volume ? 0.5 : 0,
      pitch: volume ? 0.36 : 0,
      detail,
      ...(volume && id !== "sphere" && { slider: { label: "Pisahkan sisi", move } }),
      pins: factsOf(id).map(({ label, info, at }, index) => ({ label, info, at: () => vec(...at), side: index % 2 ? "right" : "left", lift: index * 18 - 20 })),
    };
  });
  if (!many) return single;
  const group = new T.Group();
  const columns = Math.min(4, parts.length);
  const rows = Math.ceil(parts.length / columns);
  const pins = parts.map(({ id }, index): View["pins"][number] => {
    const [column, row] = [index % columns, Math.floor(index / columns)];
    const [x, y] = [(column - (columns - 1) / 2) * 2.1, ((rows - 1) / 2 - row) * 2.1];
    const small = build(id).group;
    small.scale.setScalar(0.43);
    small.position.set(x, y, 0);
    small.rotation.set(0.15, 0.35, 0);
    small.traverse((object) => pick(object, index));
    group.add(small);
    return { label: shapes[id]!.label, go: index + 1, at: () => vec(x, y, 0), side: column < columns / 2 ? "left" : "right", lift: row * 4 };
  });
  return [{ name: "Bangun", group, target: [0, 0, 0], distance: Math.max(5, columns * 1.8, rows * 2.7), angle: 0, pitch: 0, phone: 1.2, detail: title, pins }, ...single];
}

/** Six faces on hinges that fold into a cube. */
export function cubeNet({ detail = "" }: Visual): View[] {
  const group = new T.Group();
  const hinge = (parent: T.Object3D, x: number, z: number) => {
    const pivot = new T.Group();
    pivot.position.set(x, 0, z);
    parent.add(pivot);
    return pivot;
  };
  const [front, back, left, right] = [hinge(group, 0, 0.5), hinge(group, 0, -0.5), hinge(group, -0.5, 0), hinge(group, 0.5, 0)];
  const lid = hinge(back, 0, -1);
  const panels: [T.Object3D, number, number, number][] = [
    [group, 0xaec6a2, 0, 0],
    [back, 0xe2a183, 0, -0.5],
    [lid, 0xeed395, 0, -0.5],
    [front, 0x8fb4bc, 0, 0.5],
    [left, 0xc6add3, -0.5, 0],
    [right, 0xe6aeaa, 0.5, 0],
  ];
  return [
    {
      name: "Jaring-jaring kubus",
      group,
      target: [0, 0, -0.5],
      distance: 6.4,
      angle: 0.3,
      pitch: 0.84,
      detail,
      slider: {
        label: "Lipat jaring-jaring",
        move: (amount) => {
          const angle = (amount * Math.PI) / 2;
          front.rotation.x = -angle;
          back.rotation.x = lid.rotation.x = angle;
          left.rotation.z = -angle;
          right.rotation.z = angle;
        },
      },
      pins: panels.map(([parent, color, x, z], index) => {
        const panel = pick(solid(parent, new T.PlaneGeometry(0.98, 0.98), paint(color, { side: T.DoubleSide }), [x, 0, z]), index);
        panel.rotation.x = -Math.PI / 2;
        return { label: `Sisi ${index + 1}`, info: detail, at: () => panel.getWorldPosition(vec(0, 0, 0)), side: index % 2 ? "left" : "right" };
      }),
    },
  ];
}
