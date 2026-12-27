// Photos ripple under the mouse. One small WebGL program is shared by every photo:
// for each pixel it works out how far the mouse is, then reads the photo from a slightly different place.
(() => {
  const photos = document.querySelectorAll(".trip-hero-photo img, .next-trip img");
  if (!photos.length || !matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { premultipliedAlpha: false });
  if (!gl) return;

  const shader = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, "attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }"));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    varying vec2 v;
    uniform sampler2D photo;
    uniform vec2 mouse, speed, size, shown, start;
    uniform float power, time;
    void main() {
      vec2 away = (v - mouse) * vec2(size.x / size.y, 1.0);
      float d = length(away);
      float near = exp(-d * d * 9.0);                            // 1 under the mouse, 0 far away
      float wave = sin(d * 34.0 - time * 5.0) * exp(-d * 8.0);    // rings that spread out
      vec2 push = -away * near * 0.22 + normalize(away + 0.0001) * wave * 0.007 - speed * near;
      push *= power;
      vec2 split = push * 0.22;                                  // red and blue move a little more or less than green
      vec2 at = v + push;
      gl_FragColor = vec4(
        texture2D(photo, start + clamp(at + split, 0.0, 1.0) * shown).r,
        texture2D(photo, start + clamp(at, 0.0, 1.0) * shown).g,
        texture2D(photo, start + clamp(at - split, 0.0, 1.0) * shown).b, 1.0);
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, "p");
  gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
  const u = (name) => gl.getUniformLocation(program, name);
  const at = { mouse: u("mouse"), speed: u("speed"), size: u("size"), shown: u("shown"), start: u("start"), power: u("power"), time: u("time") };
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);

  let photo = null, inside = false, power = 0, frame = 0;
  let target = [0.5, 0.5], mouse = [0.5, 0.5], speed = [0, 0];

  const show = (image) => {
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image); } catch { return false; }
    photo = image;
    // Copy the photo's own crop (object-fit: cover), so nothing jumps when the canvas goes on top.
    const w = image.offsetWidth, h = image.offsetHeight, sharp = Math.min(devicePixelRatio || 1, 1.25, 1500 / w);
    canvas.width = w * sharp; canvas.height = h * sharp;
    gl.viewport(0, 0, canvas.width, canvas.height);
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    const shown = [w / (image.naturalWidth * scale), h / (image.naturalHeight * scale)];
    const [px, py] = getComputedStyle(image).objectPosition.split(" ").map((n) => parseFloat(n) / 100);
    gl.uniform2f(at.size, w, h); gl.uniform2fv(at.shown, shown);
    gl.uniform2f(at.start, (1 - shown[0]) * px, (1 - shown[1]) * py);
    draw(0);
    image.after(canvas);
    return true;
  };
  const draw = (now) => {
    gl.uniform2fv(at.mouse, mouse); gl.uniform2fv(at.speed, speed);
    gl.uniform1f(at.power, power); gl.uniform1f(at.time, now / 1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const loop = (now) => {
    power += ((inside ? 1 : 0) - power) * 0.07;
    const step = [(target[0] - mouse[0]) * 0.12, (target[1] - mouse[1]) * 0.12];
    mouse = [mouse[0] + step[0], mouse[1] + step[1]];
    speed = speed.map((s, i) => s * 0.86 + step[i] * 0.35);
    draw(now);
    if (!inside && power < 0.01) { canvas.remove(); photo = null; frame = 0; return; }
    frame = requestAnimationFrame(loop);
  };

  // Never repaint a full-size WebGL texture behind a scrolling page.
  const rest = () => {
    if (!photo) return;
    cancelAnimationFrame(frame);
    frame = 0; power = 0; inside = false; photo = null;
    canvas.remove();
  };
  addEventListener("scroll", rest, { passive: true });
  addEventListener("resize", rest);
  document.addEventListener("visibilitychange", rest);
  photos.forEach((image) => {
    const area = image.closest("a, .trip-hero-photo");
    const point = (event) => {
      const box = image.getBoundingClientRect();
      return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
    };
    area.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || !image.complete || !image.naturalWidth) return;
      target = point(event);
      if (photo !== image) { power = 0; mouse = target; speed = [0, 0]; if (!show(image)) return; }
      inside = true;
      if (!frame) frame = requestAnimationFrame(loop);
    });
    area.addEventListener("pointerleave", () => { if (photo === image) inside = false; });
  });
})();
