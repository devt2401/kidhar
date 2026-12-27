// The globe on the home page: a few thousand dots, drawn on a canvas.
// Every dot is a place on Earth. To draw it we turn longitude and latitude into x, y and z on a ball.
(() => {
  const canvas = document.querySelector("[data-globe]");
  const picks = [...document.querySelectorAll("[data-pick]")];
  if (!canvas || !window.GLOBE_DOTS) return;
  const pen = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rad = Math.PI / 180;
  const ball = (lng, lat) => [Math.cos(lat * rad) * Math.sin(lng * rad), Math.sin(lat * rad), Math.cos(lat * rad) * Math.cos(lng * rad)];

  const dots = [];
  for (let i = 0; i < GLOBE_DOTS.length; i += 3) {
    dots.push({ at: ball(GLOBE_DOTS[i] / 10, GLOBE_DOTS[i + 1] / 10), trip: GLOBE_DOTS[i + 2], far: 1.2 + Math.random() * 2.2, late: Math.random() * 0.45, px: 0, py: 0 });
  }

  // A flight path is the shortest line over the ball, lifted in the middle.
  const home = ball(72.88, 19.08);
  const paths = picks.map((pick) => {
    const end = ball(+pick.dataset.lng, +pick.dataset.lat);
    const angle = Math.acos(home[0] * end[0] + home[1] * end[1] + home[2] * end[2]);
    return Array.from({ length: 61 }, (_, i) => {
      const t = i / 60, a = Math.sin((1 - t) * angle) / Math.sin(angle), b = Math.sin(t * angle) / Math.sin(angle);
      const lift = 1 + Math.sin(t * Math.PI) * angle * 0.16;
      return home.map((v, k) => (v * a + end[k] * b) * lift);
    });
  });

  let width = 0, height = 0, cx = 0, cy = 0, size = 0;
  let chosen = 0, turn = 0, tilt = 0, turnTo = 0, tiltTo = 0, pickedAt = 0;
  let ink = "#fff", hues = [];
  let odd = false, mouse = null, drag = null, running = false, seen = true;
  const began = performance.now();

  const colours = () => {
    ink = getComputedStyle(canvas).color;
    hues = picks.map((pick) => getComputedStyle(pick).getPropertyValue("--vivid"));
  };
  const measure = () => {
    const box = canvas.getBoundingClientRect();
    const sharp = Math.min(devicePixelRatio || 1, 1.5);
    width = box.width; height = box.height;
    canvas.width = width * sharp; canvas.height = height * sharp;
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    if (innerWidth > 860) { size = Math.min(height * 0.32, width * 0.24); cx = width * 0.74; cy = height * 0.84; }
    else if (innerWidth > 640) { size = width * 0.29; cx = width * 0.79; cy = height - size - 52; }
    else { size = Math.min(width * 0.43, 260); cx = width / 2; cy = height - size - 40; }
  };
  // Turn the ball until the middle of the flight path faces you.
  const face = () => {
    const [x, y, z] = paths[chosen][36];
    const to = -Math.atan2(x, z);
    turnTo = to + Math.round((turnTo - to) / (2 * Math.PI)) * 2 * Math.PI;
    tiltTo = Math.max(-0.5, Math.min(0.6, Math.atan2(y, Math.hypot(x, z)) * 0.75));
    pickedAt = performance.now();
  };

  let cosTurn = 1, sinTurn = 0, cosTilt = 1, sinTilt = 0; // worked out once per picture, not once per dot
  const place = ([x, y, z]) => {
    const x1 = x * cosTurn + z * sinTurn, z1 = z * cosTurn - x * sinTurn;
    return [cx + x1 * size, cy - (y * cosTilt - z1 * sinTilt) * size, z1 * cosTilt + y * sinTilt];
  };
  // One round dot drawn once for each colour, then stamped wherever it is needed. Much faster than drawing circles.
  const stamps = {};
  const stamp = (colour) => stamps[colour] ??= (() => {
    const dot = document.createElement("canvas");
    dot.width = dot.height = 16;
    const p = dot.getContext("2d");
    p.fillStyle = colour; p.arc(8, 8, 7.5, 0, 7); p.fill();
    return dot;
  })();

  const draw = (now) => {
    pen.clearRect(0, 0, width, height);
    cosTurn = Math.cos(turn); sinTurn = Math.sin(turn); cosTilt = Math.cos(tilt); sinTilt = Math.sin(tilt);
    const age = calm ? 9 : (now - began) / 1500;
    const layers = {};
    for (const dot of dots) {
      let [x, y, z] = place(dot.at);
      // The dots fly in and settle when the page opens.
      const t = Math.min(1, Math.max(0, age - dot.late));
      const out = (1 - t) ** 3 * dot.far;
      if (out > 0.001) { x += (x - cx) * out; y += (y - cy) * out; }
      // They also step aside for the mouse.
      let ox = 0, oy = 0;
      if (mouse && z > 0) {
        const dx = x - mouse[0], dy = y - mouse[1], away = Math.hypot(dx, dy);
        if (away < 80 && away > 0.1) { const push = (1 - away / 80) ** 2 * 26; ox = dx / away * push; oy = dy / away * push; }
      }
      dot.px += (ox - dot.px) * 0.16; dot.py += (oy - dot.py) * 0.16;
      const mine = dot.trip === chosen + 1;
      const key = z < 0 ? "back" : dot.trip ? (mine ? "mine" : "trip" + dot.trip) : "land" + Math.min(3, Math.floor(z * 4));
      (layers[key] ??= []).push(x + dot.px, y + dot.py, z);
    }
    for (const [key, list] of Object.entries(layers)) {
      const trip = key.startsWith("trip") ? +key.slice(4) - 1 : -1;
      pen.fillStyle = key === "mine" ? hues[chosen] : trip >= 0 ? hues[trip] : ink;
      pen.globalAlpha = key === "mine" ? 1 : trip >= 0 ? 0.75 : key === "back" ? 0.1 : 0.34 + 0.16 * +key.slice(4);
      const r = size / 330 * (key === "mine" ? 2.1 : key === "back" ? 1.1 : trip >= 0 ? 1.4 : 1.75);
      // Dots on the far side are so faint that plain squares do, and they draw much faster.
      if (key === "back") { for (let i = 0; i < list.length; i += 3) pen.fillRect(list[i] - 1, list[i + 1] - 1, 2, 2); continue; }
      const dot = stamp(pen.fillStyle);
      for (let i = 0; i < list.length; i += 3) pen.drawImage(dot, list[i] - r, list[i + 1] - r, r * 2, r * 2);
    }
    if (age < 1) return;

    // Flight paths: the chosen one draws itself, then a dot flies along it.
    const since = calm ? 9 : (now - pickedAt) / 1100;
    paths.forEach((path, i) => {
      const mine = i === chosen;
      const upTo = mine ? Math.min(60, Math.floor(since * 60)) : 60;
      pen.strokeStyle = hues[i]; pen.lineWidth = 2; pen.lineCap = "round";
      pen.setLineDash([0.1, 6]); pen.lineDashOffset = calm ? 0 : -now / 180;
      pen.globalAlpha = mine ? 1 : 0.28;
      pen.beginPath();
      let on = false;
      for (let k = 0; k <= upTo; k++) {
        const [x, y, z] = place(path[k]);
        if (z < -0.05) { on = false; continue; }
        on ? pen.lineTo(x, y) : pen.moveTo(x, y); on = true;
      }
      pen.stroke(); pen.setLineDash([]);
      if (!mine) return;
      pen.globalAlpha = 1;
      const mark = (point, r) => { const [x, y, z] = place(point); if (z > 0) { pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); } return [x, y, z]; };
      pen.fillStyle = ink; const [hx, hy, hz] = mark(path[0], 4);
      pen.font = '600 15px "Instrument Sans", sans-serif';
      if (hz > 0) pen.fillText("Mumbai", hx + 11, hy + 5);
      if (since > 1) {
        pen.fillStyle = hues[i]; const [x, y, z] = mark(path[60], 6);
        pen.fillStyle = ink; if (z > 0) { const right = x > hx; pen.textAlign = right ? "left" : "right"; pen.fillText(picks[i].dataset.city, x + (right ? 13 : -13), y + (right ? 22 : 5)); pen.textAlign = "left"; }
        if (!calm) mark(path[Math.floor(((now - pickedAt) / 40) % 61)], 4.5);
      }
    });
    pen.globalAlpha = 1;
  };

  // Keep the last globe frame on screen while the page moves.
  let scrolling = false, resume;
  addEventListener("scroll", () => {
    if (!seen || calm) return;
    scrolling = true;
    clearTimeout(resume);
    resume = setTimeout(() => { scrolling = false; if (seen) wake(); }, 120);
  }, { passive: true });
  const loop = (now) => {
    if (!seen || scrolling || document.hidden) { running = false; return; }
    turn += (turnTo - turn) * 0.045; tilt += (tiltTo - tilt) * 0.045;
    if (!drag) turnTo += Math.cos(now / 4200) * 0.00035;
    // When nothing is moving much, every second picture is enough.
    odd = !odd;
    const busy = mouse || drag !== null || Math.abs(turnTo - turn) > 0.01 || now - began < 3000;
    if (busy || odd) draw(now);
    requestAnimationFrame(loop);
  };
  const wake = () => {
    if (calm) { turn = turnTo; tilt = tiltTo; draw(performance.now()); }
    else if (!running) { running = true; requestAnimationFrame(loop); }
  };

  document.addEventListener("trippick", (event) => { chosen = event.detail; face(); wake(); });
  canvas.addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    if (event.pointerType === "mouse") mouse = [event.clientX - box.left, event.clientY - box.top];
    if (drag !== null) { turnTo += (event.clientX - drag) * 0.006; drag = event.clientX; wake(); }
  });
  canvas.addEventListener("pointerleave", () => { mouse = null; });
  canvas.addEventListener("pointerdown", (event) => { drag = event.clientX; canvas.setPointerCapture(event.pointerId); });
  ["pointerup", "pointercancel"].forEach((name) => canvas.addEventListener(name, () => { drag = null; }));
  document.addEventListener("themechange", () => { colours(); wake(); });
  document.addEventListener("visibilitychange", wake);
  new IntersectionObserver(([entry]) => { seen = entry.intersectionRatio > 0.2; if (seen) wake(); }, { threshold: [0, 0.2, 0.3] }).observe(canvas);
  new ResizeObserver(() => { measure(); wake(); }).observe(canvas);

  colours(); measure(); face();
  turn = turnTo - 1.6; tilt = tiltTo;
  wake();
})();
