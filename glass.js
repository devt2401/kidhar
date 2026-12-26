// The sheet of frosted, ribbed glass at the top of the home page, with the chosen country behind it.
// For every pixel: ribs bend the photo sideways, then we read it at 14 slightly random spots and mix them.
// That randomness is the frost. Where the mouse has just been the frost is wiped off, and it freezes over again.
(() => {
  const glass = document.querySelector("[data-glass]");
  if (!glass) return;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { alpha: false });
  if (!gl) return; // the plain CSS blur underneath stays
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const shader = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, "attribute vec2 p; void main() { gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }"));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform sampler2D before, after;
    uniform vec2 size, ratio;      // glass size in pixels, and the shape of each photo
    uniform float sharp, change, light;
    uniform vec3 wiped[20];        // where the mouse has been: x, y and how fresh it is
    float random(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float cloud(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(random(i), random(i + vec2(1, 0)), f.x), mix(random(i + vec2(0, 1)), random(i + vec2(1, 1)), f.x), f.y);
    }
    vec3 look(sampler2D photo, vec2 p, float shape) {   // the photo fills the glass, like object-fit: cover
      vec2 uv = p / size, shown = vec2(1.0);
      float mine = size.x / size.y;
      if (mine > shape) shown.y = shape / mine; else shown.x = mine / shape;
      return texture2D(photo, clamp(uv * shown + (1.0 - shown) * vec2(0.5, 0.42), 0.0, 1.0)).rgb;
    }
    void main() {
      vec2 p = vec2(gl_FragCoord.x, size.y * sharp - gl_FragCoord.y) / sharp;
      float ice = cloud(p / 9.0) * 0.6 + cloud(p / 3.0) * 0.4;
      float clear = 0.0;
      for (int i = 0; i < 20; i++) {
        float d = length(p - wiped[i].xy) + (ice - 0.5) * 34.0;
        clear = max(clear, wiped[i].z * (1.0 - smoothstep(26.0, 58.0, d)));
      }
      float frost = 1.0 - clear * 0.94;
      float rib = fract(p.x / 26.0) - 0.5;
      vec2 at = p + vec2(sin(rib * 3.1416) * 44.0 * frost, 0.0);
      float swap = smoothstep(0.0, 0.28, change * 1.28 - floor(p.x / 26.0) * 26.0 / size.x);
      vec3 colour = vec3(0.0);
      for (int i = 0; i < 14; i++) {
        float n = float(i);
        float turn = random(p + n * 1.7) * 6.2832, far = sqrt(random(p.yx + n * 3.1)) * (22.0 + ice * 16.0) * frost;
        vec2 spot = at + vec2(cos(turn), sin(turn)) * far;
        colour += mix(look(before, spot, ratio.x), look(after, spot, ratio.y), swap);
      }
      colour /= 14.0;
      colour = mix(vec3(dot(colour, vec3(0.3, 0.6, 0.1))), colour, 1.35);   // a little more colour
      colour = mix(mix(colour, vec3(0.027, 0.027, 0.043), 0.56), mix(colour, vec3(1.0), 0.66), light);
      float shine = smoothstep(0.30, 0.5, rib) * 0.11 - smoothstep(-0.34, -0.5, rib) * 0.10;
      colour += (shine + (ice - 0.5) * 0.07 + (random(p * 1.3) - 0.5) * 0.06) * frost;
      // Keep the words readable whatever the photo is.
      colour = mix(min(colour, vec3(0.43)), max(colour, vec3(0.62)), light);
      gl_FragColor = vec4(colour, 1.0);
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner); gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(["before", "after", "size", "ratio", "sharp", "change", "light", "wiped"].map((n) => [n, gl.getUniformLocation(program, n)]));

  const makePhoto = (image) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    return { texture, shape: image.naturalWidth / image.naturalHeight };
  };
  const photos = {};
  const load = (src) => photos[src] ??= new Promise((done, fail) => {
    const image = new Image();
    image.onload = () => { try { done(makePhoto(image)); } catch (error) { fail(error); } };
    image.onerror = fail;
    image.src = src;
  });

  let before = null, after = null, changedAt = 0, running = false, trail = [], width = 0, height = 0;
  const draw = (now) => {
    const change = calm ? 1 : Math.min(1, (now - changedAt) / 900);
    trail = trail.filter((dot) => now - dot[2] < 2600);
    const wiped = new Float32Array(60);
    trail.slice(-20).forEach(([x, y, t], i) => wiped.set([x, y, Math.min(1, (2600 - (now - t)) / 1500)], i * 3));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, before.texture);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, after.texture);
    gl.uniform1i(at.before, 0); gl.uniform1i(at.after, 1);
    gl.uniform2f(at.size, width, height); gl.uniform2f(at.ratio, before.shape, after.shape);
    gl.uniform1f(at.sharp, canvas.width / width); gl.uniform1f(at.change, change);
    gl.uniform1f(at.light, document.documentElement.dataset.theme === "light" ? 1 : 0);
    gl.uniform3fv(at.wiped, wiped);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return change < 1 || trail.length > 0;
  };
  // Draw only while something moves. Still glass costs nothing.
  const loop = (now) => { running = draw(now); if (running) requestAnimationFrame(loop); };
  const wake = () => { if (after && !running) { running = true; requestAnimationFrame(loop); } };

  let wanted = "";
  const show = (src) => {
    wanted = src;
    load(src).then((photo) => {
      if (wanted !== src) return;
      before = after ?? photo; after = photo; changedAt = performance.now();
      if (!canvas.isConnected) { glass.querySelector(".glass-photo").append(canvas); }
      wake();
    }).catch(() => canvas.remove());
  };
  new ResizeObserver(() => {
    const sharp = Math.min(devicePixelRatio || 1, 1.5);
    width = glass.clientWidth; height = glass.clientHeight;
    canvas.width = Math.round(width * sharp); canvas.height = Math.round(height * sharp);
    gl.viewport(0, 0, canvas.width, canvas.height);
    wake();
  }).observe(glass);

  const picks = [...document.querySelectorAll("[data-pick]")];
  document.addEventListener("trippick", (event) => show(picks[event.detail].dataset.photo));
  document.addEventListener("themechange", wake);
  if (!calm) addEventListener("pointermove", (event) => {
    const box = glass.getBoundingClientRect();
    const x = event.clientX - box.left, y = event.clientY - box.top, last = trail.at(-1);
    if (y > height + 20 || (last && Math.hypot(x - last[0], y - last[1]) < 16)) return;
    trail.push([x, y, performance.now()]);
    if (trail.length > 20) trail.shift();
    wake();
  }, { passive: true });
  show(glass.dataset.glass);
})();
