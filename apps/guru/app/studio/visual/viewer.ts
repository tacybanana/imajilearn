import * as T from "three";
import { SVGRenderer } from "three/examples/jsm/renderers/SVGRenderer.js";
import { vec, type View } from "./kit";

export type Spot = { x: number; y: number; hidden: boolean };
type Pose = { yaw: number; pitch: number; distance: number; target: T.Vector3; fit: number };
type Move = { start: number; length: number; from: Pick<Pose, "distance" | "target">; to: Pick<Pose, "distance" | "target">; done?: () => void };
type Options = {
  views: View[];
  /** Tells where each pin of the current view is on screen, after every frame. */
  onFrame: (spots: Spot[], moving: boolean) => void;
  onPick: (pin: number) => void;
  /** Another view has taken the place of the last one. */
  onShow: (index: number) => void;
  label: string;
};

export type Viewer = ReturnType<typeof createViewer>;

function createRenderer(label: string) {
  let renderer: T.WebGLRenderer | SVGRenderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  } catch {
    // Older school computers have no WebGL. Drawing the same model as SVG is slower, and it still turns and explains.
    renderer = new SVGRenderer();
    renderer.setQuality("low");
  }
  const surface: HTMLElement | SVGElement = renderer.domElement;
  surface.classList.add("visual-scene-surface");
  surface.setAttribute("role", "img");
  surface.setAttribute("aria-label", label);
  return { renderer, surface };
}

/** Draws one view at a time, and moves the camera. Everything around the model belongs to the page. */
export function createViewer(stage: HTMLElement, { views, onFrame, onPick, onShow, label }: Options) {
  const { renderer, surface } = createRenderer(label);
  const flat = renderer instanceof SVGRenderer;
  stage.prepend(surface);
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const scene = new T.Scene();
  scene.background = new T.Color(0xe9eee0);
  const camera = new T.PerspectiveCamera(39, 1, 0.05, 80);
  // The SVG renderer knows no light from the sky, and shows the other lights three times as bright.
  const strength = flat ? 0.34 : 1;
  const sun = new T.DirectionalLight(0xffedcc, 2.2 * strength);
  sun.position.set(-4, 7, 5);
  const fill = new T.DirectionalLight(0xcbded5, 0.75 * strength);
  fill.position.set(4, 3, -5);
  scene.add(flat ? new T.AmbientLight(0xe8e6cf, 0.55) : new T.HemisphereLight(0xfff7d9, 0x68796a, 2.35), sun, fill);
  for (const { group } of views) {
    group.visible = false;
    scene.add(group);
  }

  const poses = new Map<number, Pose>();
  const fitOf = (view: View) => (stage.clientWidth < 500 ? (view.phone ?? 1.42) : 1);
  let current = 0;
  let pose: Pose = { yaw: 0, pitch: 0, distance: 1, target: vec(0, 0, 0), fit: 1 };
  let move: Move | undefined;
  let frame: number | undefined;
  const redraw = () => (frame ??= requestAnimationFrame(render));

  function render(now: number) {
    frame = undefined;
    if (move) {
      const { start, length, from, to, done } = move;
      const t = Math.min(1, Math.max(0, now - start) / length);
      const eased = t * t * (3 - 2 * t);
      pose.distance = T.MathUtils.lerp(from.distance, to.distance, eased);
      pose.target.lerpVectors(from.target, to.target, eased);
      if (t < 1) redraw();
      else {
        move = undefined;
        done?.();
      }
    }
    const { yaw, pitch, distance, target } = pose;
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(target);
    camera.lookAt(target);
    renderer.render(scene, camera);
    onFrame(
      views[current]!.pins.map((pin) => {
        const { x, y, z } = pin.at().project(camera);
        return { x: ((x + 1) * stage.clientWidth) / 2, y: ((1 - y) * stage.clientHeight) / 2, hidden: z > 1 };
      }),
      move !== undefined,
    );
  }

  function arrive(index: number, flew: boolean) {
    show(index, flew);
    onShow(index);
  }

  function show(index: number, arriving = false) {
    move = undefined;
    current = index;
    const view = views[index]!;
    views.forEach(({ group }, number) => (group.visible = number === index));
    const fit = fitOf(view);
    const saved = poses.get(index);
    pose = saved
      ? { ...saved, target: saved.target.clone(), distance: (saved.distance * fit) / saved.fit, fit }
      : { yaw: view.angle, pitch: view.pitch, distance: view.distance * fit, target: vec(...view.target), fit };
    if (arriving && !still.matches) {
      const to = { distance: pose.distance, target: pose.target.clone() };
      pose.distance *= 0.84;
      move = { start: performance.now(), length: 300, from: { distance: pose.distance, target: to.target }, to };
    }
    redraw();
  }

  let drag: { id: number; x: number; y: number; yaw: number; pitch: number; moved: boolean } | undefined;
  const events: { [K in "pointerdown" | "pointermove" | "pointerup" | "pointercancel"]: (event: PointerEvent) => void } = {
    pointerdown: (event) => {
      if (!move && event.isPrimary && event.button === 0) drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: pose.yaw, pitch: pose.pitch, moved: false };
    },
    pointermove: (event) => {
      if (drag?.id !== event.pointerId) return;
      const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y];
      // Up and down alone still scrolls the page on a phone.
      if (!drag.moved && Math.abs(dx) < 5) return;
      if (!drag.moved) surface.setPointerCapture(event.pointerId);
      drag.moved = true;
      pose.yaw = drag.yaw - dx * 0.011;
      pose.pitch = T.MathUtils.clamp(drag.pitch + dy * 0.008, -0.08, 1.05);
      redraw();
    },
    pointerup: (event) => {
      const click = drag?.id === event.pointerId && !drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) <= 5;
      drag = undefined;
      if (click && !move) choose(event);
    },
    pointercancel: () => (drag = undefined),
  };
  function choose({ clientX, clientY }: PointerEvent) {
    const { left, top, width, height } = surface.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2), camera);
    const { group } = views[current]!;
    let object: T.Object3D | null | undefined = ray.intersectObject(group, true).find((hit) => hit.object instanceof T.Mesh)?.object;
    while (object && object !== group && object.userData.pin === undefined) object = object.parent;
    const pin = object?.userData.pin as number | undefined;
    if (pin !== undefined && pin >= 0 && object !== group) onPick(pin);
  }
  for (const [name, listener] of Object.entries(events)) surface.addEventListener(name, listener as EventListener);

  const observer = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const fit = fitOf(views[current]!);
    pose.distance *= fit / pose.fit;
    pose.fit = fit;
    if (renderer instanceof SVGRenderer) renderer.setSize(width, height);
    else renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    redraw();
  });
  observer.observe(stage);
  show(0);

  return {
    /** Goes to another view. With a pin, the camera first flies to it. */
    open(index: number, through?: number) {
      if (move) return;
      poses.set(current, { ...pose, target: pose.target.clone() });
      if (through === undefined || still.matches) return arrive(index, false);
      const target = views[current]!.pins[through]!.at();
      move = {
        start: performance.now(),
        length: 430,
        from: { distance: pose.distance, target: pose.target.clone() },
        to: { distance: pose.distance * 0.55, target },
        done: () => arrive(index, true),
      };
      redraw();
    },
    separate(amount: number) {
      views[current]!.slider?.move(amount);
      redraw();
    },
    turn() {
      if (move) return;
      pose.yaw += Math.PI / 6;
      redraw();
    },
    dispose() {
      observer.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
      scene.traverse((object) => {
        if (!(object instanceof T.Mesh || object instanceof T.Line)) return;
        (object.geometry as T.BufferGeometry).dispose();
        (object.material as T.Material).dispose();
      });
      if (renderer instanceof T.WebGLRenderer) renderer.dispose();
      surface.remove();
    },
  };
}
