import * as T from "three";
import type { Schemas } from "@imajilearn/api-client";

export type Visual = Schemas["Visual"];
export type Part = Schemas["VisualPart"];
export type Step = Schemas["VisualStep"];
export type Point = [x: number, y: number, z: number];

/** A label beside the model. It explains a part, or opens another view. */
export type Pin = { label: string; at: () => T.Vector3; side: "left" | "right"; lift?: number; info?: string; go?: number };

/** One model on screen, with the camera that suits it. */
export type View = {
  name: string;
  /** The view a teacher came from. Without it this is a starting point. */
  parent?: number;
  group: T.Group;
  target: Point;
  distance: number;
  angle: number;
  pitch: number;
  /** How much further away the camera stands on a phone. */
  phone?: number;
  /** Shown until a part is chosen. */
  caption?: string;
  detail: string;
  pins: Pin[];
  slider?: { label: string; move: (amount: number) => void };
};

export const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export const paint = (color: T.ColorRepresentation, more: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ color, roughness: 0.72, ...more });

type Paint = T.Material | number;

export function solid(parent: T.Object3D, shape: T.BufferGeometry, color: Paint, [x, y, z]: Point = [0, 0, 0]) {
  const mesh = new T.Mesh(shape, typeof color === "number" ? paint(color) : color);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function ball(parent: T.Object3D, color: Paint, center: Point, size: Point) {
  const mesh = solid(parent, new T.SphereGeometry(1, 20, 14), color, center);
  mesh.scale.set(...size);
  return mesh;
}

export const box = (parent: T.Object3D, color: Paint, size: Point, center: Point) => solid(parent, new T.BoxGeometry(...size), color, center);

export const pipe = (parent: T.Object3D, points: Point[], radius: number, color: Paint) =>
  solid(parent, new T.TubeGeometry(new T.CatmullRomCurve3(points.map((point) => vec(...point))), 28, radius, 9, false), color);

export function shadow(parent: T.Object3D, width: number, depth: number, y = -0.08) {
  const mesh = solid(parent, new T.CircleGeometry(1, 48), new T.MeshBasicMaterial({ color: 0x6f7f62, transparent: true, opacity: 0.16 }), [0, y, 0]);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(width, depth, 1);
}

/** Clicking the object chooses the pin with this number. */
export function pick<O extends T.Object3D>(object: O, pin: number) {
  object.userData.pin = pin;
  return object;
}

export const deg = Math.PI / 180;
