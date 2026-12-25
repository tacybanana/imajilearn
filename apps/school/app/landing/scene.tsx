"use client";

import { useEffect, useRef } from "react";
import { cloth, dome, fragment, globe } from "./shaders";

const scenes = {
  cloth: { vertex: cloth, count: 138000, solid: true },
  globe: { vertex: globe, count: 9100, solid: false },
  dome: { vertex: dome, count: 120000, solid: true },
};

/** Edges of an icosahedron with every face cut into nine, pushed out to the unit sphere. */
function cage() {
  const g = (1 + Math.sqrt(5)) / 2;
  const corners = [-1, 1].flatMap((a) =>
    [-g, g].flatMap((b) => [
      [0, a, b],
      [a, b, 0],
      [b, 0, a],
    ]),
  );
  const near = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!) < 2.01;
  const wires: number[] = [];
  const push = (...points: number[][]) => points.forEach((p) => wires.push(...p.map((v) => v / Math.hypot(...p))));
  corners.forEach((a, i) =>
    corners.slice(i + 1).forEach((b, j) => {
      if (!near(a, b)) return;
      for (const c of corners.slice(i + j + 2)) {
        if (!near(a, c) || !near(b, c)) continue;
        const at = (u: number, v: number) => a.map((value, axis) => (value * (3 - u - v) + b[axis]! * u + c[axis]! * v) / 3);
        for (let u = 0; u < 3; u++) for (let v = 0; u + v < 3; v++) push(at(u, v), at(u + 1, v), at(u, v), at(u, v + 1), at(u + 1, v), at(u, v + 1));
      }
    }),
  );
  return new Float32Array(wires);
}

function start(canvas: HTMLCanvasElement, name: keyof typeof scenes) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  // Without WebGL the section keeps its gradient, which is a complete design on its own.
  if (!gl) return;
  const { vertex, count, solid } = scenes[name];
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "aWire");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(`Scene ${name}:`, gl.getProgramInfoLog(program));
    return;
  }
  gl.useProgram(program);
  const uniform = (key: string) => gl.getUniformLocation(program, key);
  const [time, light, wire, size, pointer] = ["uTime", "uLight", "uWire", "uSize", "uPointer"].map(uniform);
  gl.uniform1f(uniform("uCount"), count);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (solid) gl.enable(gl.DEPTH_TEST);

  const wires = name === "globe" ? cage() : undefined;
  if (wires) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, wires, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  }

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const root = canvas.closest<HTMLElement>("[data-theme]");
  const aim = { x: 0, y: 0 };
  const eased = { x: 0, y: 0 };
  let frame = 0;
  let drawn = "";

  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    const scale = Math.min(devicePixelRatio, 2);
    const width = Math.round(canvas.clientWidth * scale);
    const height = Math.round(canvas.clientHeight * scale);
    const isLight = root?.dataset.theme === "light";
    const state = `${width} ${height} ${isLight}`;
    if (calm.matches && drawn === state) return;
    drawn = state;
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    eased.x += (aim.x - eased.x) * 0.05;
    eased.y += (aim.y - eased.y) * 0.05;
    gl.viewport(0, 0, width, height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(time!, calm.matches ? 4 : now / 1000);
    gl.uniform1f(light!, isLight ? 1 : 0);
    gl.uniform2f(size!, width, height);
    gl.uniform2f(pointer!, eased.x, eased.y);
    gl.uniform1f(wire!, 0);
    gl.disableVertexAttribArray(0);
    gl.drawArrays(gl.POINTS, 0, count);
    if (!wires) return;
    gl.uniform1f(wire!, 1);
    gl.enableVertexAttribArray(0);
    gl.drawArrays(gl.LINES, 0, wires.length / 3);
  };

  const follow = (event: PointerEvent) => {
    aim.x = (event.clientX / innerWidth) * 2 - 1;
    aim.y = (event.clientY / innerHeight) * 2 - 1;
  };
  // A scene off screen costs nothing.
  const visible = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry!.isIntersecting) frame = requestAnimationFrame(draw);
  });
  visible.observe(canvas);
  addEventListener("pointermove", follow, { passive: true });
  return () => {
    visible.disconnect();
    cancelAnimationFrame(frame);
    removeEventListener("pointermove", follow);
    gl.deleteProgram(program);
  };
}

export function Scene({ name }: { name: keyof typeof scenes }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => start(canvas.current!, name), [name]);
  return <canvas ref={canvas} className={`scene scene-${name}`} aria-hidden />;
}
