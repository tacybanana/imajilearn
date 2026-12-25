import * as T from "three";
import { deg, paint, pick, shadow, solid, vec, type Visual, type View } from "./kit";

const layers = [
  { id: "crust", label: "Kerak Bumi", radius: 172, inner: 155, face: 0x89a782, side: 0x587559, angle: -0.48, lift: -18, spread: 0 },
  { id: "mantle", label: "Mantel", radius: 155, inner: 97, face: 0xd99168, side: 0xa75b43, angle: 0.42, lift: -60, spread: 1.3 },
  { id: "outer_core", label: "Inti luar", radius: 97, inner: 50, face: 0xf3b65e, side: 0xc9863f, angle: -0.86, lift: 42, spread: 2.55 },
  { id: "inner_core", label: "Inti dalam", radius: 50, inner: 0, face: 0xf9df8f, side: 0xcea952, angle: 0.72, lift: -52, spread: 3.5 },
];

/** Rough ellipses: longitude, latitude, width, height. */
const continents = [
  [-108, 48, 41, 25],
  [-82, 19, 16, 10],
  [-60, -15, 19, 32],
  [-42, 72, 16, 11],
  [15, 52, 24, 17],
  [20, 7, 25, 31],
  [79, 48, 58, 26],
  [110, 16, 27, 14],
  [135, -25, 19, 13],
] as const;

function globe(radius: number, half = false) {
  const shape = new T.SphereGeometry(radius, 80, 48, half ? -Math.PI / 2 : 0, half ? Math.PI : Math.PI * 2);
  const points = shape.getAttribute("position");
  const colors: number[] = [];
  for (let i = 0; i < points.count; i++) {
    const latitude = Math.asin(T.MathUtils.clamp(points.getY(i) / radius, -1, 1)) / deg;
    const longitude = Math.atan2(points.getX(i), points.getZ(i)) / deg;
    const land = continents.some(([lng, lat, width, height]) => ((longitude - lng) / width) ** 2 + ((latitude - lat) / height) ** 2 < 1);
    colors.push(...new T.Color(Math.abs(latitude) > 72 ? 0xd9e5dd : land ? 0x78a275 : 0x5991a9).toArray());
  }
  shape.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return new T.Mesh(shape, paint(0xffffff, { vertexColors: true }));
}

export function earth({ parts }: Visual): View[] {
  const whole = new T.Group();
  shadow(whole, 1.7, 1.3, -1.6);
  whole.add(pick(globe(1.48), 0));

  const section = new T.Group();
  shadow(section, 2.7, 1.25, -1.6);
  const shells = layers.map((layer, index) => {
    const group = pick(new T.Group(), index);
    const [radius, inner] = [layer.radius / 116, layer.inner / 116];
    group.position.x = -0.75;
    if (index === 0) group.add(globe(radius, true));
    else solid(group, new T.SphereGeometry(radius, 36, 22, -Math.PI / 2, Math.PI), layer.side);
    if (inner > 0) solid(group, new T.SphereGeometry(inner, 40, 24, -Math.PI / 2, Math.PI), paint(layer.side, { side: T.BackSide }));
    solid(group, new T.RingGeometry(inner, radius, 64), paint(layer.face, { side: T.DoubleSide }), [index * 0.008, 0, 0]).rotation.y = Math.PI / 2;
    section.add(group);
    return group;
  });
  return [
    {
      name: "Bumi",
      group: whole,
      target: [0, 0, 0],
      distance: 5.8,
      angle: 0.3,
      pitch: 0.24,
      detail: "Pilih penampang untuk melihat bagian dalam Bumi.",
      pins: [{ label: "Penampang Bumi", at: () => vec(1, 0.43, 1), go: 1, side: "right", lift: -30 }],
    },
    {
      name: "Penampang Bumi",
      parent: 0,
      group: section,
      target: [0, 0, 0],
      distance: 7.3,
      angle: 1.02,
      pitch: 0.22,
      phone: 1.48,
      detail: "Pilih lapisan untuk membaca keterangannya. Model tidak sesuai skala.",
      slider: { label: "Pisahkan lapisan", move: (amount) => layers.forEach(({ spread }, index) => shells[index]!.position.setX(-0.75 + spread * amount)) },
      pins: layers.map(({ id, label, radius, inner, angle, lift }, index) => {
        const middle = (radius + inner) / 232;
        return {
          label,
          at: () => shells[index]!.localToWorld(vec(0.025, Math.sin(angle) * middle, Math.cos(angle) * middle)),
          info: parts.find((part) => part.id === id)?.detail ?? "Bagian ini belum dijelaskan di materi.",
          side: index < 2 ? "left" : "right",
          lift,
        };
      }),
    },
  ];
}
