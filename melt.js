// Draws the opening photo with WebGL. It runs in a worker, so it can never hold up the page.
// The photo melts into the next country, and its near and far parts shift a little with the mouse.
// photos/depth holds what is near and far in each photo.
let canvas, gl, spot, box, now = null, next = null, t = 0, side = 1, deep = 0, look = [0, 0], aim = [0, 0], frame = 0, last = 0, rush = false;

function setUp() {
  gl = canvas.getContext("webgl", { alpha: false, antialias: false, failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const program = gl.createProgram();
  const shader = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); };
  shader(gl.VERTEX_SHADER, "attribute vec2 p; varying vec2 uv; void main() { uv = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }");
  shader(gl.FRAGMENT_SHADER, `precision highp float;
  varying vec2 uv; uniform sampler2D a, b, nearA, nearB; uniform vec2 fitA, fitB, look; uniform float t, side, deep;
  float dot2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dot2(i), dot2(i + vec2(1, 0)), f.x), mix(dot2(i + vec2(0, 1)), dot2(i + 1.), f.x), f.y); }
  vec3 photo(sampler2D tex, sampler2D near, vec2 fit, vec2 q) {
    q = (q - .5) * fit * (1. - .035 * deep) + .5;
    return texture2D(tex, q - look * (texture2D(near, q).r - .35) * .022 * deep).rgb;
  }
  void main() {
    float n = noise(uv * 3.2 + t * 1.5), m = noise(uv * 6.5 - t * 2. + 9.);
    float x = side > 0. ? 1. - uv.x : uv.x;
    float front = t * 1.9 - .45, d = front - (x + (n - .5) * .55 + (m - .5) * .18);
    float mixed = smoothstep(-.03, .05, d), wave = exp(-d * d * 14.) * step(.001, t);
    vec2 push = vec2(n - .5, m - .5) * wave * .34;
    gl_FragColor = vec4(mix(photo(a, nearA, fitA, uv + push), photo(b, nearB, fitB, uv - push * .7), mixed), 1.);
  }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  spot = Object.fromEntries(["a", "b", "nearA", "nearB", "fitA", "fitB", "look", "t", "side", "deep"].map((name) => [name, gl.getUniformLocation(program, name)]));
  ["a", "b", "nearA", "nearB"].forEach((name, i) => gl.uniform1i(spot[name], i));
  return true;
}

function texture(source) {
  const made = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
  [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]].forEach(([key, value]) => gl.texParameteri(gl.TEXTURE_2D, key, value));
  return made;
}

async function load(urls) {
  const [photo, near] = await Promise.all(urls.map(async (url) => createImageBitmap(await (await fetch(url)).blob())));
  return { photo: texture(photo), near: texture(near), shape: photo.width / photo.height };
}

function draw() {
  const size = [Math.round(box.width * box.sharp), Math.round(box.height * box.sharp)];
  if (canvas.width !== size[0] || canvas.height !== size[1]) { [canvas.width, canvas.height] = size; gl.viewport(0, 0, ...size); }
  const wide = box.width / box.height, fit = (shape) => wide > shape ? [1, shape / wide] : [wide / shape, 1];
  const b = next || now;
  [now.photo, b.photo, now.near, b.near].forEach((tex, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex); });
  gl.uniform2fv(spot.fitA, fit(now.shape));
  gl.uniform2fv(spot.fitB, fit(b.shape));
  gl.uniform2fv(spot.look, look);
  gl.uniform1f(spot.t, next ? t : 0);
  gl.uniform1f(spot.side, side);
  gl.uniform1f(spot.deep, deep);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function step(time) {
  frame = 0;
  const gone = Math.max(0, Math.min(50, time - last));
  last = time;
  if (next) {
    t = Math.min(1, t + gone / (rush ? 350 : 1300));
    if (t === 1) { gl.deleteTexture(now.photo); gl.deleteTexture(now.near); now = next; next = null; rush = false; postMessage("done"); }
  }
  const pull = 1 - Math.exp(-gone / 140);
  deep += (1 - deep) * pull;
  look = look.map((v, i) => v + (aim[i] - v) * pull);
  draw();
  if (next || 1 - deep > .002 || look.some((v, i) => Math.abs(aim[i] - v) > .002)) go();
}
function go() { if (!frame && now) { last = Math.max(last, performance.now() - 16); frame = requestAnimationFrame(step); } }

onmessage = async ({ data }) => {
  try {
    if (data.box) box = data.box;
    if (data.canvas) {
      canvas = data.canvas;
      if (!setUp()) return postMessage("none");
      canvas.addEventListener("webglcontextlost", () => postMessage("none"));
      now = await load(data.photo);
      draw();
      postMessage("ready");
    }
    if (data.look) aim = data.look;
    if (data.hurry) rush = !!next;
    if (data.melt) { const loaded = await load(data.melt); next = loaded; t = 0; side = data.side; }
    go();
  } catch { postMessage("none"); }
};
