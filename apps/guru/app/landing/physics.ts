const step = 1 / 120;
const turn = Math.PI * 2;
const sparkColors = ["#1DA1F2", "#2563EB", "#10B981", "#FF5A36", "#FACC15"];

/** One semi-implicit Euler step of a damped spring. Returns the new position and velocity. */
export function spring(position: number, velocity: number, target: number, stiffness: number, damping: number, dt = step): [number, number] {
  const next = velocity + ((target - position) * stiffness - velocity * damping) * dt;
  return [position + next * dt, next];
}

/** Push away from the pointer. It is zero on top of a character, so that one stays clickable, and zero past the radius. */
export function repulsion(dx: number, dy: number, radius: number): [number, number] {
  const distance = Math.hypot(dx, dy);
  if (!distance || distance >= radius) return [0, 0];
  const force = Math.sin((distance / radius) * Math.PI) / distance;
  return [dx * force, dy * force];
}

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

const still = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, scale: 1, growth: 0, squash: 0, bounce: 0, wave: 0 };

function createBody(element: HTMLElement, index: number) {
  return {
    ...still,
    element,
    art: element.firstElementChild as HTMLElement,
    pupils: [...element.querySelectorAll<SVGGElement>("[data-pupil]")],
    eyes: [...element.querySelectorAll<SVGGElement>("[data-eye]")],
    arms: [...element.querySelectorAll<SVGPathElement>("[data-arm]")],
    depth: 0.5 + (index % 4) * 0.28,
    phase: index * 1.83,
    lookX: 0,
    lookY: 0,
    nextBlink: 1 + Math.random() * 3,
    mood: undefined as ReturnType<typeof setTimeout> | undefined,
    homeX: 0,
    homeY: 0,
    width: 1,
    rest: 0,
    unit: 1,
  };
}

type Body = ReturnType<typeof createBody>;

/** Animates every [data-actor] in root. React places the characters, and this only adds transforms on top. */
export function createPhysics(root: HTMLElement) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const listening = new AbortController();
  const { signal } = listening;
  const burst = root.querySelector<HTMLElement>("[data-burst]")!;
  const bodies = [...root.querySelectorAll<HTMLElement>("[data-actor]")].map(createBody);
  const pointer = { x: 0, y: 0, active: false, seenAt: -Infinity };
  const gaze = { x: 0, y: 0, until: 0 };
  let size = { width: 1, height: 1 };
  let drag: { body: Body; pointerId: number; startX: number; startY: number; gripX: number; gripY: number } | null = null;
  let moved = false;
  let paused = false;
  let visible = false;
  let frame = 0;
  let lastFrame = 0;
  let time = 0;
  let unspent = 0;

  function measure() {
    size = { width: root.offsetWidth, height: root.offsetHeight };
    for (const body of bodies) {
      const cluster = body.element.offsetParent as HTMLElement;
      body.homeX = cluster.offsetLeft + body.element.offsetLeft;
      body.homeY = cluster.offsetTop + body.element.offsetTop;
      body.width = body.element.offsetWidth;
      body.rest = Number(body.element.dataset.rest);
      body.unit = cluster.offsetWidth / 400;
    }
  }

  function settle(body: Body) {
    Object.assign(body, still);
    body.element.style.transform = "";
    body.art.style.transform = "";
  }

  function advance(body: Body) {
    const { phase, unit } = body;
    let x = Math.sin(time * 0.9 + phase) * 7 * unit;
    let y = Math.cos(time * 1.2 + phase * 1.3) * 10 * unit;
    let tilt = Math.sin(time * 0.75 + phase) * 4;
    let scale = 1;
    let [stiffness, damping] = [75, 8];
    if (drag?.body === body) {
      x = pointer.x - body.homeX - drag.gripX;
      y = pointer.y - body.homeY - drag.gripY;
      scale = 1.08;
      [stiffness, damping] = [420, 26];
    } else if (pointer.active) {
      const dx = body.homeX + body.x - pointer.x;
      const dy = body.homeY + body.y - pointer.y;
      const [pushX, pushY] = repulsion(dx, dy, body.width * 0.5 + 170 * unit);
      x += (pushX * 38 - clamp(pointer.x / size.width - 0.5, 0.5) * body.depth * 26) * unit;
      y += (pushY * 38 - clamp(pointer.y / size.height - 0.5, 0.5) * body.depth * 20) * unit;
      tilt += pushX * 13;
      if (Math.hypot(dx, dy) < body.width * 0.42) scale = 1.07;
    }
    [body.x, body.vx] = spring(body.x, body.vx, x, stiffness, damping);
    [body.y, body.vy] = spring(body.y, body.vy, y, stiffness, damping);
    [body.angle, body.spin] = spring(body.angle, body.spin, tilt + clamp(body.vx * 0.035, 24), 90, 8);
    [body.scale, body.growth] = spring(body.scale, body.growth, scale, 150, 14);
    [body.squash, body.bounce] = spring(body.squash, body.bounce, Math.sin(time * 2.1 + phase) * 0.014, 300, 9);
    body.wave *= Math.exp(-step * 1.5);
  }

  function draw(body: Body, dt: number) {
    const squash = clamp(body.squash, 0.32);
    body.element.style.transform = `translate3d(${body.x.toFixed(2)}px,${body.y.toFixed(2)}px,0)`;
    body.art.style.transform = `rotate(${body.angle.toFixed(2)}deg) scale(${(body.scale * (1 - squash * 0.8)).toFixed(4)},${(body.scale * (1 + squash)).toFixed(4)})`;
    if (body.pupils.length) drawFace(body, dt);
  }

  function drawFace(body: Body, dt: number) {
    const target = time - pointer.seenAt < 4 ? pointer : gaze;
    const dx = target.x - body.homeX - body.x;
    const dy = target.y - body.homeY - body.y;
    const reach = Math.min(1, Math.hypot(dx, dy) / (body.width * 0.6));
    const direction = Math.atan2(dy, dx) - ((body.rest + body.angle) * turn) / 360;
    const ease = 1 - Math.exp(-dt * 16);
    body.lookX += (Math.cos(direction) * 5.5 * reach - body.lookX) * ease;
    body.lookY += (Math.sin(direction) * 7 * reach - body.lookY) * ease;
    for (const pupil of body.pupils) pupil.setAttribute("transform", `translate(${body.lookX.toFixed(2)} ${body.lookY.toFixed(2)})`);

    const closing = (time - body.nextBlink) / 0.17;
    if (closing > 1) body.nextBlink = time + 1.8 + Math.random() * 3.6;
    const open = closing > 0 && closing < 1 ? 1 - Math.sin(closing * Math.PI) * 0.93 : 1;
    for (const eye of body.eyes) eye.setAttribute("transform", `scale(1 ${open.toFixed(3)})`);

    const swing = Math.sin(time * 1.7 + body.phase) * 7 + body.wave * Math.sin(time * 17) * 26;
    for (const arm of body.arms) arm.setAttribute("transform", `rotate(${(swing * Number(arm.dataset.arm)).toFixed(2)} ${arm.dataset.pivot})`);
  }

  function tick(now: number) {
    // A background tab or a long task must not launch the springs.
    const dt = Math.max(0, Math.min(0.05, (now - lastFrame) / 1000));
    lastFrame = now;
    time += dt;
    if (time > gaze.until) Object.assign(gaze, { x: Math.random() * size.width, y: Math.random() * size.height, until: time + 1.4 + Math.random() * 2 });
    for (unspent += dt; unspent >= step; unspent -= step) bodies.forEach(advance);
    for (const body of bodies) draw(body, dt);
    frame = requestAnimationFrame(tick);
  }

  function update() {
    const run = visible && !paused && !calm.matches;
    if (run && !frame) {
      lastFrame = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      pointer.active = false;
    }
    if (calm.matches) bodies.forEach(settle);
  }

  function sparkle(body: Body) {
    for (let index = 0; index < 12; index++) {
      const angle = (index / 12) * turn + Math.random() * 0.4;
      const reach = body.width * (0.55 + Math.random() * 0.4);
      const spark = document.createElement("i");
      spark.style.cssText = `left:${body.homeX + body.x}px;top:${body.homeY + body.y}px;background:${sparkColors[index % sparkColors.length]}`;
      burst.append(spark);
      const at = (distance: number, scale: number, drop = 0) =>
        `translate(${Math.cos(angle) * distance}px,${Math.sin(angle) * distance + drop}px) rotate(${distance}deg) scale(${scale})`;
      const flight = spark.animate(
        [
          { transform: at(body.width * 0.2, 0.2), opacity: 1 },
          { transform: at(reach, 1), opacity: 1, offset: 0.55 },
          { transform: at(reach * 1.15, 0, 26), opacity: 0 },
        ],
        { duration: 650 + Math.random() * 300, easing: "cubic-bezier(.15,.7,.3,1)", fill: "both" },
      );
      flight.onfinish = () => spark.remove();
    }
  }

  function delight(body: Body) {
    clearTimeout(body.mood);
    body.element.dataset.mood = "joy";
    body.mood = setTimeout(() => delete body.element.dataset.mood, 1500);
    if (!frame) return;
    body.bounce -= 7;
    body.vy -= 520 * body.unit;
    body.spin += Math.random() < 0.5 ? -130 : 130;
    body.wave = 1;
    sparkle(body);
  }

  const bodyAt = (event: Event) => {
    const actor = (event.target as Element).closest("[data-actor]");
    return bodies.find((body) => body.element === actor);
  };

  function track(event: PointerEvent) {
    const box = root.getBoundingClientRect();
    Object.assign(pointer, { x: event.clientX - box.left, y: event.clientY - box.top, active: true, seenAt: time });
  }

  window.addEventListener(
    "pointermove",
    (event) => {
      if (!frame) return;
      track(event);
      if (event.pointerId !== drag?.pointerId) return;
      if (Math.hypot(pointer.x - drag.startX, pointer.y - drag.startY) > 6) moved = true;
      // A dragged character stays inside the stage, so it cannot get lost or widen the page.
      pointer.x = Math.max(0, Math.min(size.width, pointer.x));
      pointer.y = Math.max(0, Math.min(size.height, pointer.y));
    },
    { passive: true, signal },
  );

  root.addEventListener(
    "pointerdown",
    (event) => {
      const body = bodyAt(event);
      moved = false;
      if (!body || event.button || !event.isPrimary || !frame) return;
      track(event);
      body.element.setPointerCapture(event.pointerId);
      body.element.dataset.dragging = "";
      drag = { body, pointerId: event.pointerId, startX: pointer.x, startY: pointer.y, gripX: pointer.x - body.homeX - body.x, gripY: pointer.y - body.homeY - body.y };
      body.bounce -= 2.5;
    },
    { signal },
  );

  root.addEventListener(
    "lostpointercapture",
    (event) => {
      if (event.pointerId !== drag?.pointerId) return;
      const { body } = drag;
      delete body.element.dataset.dragging;
      drag = null;
      if (moved) delight(body);
    },
    { signal },
  );

  root.addEventListener(
    "click",
    (event) => {
      const body = bodyAt(event);
      // Keyboard clicks have detail 0 and never follow a drag.
      if (body && (!moved || !event.detail)) delight(body);
    },
    { signal },
  );

  // A lifted finger is no longer a pointer. A mouse stays one until it leaves the page.
  for (const type of ["pointerup", "pointercancel"] as const) {
    window.addEventListener(type, (event) => event.pointerType !== "mouse" && (pointer.active = false), { signal });
  }
  document.documentElement.addEventListener("pointerleave", () => (pointer.active = false), { signal });
  calm.addEventListener("change", update, { signal });

  const resize = new ResizeObserver(measure);
  resize.observe(root);
  const sight = new IntersectionObserver((entries) => {
    visible = entries.at(-1)!.isIntersecting;
    update();
  });
  sight.observe(root);
  measure();

  return {
    setPaused(value: boolean) {
      paused = value;
      update();
    },
    /** Call after React moved the characters. They stay where they are on screen and spring to the new place. */
    rehome() {
      const before = bodies.map(({ homeX, homeY, width, rest }) => ({ homeX, homeY, width, rest }));
      measure();
      bodies.forEach((body, index) => {
        if (!frame) return settle(body);
        const old = before[index]!;
        body.x += old.homeX - body.homeX;
        body.y += old.homeY - body.homeY;
        body.angle += old.rest - body.rest;
        body.scale *= old.width / body.width;
        body.vy -= 260 * body.unit;
        body.bounce -= 2.4;
        draw(body, 0);
      });
    },
    destroy() {
      listening.abort();
      cancelAnimationFrame(frame);
      resize.disconnect();
      sight.disconnect();
      for (const body of bodies) clearTimeout(body.mood);
      burst.replaceChildren();
    },
  };
}
