// Makes a smooth frosted glass version of a photo for the big word on the home page.
// For every pixel we read the photo at 32 slightly random spots nearby and mix them.
// That randomness is the frost. frost(photo, width, height, light) gives back the address of the finished picture.
(() => {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: false, preserveDrawingBuffer: true });
  if (!gl) return; // the word keeps its clear photo
  const shader = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, "attribute vec2 p; void main() { gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }"));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform sampler2D photo;
    uniform vec2 size;
    uniform float shape, sharp, unit, light;
    float random(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float cloud(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(random(i), random(i + vec2(1, 0)), f.x), mix(random(i + vec2(0, 1)), random(i + vec2(1, 1)), f.x), f.y);
    }
    vec3 look(vec2 p) {   // the photo fills the word, like background-size: cover
      vec2 uv = p / size, shown = vec2(1.0);
      float mine = size.x / size.y;
      if (mine > shape) shown.y = shape / mine; else shown.x = mine / shape;
      return texture2D(photo, clamp(uv * shown + (1.0 - shown) * 0.5, 0.0, 1.0)).rgb;
    }
    void main() {
      vec2 p = vec2(gl_FragCoord.x, size.y * sharp - gl_FragCoord.y) / sharp;
            float ice = cloud(p / 10.0) * 0.6 + cloud(p / 3.0) * 0.4;
      vec3 colour = vec3(0.0);
      for (int i = 0; i < 32; i++) {
        float n = float(i);
        float turn = random(p + n * 1.7) * 6.2832, far = sqrt(random(p.yx + n * 3.1)) * (20.0 + ice * 22.0) * unit;
        colour += look(p + vec2(cos(turn), sin(turn)) * far);
      }
      colour /= 32.0;
      colour = mix(vec3(dot(colour, vec3(0.3, 0.6, 0.1))), colour, 1.5);
      colour = mix(colour * 0.86 + 0.2, colour * 0.58, light);
      colour += (ice - 0.5) * 0.09 + (random(p * 1.3) - 0.5) * 0.08;
      gl_FragColor = vec4(clamp(colour, mix(0.30, 0.0, light), mix(1.0, 0.60, light)), 1.0);
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner); gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(["size", "shape", "sharp", "unit", "light"].map((n) => [n, gl.getUniformLocation(program, n)]));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);

  const made = {};
  window.frost = (src, width, height, light) => made[[src, width, height, light]] ??= (async () => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const sharp = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * sharp); canvas.height = Math.round(height * sharp);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.uniform2f(at.size, width, height); gl.uniform1f(at.shape, image.naturalWidth / image.naturalHeight);
    gl.uniform1f(at.sharp, sharp); gl.uniform1f(at.light, light ? 1 : 0);
    gl.uniform1f(at.unit, Math.max(0.4, Math.min(1, width / 1300))); // less blur on a small word
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // Copy it before the next photo is drawn on the same canvas.
    const copy = document.createElement("canvas");
    copy.width = canvas.width; copy.height = canvas.height;
    copy.getContext("2d").drawImage(canvas, 0, 0);
    const file = await new Promise((done) => copy.toBlob(done, "image/webp", 0.92));
    const address = URL.createObjectURL(file);
    const check = new Image(); check.src = address; await check.decode();
    return address;
  })();
})();
