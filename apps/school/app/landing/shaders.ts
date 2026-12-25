/** Every scene places its points from gl_VertexID, so only the globe's wires need a buffer. */
const prelude = `#version 300 es
precision highp float;
in vec3 aWire;
uniform float uTime, uLight, uWire, uCount;
uniform vec2 uSize, uPointer;
out vec3 vColor;
out float vGlow, vAlpha;
const float PI = 3.14159265;
const vec3 SUN = vec3(-.3, .6, .74);

/** PCG. A sine hash repeats visibly at these point counts. */
float hash(float n) {
  uint x = uint(n * 16.) * 747796405u + 2891336453u;
  x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u;
  return float((x >> 22u) ^ x) / 4294967295.;
}

/** The camera sits at the origin and looks down -z. Radius is in world units. */
void place(vec3 p, float focal, float radius) {
  float w = -p.z;
  gl_Position = vec4(p.x * focal * uSize.y / uSize.x, p.y * focal, w - .1, w);
  gl_PointSize = max(radius * focal * uSize.y / w, 1.5);
}

vec3 onSphere(float i, float count) {
  // The golden angle in turns, split so large indices keep their precision.
  float y = 1. - 2. * (i + .5) / count, a = 2. * PI * fract(floor(i / 1000.) * .966011 + mod(i, 1000.) * .381966011);
  return vec3(cos(a) * sqrt(1. - y * y), y, sin(a) * sqrt(1. - y * y));
}

vec3 turn(vec3 p, float a) { return vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a)); }
vec3 tip(vec3 p, float a) { return vec3(p.x, p.y * cos(a) - p.z * sin(a), p.z * cos(a) + p.y * sin(a)); }
`;

export const fragment = `#version 300 es
precision highp float;
uniform float uWire;
in vec3 vColor;
in float vGlow, vAlpha;
out vec4 color;
void main() {
  if (uWire > .5) { color = vec4(vColor, vAlpha); return; }
  vec2 c = gl_PointCoord * 2. - 1.;
  float r = dot(c, c);
  if (r > 1.) discard;
  float lit = max(dot(vec3(c.x, -c.y, sqrt(1. - r)), vec3(-.3, .6, .74)), 0.);
  color = vec4(vColor * (.4 + .8 * lit) + vec3(.35, .7, 1.) * vGlow * (.35 + .65 * lit), vAlpha);
}`;

/** A sheet of beads draped over a mountain. */
export const cloth = `${prelude}
float ridge(vec2 q) {
  float r = length(q);
  return pow(1. - abs(sin(atan(q.y, q.x) * 4.5 + .5 * sin(r * .9) + .9)), 1.6);
}

float height(vec2 q) {
  float r = length(q), a = atan(q.y, q.x);
  float slope = 4.8 * exp(-pow(r * .25, 1.2));
  float folds = .7 * ridge(q) + .1 * sin(a * 9. - r * 1.1);
  float crater = 1.15 * exp(-pow(r / .62, 4.));
  float summit = .5 * exp(-5. * dot(q - vec2(.6, -.45), q - vec2(.6, -.45))) + .2 * exp(-5. * dot(q - vec2(-.6, -.2), q - vec2(-.6, -.2)));
  return slope + folds * smoothstep(.3, 1.8, r) * exp(-r * .2) - crater + summit + .035 * sin(r * 2.2 - uTime * .9);
}

void main() {
  float columns = 460., i = float(gl_VertexID), row = floor(i / columns);
  vec2 q = vec2((mod(i, columns) + .5 * mod(row, 2.)) / columns - .5, row / floor(uCount / columns) - .62) * vec2(20., 9.);
  q += (vec2(hash(i), hash(i + 7.)) - .5) * .018;
  float e = .04, h = height(q);
  vec3 normal = normalize(vec3(height(q - vec2(e, 0)) - height(q + vec2(e, 0)), 2. * e, height(q - vec2(0, e)) - height(q + vec2(0, e))));
  float narrow = clamp(uSize.x / uSize.y / 1.5, .36, 1.);
  vec3 p = tip(turn(vec3(q.x + .25, h - 2.3, q.y), uPointer.x * .08), .1 + uPointer.y * .03);
  place(p - vec3(0, mix(.75, 0., narrow), 7.6), 1.75 * narrow, .0155);
  float lit = max(dot(normal, SUN), 0.), rim = length(q - vec2(.05, -.1));
  vColor = mix(mix(vec3(.001, .012, .06), vec3(.015, .12, .46), lit * lit), mix(vec3(.05, .16, .55), vec3(.3, .52, 1.), lit), uLight);
  vColor *= .55 + .9 * ridge(q);
  vGlow = 1.6 * exp(-pow((rim - .55) / .1, 2.)) * pow(hash(i + 3.), 3.) * (.75 + .45 * sin(uTime * 1.5 + i));
  vAlpha = smoothstep(-13., -8., p.z - 7.6);
}`;

/** A dotted globe inside a wire cage that a slow sweep lights up. */
export const globe = `${prelude}
void main() {
  float i = float(gl_VertexID), t = uTime * .25 + uPointer.x * .5;
  vec3 q = uWire > .5 ? aWire * .9 : onSphere(i, uCount) * .58;
  vec3 p = tip(turn(q, uWire > .5 ? -t * .6 : t), .35 + uPointer.y * .2);
  place(p - vec3(0, 0, 4.), 4., .0022 + .0022 * hash(i));
  float front = smoothstep(-.9, .9, p.z / length(q)), sweep = smoothstep(.1, 1., dot(normalize(p), normalize(vec3(cos(uTime * .4), .7, sin(uTime * .4) + .5))));
  if (uWire > .5) {
    vColor = mix(vec3(.12, .2, 1.), vec3(.15, .35, .92), uLight);
    vAlpha = sweep * (.15 + .7 * front);
  } else {
    vColor = mix(vec3(1.), vec3(.1, .25, .7), uLight) * 1.1;
    vAlpha = front * (.1 + .9 * smoothstep(.45, .95, .5 + .5 * sin(q.y * 9. + q.x * 5. - uTime * .8) * hash(i)));
  }
  vGlow = 0.;
}`;

/** The top of a huge ball of beads, with bands of light passing over it. */
export const dome = `${prelude}
void main() {
  float i = float(gl_VertexID);
  vec3 loose = vec3(hash(i), hash(i + 1.7), hash(i + 3.1)) - .5;
  vec3 n = tip(turn(normalize(onSphere(i, uCount) + loose * .014), uTime * .03 + uPointer.x * .04), .5);
  float narrow = clamp(uSize.x / uSize.y / 1.5, .5, 1.);
  vec3 p = n + vec3(0, -1.01 - (1. - narrow) * .2, -2.2);
  float size = .0014 + .0028 * hash(i + 5.);
  place(p, 3.93 * narrow, size);
  if (dot(n, -p) < 0.) gl_Position = vec4(2., 2., 2., 1.);
  float lit = max(dot(n, SUN), 0.);
  float wave = sin(n.x * 5. + uTime * .35) * .06 + sin(n.x * 11. - uTime * .2) * .03;
  float band = exp(-pow((n.y - .72 - wave) / .025, 2.)) + exp(-pow((n.y - .87 - wave * .5) / .012, 2.));
  vGlow = band * step(.72, hash(i + 9.)) * smoothstep(-.2, .7, sin(n.x * 4. - uTime * .3)) * 1.3;
  vColor = mix(mix(vec3(.002, .015, .08), vec3(.02, .12, .5), lit * lit) + vec3(0, .1, .5) * vGlow, mix(vec3(.1, .25, .75), vec3(.4, .6, 1.), lit), uLight);
  vAlpha = 1.;
}`;
