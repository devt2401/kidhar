// Small helpers
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const trips = JSON.parse($("#trip-data").textContent);
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const rupees = (n) => "₹" + n.toLocaleString("en-IN");
const list = (names) => names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names.at(-1);

// 1. Opening: pick a trip, and the big word asks "where to?" the way they would there. globe.js turns the globe.
const hero = $("[data-hero]");
if (hero) {
  const link = $("[data-hero-link]");
  const picks = $$("[data-pick]");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const word = $("[data-word]");
  let layer = $(".layer", word);
  let widths = [], base = 100;

  // The word is written twice in the same place: a clear photo below, and frosted glass on top.
  // Stretch the letters until the word is exactly as wide as the page. Then remember each letter's place.
  const NARROW = 68; // any narrower and the letters run into each other
  const fit = () => {
    const room = word.clientWidth;
    layer.style.fontSize = "";
    let low = NARROW, high = 150;
    for (let i = 0; i < 9; i++) {
      base = (low + high) / 2;
      layer.style.fontStretch = base + "%";
      layer.scrollWidth > room ? high = base : low = base;
    }
    base = low;
    layer.style.fontStretch = base + "%";
    if (layer.scrollWidth > room + 1) layer.style.fontSize = `${room / layer.scrollWidth}em`;
    layer.querySelectorAll("i").forEach((letter) => { letter.style.fontStretch = ""; });
    const [clear, frosted] = [...layer.children].map((copy) => [...copy.children]);
    widths = clear.map((letter, i) => ({ letter, twin: frosted?.[i], wide: letter.offsetWidth, middle: letter.offsetLeft + letter.offsetWidth / 2, now: base }));
  };
  // Freeze the word over: ask glass.js for a frosted copy of its photo, then fade that in.
  const freeze = async () => {
    const mine = layer;
    if (!window.frost) return;
    try {
      const picture = await frost(mine.dataset.photo, mine.offsetWidth, mine.offsetHeight, document.documentElement.dataset.theme === "light");
      const top = mine.children[1];
      top.style.backgroundImage = `url(${picture})`;
      top.classList.add("on");
    } catch { /* the clear photo stays */ }
  };
  const copyOf = (text) => {
    const copy = document.createElement("span");
    copy.append(...[...text].map((c) => {
      const letter = document.createElement("i");
      if (c === "Đ") letter.className = "big-d";
      if (c === "đ") letter.className = "small-d";
      letter.textContent = { "Đ": "D", "đ": "d", " ": "\u00a0" }[c] ?? c;
      const bar = document.createElement("u");
      bar.textContent = "-";
      if (c === "Đ") letter.prepend(bar);
      if (c === "đ") letter.append(bar);
      return letter;
    }));
    return copy;
  };
  const say = (text, photo, back) => {
    const old = layer;
    layer = document.createElement("span");
    layer.className = "layer";
    layer.setAttribute("aria-hidden", "true");
    layer.dataset.photo = photo;
    const clear = copyOf(text), frosted = copyOf(text);
    clear.style.backgroundImage = `var(--shade), url(${photo})`;
    frosted.className = "frost";
    layer.append(clear, frosted);
    word.append(layer);
    word.setAttribute("aria-label", text);
    fit();
    freeze();
    if (calm) return $$(".layer", word).forEach((l) => l !== layer && l.remove());
    // The new word wipes in from the side you moved to, and the old one leaves on the other side.
    const sweep = { duration: 580, easing: "cubic-bezier(.55, 0, .2, 1)", fill: "both" };
    const open = "inset(-20% -5% -20% -5%)", left = "inset(-20% 105% -20% -5%)", right = "inset(-20% -5% -20% 105%)";
    layer.animate({ clipPath: [back ? left : right, open], translate: [back ? "-6% 0" : "6% 0", "0 0"] }, sweep).finished.then((a) => a.cancel());
    old.animate({ clipPath: [open, back ? right : left], translate: ["0 0", back ? "6% 0" : "-6% 0"] }, sweep).finished.then(() => old.remove());
    // Its letters start uneven, then spring to their proper widths one after another.
    if (scrollY < 60) {
      widths.forEach((w, i) => { w.now = base * (i % 2 ? 0.72 : 1.3); });
      mouseX = null;
      if (!moving) { moving = true; requestAnimationFrame(stretch); }
    }
  };

  // Letters near the mouse get wider, and the others make room.
  let mouseX = null, moving = false;
  const stretch = () => {
    const reach = innerWidth * 0.16;
    const want = widths.map((w) => base * (mouseX === null ? 1 : 1 + 0.75 * Math.exp(-(((w.middle - mouseX) / reach) ** 2))));
    const fair = widths.reduce((sum, w) => sum + w.wide * base, 0) / widths.reduce((sum, w, i) => sum + w.wide * want[i], 0);
    let still = true;
    widths.forEach((w, i) => {
      const goal = Math.max(50, Math.min(150, want[i] * fair));
      const step = (goal - w.now) * 0.14;
      if (Math.abs(step) > 0.04) still = false;
      w.now = Math.abs(step) > 0.04 ? w.now + step : goal;
      w.letter.style.fontStretch = w.now + "%";
      if (w.twin) w.twin.style.fontStretch = w.now + "%";
    });
    moving = !still;
    if (moving) requestAnimationFrame(stretch);
  };
  const nudge = (x) => { mouseX = x; if (!moving && widths.length) { moving = true; requestAnimationFrame(stretch); } };
  if (!calm) {
    // The mouse also wipes the frost clear, and it freezes over again behind you.
    let cold = 0;
    const refreeze = () => { clearTimeout(cold); cold = setTimeout(() => word.classList.remove("melting"), 2000); };
    hero.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      const box = word.getBoundingClientRect();
      const x = event.clientX - box.left, y = event.clientY - box.top;
      const near = y > -20 && y < box.height + 40;
      nudge(near ? x : null);
      word.classList.toggle("wiped", near);
      if (near) { clearTimeout(cold); word.classList.add("melting"); } else refreeze();
      if (near) { word.style.setProperty("--x", `${x}px`); word.style.setProperty("--y", `${y}px`); }
    });
    hero.addEventListener("pointerleave", () => { nudge(null); word.classList.remove("wiped"); refreeze(); });
  }
  document.fonts.load('750 40px "Anybody"').finally(() => { fit(); freeze(); });
  document.addEventListener("themechange", freeze);
  let lastWidth = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== lastWidth) { lastWidth = innerWidth; fit(); freeze(); } });

  // New text settles in with a short fade, so you notice that it changed.
  const settle = (element, text) => {
    element.textContent = text;
    if (!calm) element.animate({ opacity: [0, 1], translate: ["0 .35rem", "0 0"] }, { duration: 420, easing: "cubic-bezier(.16, 1, .3, 1)" });
  };
  const picker = $(".picker");
  let here = 0; // which country is open, so the word can wipe in from the side you moved to

  const choose = (button) => {
    picks.forEach((b) => b.setAttribute("aria-pressed", b === button));
    $$("[data-for]", hero).forEach((photo) => {
      const chosen = photo.dataset.for === button.dataset.pick;
      if (chosen) photo.loading = "eager";
      photo.classList.toggle("on", chosen);
    });
    link.href = `trips/${button.dataset.pick}.html`;
    settle(link, `See the ${button.dataset.name} trip`);
    const to = picks.indexOf(button);
    const calculator = $("#price-trip");
    if (calculator && !calculator.dataset.edited) {
      calculator.value = button.dataset.pick;
      calculator.dispatchEvent(new Event("change"));
    }
    say(button.dataset.say, button.dataset.photo, to < here);
    here = to;
    // The real time right now in that place.
    const time = new Intl.DateTimeFormat("en-IN", { timeZone: button.dataset.zone, hour: "numeric", minute: "2-digit" }).format(new Date());
    settle($("[data-clock]"), `“Where to?” in ${button.dataset.name} · ${time} local time`);
    document.dispatchEvent(new CustomEvent("trippick", { detail: picks.indexOf(button) }));
  };

  // Until you touch something, the page shows you round the five trips once.
  let tour = 0, start = 0;
  const stop = () => { clearTimeout(start); clearInterval(tour); picker.classList.remove("touring"); };
  picks.forEach((button) => button.addEventListener("click", () => { stop(); choose(button); }));
  picker.addEventListener("pointerenter", () => { clearTimeout(start); stop(); }); // your mouse takes over from the tour
  const shift = step => {
    stop();
    choose(picks[(here + step + picks.length) % picks.length]);
  };
  $$("[data-shift]").forEach(b => b.addEventListener("click", () => shift(+b.dataset.shift)));
  let origin;
  picker.addEventListener("touchstart", e => { origin = e.touches[0]; }, { passive: true });
  picker.addEventListener("touchend", e => {
    if (!origin || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - origin.clientX;
    const dy = e.changedTouches[0].clientY - origin.clientY;
    origin = null;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) shift(dx < 0 ? 1 : -1);
  }, { passive: true });
  // Left and right arrow keys move between the countries.
  picker.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    const now = picks.indexOf(document.activeElement);
    if (!step || now < 0) return;
    event.preventDefault();
    const button = picks[(now + step + picks.length) % picks.length];
    button.focus();
    button.click();
  });
  if (!calm) {
    let next = 1;
    start = setTimeout(() => {
      const show = () => {
        if (document.hidden || scrollY > 60) return; // wait while you read further down
        if (next === picks.length) return stop();
        choose(picks[next++]);
      };
      choose(picks[0]);
      picker.classList.add("touring");
      tour = setInterval(show, 4200);
    }, 2600);
    ["pointerdown", "keydown", "focusin"].forEach((name) => hero.addEventListener(name, () => { clearTimeout(start); stop(); }));
  }
}

// The balloons drift only while you can see them, and climb as you scroll.
const scene = $("[data-scene]");
if (scene) {
  new IntersectionObserver(([entry]) => scene.classList.toggle("awake", entry.isIntersecting)).observe(scene);
}

// Only animate the pointer label while it is catching up with the mouse.
const wide = matchMedia("(min-width: 861px) and (hover: hover) and (prefers-reduced-motion: no-preference)");
if ($("[data-trips]") && wide.matches) {
  const label = document.createElement("div");
  label.className = "follow";
  label.setAttribute("aria-hidden", "true");
  label.textContent = "See the plan";
  document.body.append(label);
  let x = 0, y = 0, toX = 0, toY = 0, pending = false;
  const loop = () => {
    x += (toX - x) * .23;
    y += (toY - y) * .23;
    label.style.translate = `${x}px ${y}px`;
    pending = Math.hypot(toX - x, toY - y) > .4;
    if (pending) requestAnimationFrame(loop);
  };
  addEventListener("pointermove", event => {
    const over = event.pointerType === "mouse" && !!event.target.closest?.(".trip a");
    if (over) {
      toX = event.clientX; toY = event.clientY;
      if (!label.classList.contains("on")) { x = toX; y = toY; }
      if (!pending) { pending = true; requestAnimationFrame(loop); }
    }
    label.classList.toggle("on", over);
  }, { passive: true });
  addEventListener("scroll", () => label.classList.remove("on"), { passive: true });
}

// The trips slide sideways as you scroll. With the Tab key, scroll to the trip you land on.
const rail = $("[data-trips]");
if (rail) {
  $$(".trip .outline polyline", rail).forEach(line => line.style.setProperty("--length", line.getTotalLength() + 1));
  const track = $(".trips-track", rail);
  // Warm the next photos one at a time while the balloon scene is in view.
  const warm = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    warm.disconnect();
    if (navigator.connection?.saveData) return;
    (async () => {
      for (const image of $$(".trip-photo img", rail)) {
        image.loading = "eager";
        try { await image.decode(); } catch { /* A missing photo should not stop the rest. */ }
      }
    })();
  }, { rootMargin: "100% 0px" });
  warm.observe(rail);
  rail.addEventListener("focusin", (event) => {
    const card = event.target.closest(".trip");
    if (!card || !event.target.matches(":focus-visible") || getComputedStyle(track).animationName === "none") return;
    track.parentElement.scrollLeft = 0;
    const part = Math.min(1, (card.offsetLeft - innerWidth * .12) / (track.scrollWidth - innerWidth));
    scrollTo({ top: rail.offsetTop + part * (rail.offsetHeight - innerHeight), behavior: "instant" });
  });
}

// 2. Dates: picking a month lights up the trips that run then.
const year = $("[data-year]");
if (year) {
  const showMonth = (month) => {
    $$("[data-month]", year).forEach((b) => b.setAttribute("aria-pressed", +b.dataset.month === month));
    const open = $$(".year-row", year).filter((row) => {
      const runs = row.dataset.months.split(" ").includes(String(month));
      row.classList.toggle("off", !runs);
      $$("i", row).forEach((cell, i) => cell.classList.toggle("now", runs && i + 1 === month));
      return runs;
    }).map((row) => row.dataset.name);
    $$(".world g[data-name]").forEach((g) => g.classList.toggle("off", !open.includes(g.dataset.name)));
    const available = $("[data-available]");
    available.hidden = false;
    $$("[data-option]", available).forEach(a => a.hidden = !open.includes(a.dataset.option));
    const askMonth = $("[data-ask-month]");
    askMonth.hidden = false;
    askMonth.href = `ask.html?month=${month}`;
    askMonth.textContent = `Ask about ${months[month - 1]}`;
    $("[data-answer]").textContent = `In ${months[month - 1]} you can go to ${list(open)}.`;
  };
  year.addEventListener("click", (event) => {
    const button = event.target.closest("[data-month]");
    if (button) showMonth(+button.dataset.month);
  });
}

// Only animate the map lines when their map enters the viewport.
const mapsInView = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.classList.toggle("in-view", entry.isIntersecting);
});
$$(".world, .route").forEach(map => mapsInView.observe(map));

// 3. Day plan: the day nearest the middle of the screen moves the marker and swaps the photo.
$$("[data-days]").forEach((section) => {
  const items = $$("li[data-stop]", section);
  const marker = $(".marker", section);
  const caption = $("figcaption", section);
  const links = $$(".day-track a", section);
  const track = $(".day-track", section);
  let active = -1;
  const show = (index) => {
    if (active === index) return;
    if (active >= 0) links[active].removeAttribute("aria-current");
    active = index;
    links[index].setAttribute("aria-current", "step");
    track.style.setProperty("--day", index);
    const item = items[index];
    items.forEach((other) => other.classList.toggle("now", other === item));
    const stop = $(`g[data-stop="${item.dataset.stop}"]`, section);
    $$("g[data-stop]", section).forEach((g) => g.classList.toggle("now", g === stop));
    $$("[data-days] .days-photo img").filter((p) => section.contains(p)).forEach((p) => p.classList.toggle("on", p.dataset.photo === item.dataset.photo));
    caption.textContent = item.dataset.caption;
  };
  // Between two days the marker travels along the line, in step with your scrolling.
  const spot = (item) => {
    const { x, y } = $(`g[data-stop="${item.dataset.stop}"]`, section).dataset;
    return [+x, +y];
  };
  const points = items.map(spot);
  let tops = [], lastPosition = "";
  const measure = () => {
    tops = items.map(item => item.getBoundingClientRect().top + scrollY);
    travel();
  };
  const travel = () => {
    const middle = scrollY + innerHeight * (innerWidth <= 860 ? .58 : .5);
    const i = Math.max(0, tops.findLastIndex((top) => top <= middle));
    show(i);
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1] ?? points[i];
    const gone = i + 1 < items.length ? Math.min(1, Math.max(0, (middle - tops[i]) / (tops[i + 1] - tops[i]))) : 0;
    // Stay at the stop while reading, then ease into the next one.
    const t = Math.max(0, (gone - .5) * 2);
    const mix = t * t * (3 - 2 * t);
    const position = `translate(${x1 + (x2 - x1) * mix}px, ${y1 + (y2 - y1) * mix}px)`;
    if (position !== lastPosition) marker.style.transform = lastPosition = position;
  };
  let waiting = false, visible = false;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) measure();
  }).observe(section);
  addEventListener("scroll", () => {
    if (!visible || waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; travel(); });
  }, { passive: true });
  const sizes = new ResizeObserver(measure);
  [document.body, section, ...items].forEach(item => sizes.observe(item));
  addEventListener("resize", measure);
  addEventListener("load", measure);
  measure();
});

// 4. Prices: the van fills up and the total follows.
// Two people share a room. An odd traveller out pays for their own.
const priceFor = (trip, people, ownRooms) => {
  const singles = ownRooms ? people : people % 2;
  return { singles, total: people * trip.price + singles * trip.single };
};
const roomSummary = (people, singles) => {
  const pairs = (people - singles) / 2;
  return [pairs && pairs + " shared", singles && singles + " single"].filter(Boolean).join(" + ")
    + (pairs + singles === 1 ? " room" : " rooms");
};
const showPostcard = (container, trip) => {
  const card = $("[data-postcard]", container);
  if (card.dataset.id === trip.id) return;
  card.dataset.id = trip.id;
  $$("img", card).forEach(img => img.classList.toggle("on", img.dataset.view === trip.id));
  $("span", card).textContent = trip.route;
};
const prices = $("[data-prices]");
if (prices) {
  const seats = $$(".seat", prices);
  const count = $("[data-count]", prices);
  const select = $("#price-trip");
  const requested = new URLSearchParams(location.search).get("trip");
  if (trips.some(t => t.id === requested)) select.value = requested;
  const ownRoom = $("[data-own-room]", prices);
  let people = 2;
  // The total counts up or down to its new value.
  let shown = 0, goal = 0;
  const countTo = (total) => {
    goal = total;
    if (!shown || matchMedia("(prefers-reduced-motion: reduce)").matches) shown = goal;
    const label = $("[data-total]", prices);
    if (shown === total) { label.textContent = rupees(total); return; }
    const from = shown, start = performance.now();
    const frame = (now) => {
      if (goal !== total) return; // a newer choice has taken over
      const done = Math.min(1, Math.max(0, (now - start) / 450));
      shown = Math.round(from + (goal - from) * (1 - (1 - done) ** 3));
      label.textContent = rupees(shown);
      if (done < 1) requestAnimationFrame(frame);
    };
    frame(start);
  };
  const update = () => {
    const trip = trips.find((t) => t.id === select.value);
    const { singles, total } = priceFor(trip, people, ownRoom.checked);
    showPostcard(prices, trip);
    count.textContent = people;
    seats.forEach((seat, i) => seat.classList.toggle("taken", i < people));
    countTo(total);
    $("[data-sum]", prices).setAttribute("aria-label", "Total " + rupees(total));
    // The choice travels to the enquiry page in the link, like ask.html?trip=peru&people=5
    $("[data-take-seats]", prices).href = `ask.html?trip=${trip.id}&people=${people}${ownRoom.checked ? "&own=1" : ""}`;
    $("[data-sum]", prices).textContent = `${people} × ${rupees(trip.price)}` + (singles ? ` + ${singles} own room${singles > 1 ? "s" : ""} at ${rupees(trip.single)}` : "");
    $("[data-step='-1']", prices).disabled = people === 1;
    $("[data-step='1']", prices).disabled = people === 12;
  };
  $$("[data-step]", prices).forEach((b) => b.addEventListener("click", () => {
    people = Math.min(12, Math.max(1, people + Number(b.dataset.step)));
    update();
  }));
  // Clicking a seat fills the van up to that seat.
  seats.forEach((seat, i) => seat.addEventListener("click", () => { people = i + 1; update(); }));
  select.addEventListener("change", event => {
    if (event.isTrusted) select.dataset.edited = "true";
    update();
  });
  ownRoom.addEventListener("change", update);
  update();
}

// 5. Enquiry page: check the answers, then show them back.
const form = $("[data-ask]");
if (form) {
  const receipt = $("[data-receipt]");
  const ticket = $("[data-ticket]");
  const print = () => {
    const trip = trips.find((t) => t.id === form.trip.value);
    const people = Math.max(0, Math.min(12, Math.floor(+form.people.value) || 0));
    ticket.style.setProperty("--h", trip.hue);
    const facts = { code: trip.code, name: form.elements.name.value.trim() || "You", month: form.month.selectedOptions[0]?.text ?? "", people: people === 1 ? "1 seat" : `${people} seats` };
    Object.entries(facts).forEach(([key, value]) => { $(`[data-t="${key}"]`, ticket).textContent = value; });
    $$("rect", ticket).forEach((seat, i) => seat.classList.toggle("on", i < people));
  };
  form.addEventListener("input", print);
  form.addEventListener("change", print);
  if (wide.matches) {
    ticket.addEventListener("pointermove", (event) => {
      const box = ticket.getBoundingClientRect();
      ticket.style.setProperty("--ry", `${((event.clientX - box.left) / box.width - 0.5) * 22}deg`);
      ticket.style.setProperty("--rx", `${(0.5 - (event.clientY - box.top) / box.height) * 18}deg`);
    });
    ticket.addEventListener("pointerleave", () => { ticket.style.removeProperty("--rx"); ticket.style.removeProperty("--ry"); });
  }
  const estimate = () => {
    const people = +form.people.value;
    const trip = trips.find((t) => t.id === form.trip.value);
    const valid = Number.isInteger(people) && people >= 1 && people <= 12;
    const label = $("[data-estimate]");
    if (!valid) { label.textContent = ""; return; }
    const { singles, total } = priceFor(trip, people, form.own.checked);
    label.textContent = `Sample price for ${people}: ${rupees(total)} · ${roomSummary(people, singles)}`;
  };
  const fillMonths = () => {
    const trip = trips.find((t) => t.id === form.trip.value);
    showPostcard(form, trip);
    const before = form.month.value;
    form.month.replaceChildren(...trip.months.map((m) => new Option(months[m - 1], m)));
    const month = [wantedMonth, +before].find((m) => trip.months.includes(m));
    if (month) form.month.value = month;
    estimate();
  };
  form.trip.addEventListener("change", fillMonths);
  form.people.addEventListener("input", estimate);
  form.own.addEventListener("change", estimate);
  form.month.addEventListener("change", () => { wantedMonth = +form.month.value; });

  // Start with whatever was chosen on the page before.
  const link = new URLSearchParams(location.search);
  let wantedMonth = +link.get("month");
  const wantedTrip = trips.find((t) => t.id === link.get("trip")) ?? trips.find((t) => t.months.includes(wantedMonth));
  if (wantedTrip) form.trip.value = wantedTrip.id;
  if (+link.get("people") >= 1 && +link.get("people") <= 12) form.people.value = +link.get("people");
  form.own.checked = link.get("own") === "1";
  fillMonths();
  print();

  const problems = {
    people: (v) => (Number.isInteger(+v) && +v >= 1 && +v <= 12 ? "" : "Enter a number from 1 to 12."),
    name: (v) => (v.trim() ? "" : "Enter your name."),
    email: (v) => (/^\S+@\S+\.\S+$/.test(v) ? "" : "Enter an email address, like name@example.com."),
  };
  const check = (field) => {
    const message = problems[field](form.elements[field].value);
    $(`#${field}-error`).textContent = message;
    // It has to say "true": screen readers treat an empty aria-invalid as no error.
    if (message) form.elements[field].setAttribute("aria-invalid", "true");
    else form.elements[field].removeAttribute("aria-invalid");
    return !message;
  };
  Object.keys(problems).forEach((field) => form.elements[field].addEventListener("input", () => {
    if (form.elements[field].hasAttribute("aria-invalid")) check(field);
  }));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const wrong = Object.keys(problems).filter((field) => !check(field));
    if (wrong.length) return form.elements[wrong[0]].focus();
    const trip = trips.find((t) => t.id === form.trip.value);
    const { singles, total } = priceFor(trip, +form.people.value, form.own.checked);
    const answers = {
      Trip: form.trip.selectedOptions[0].text,
      Month: form.month.selectedOptions[0].text,
      Travellers: form.people.value,
      Rooms: roomSummary(+form.people.value, singles),
      "Sample total": rupees(total),
      Name: form.elements.name.value,
      Email: form.email.value,
      Phone: form.phone.value,
      Note: form.note.value,
    };
    $("dl", receipt).replaceChildren(...Object.entries(answers).filter(([, v]) => v.trim()).map(([label, value]) => {
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value; // textContent, so nobody can sneak HTML into the page
      row.append(dt, dd);
      return row;
    }));
    ticket.classList.add("torn");
    form.hidden = true;
    receipt.hidden = false;
    receipt.focus();
  });
  $("[data-again]").addEventListener("click", () => {
    ticket.classList.remove("torn");
    receipt.hidden = true;
    form.hidden = false;
    form.trip.focus();
  });
}

// 6. Trip pages: print the plan, and keep an "Ask" button in reach on phones.
$("[data-print]")?.addEventListener("click", () => print());
const askBar = $("[data-ask-bar]");
if (askBar) {
  const inView = new Set();
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)));
    askBar.classList.toggle("away", inView.size > 0);
  });
  [$(".hero"), $(".next-trip"), $("footer")].forEach((el) => watcher.observe(el));
}

// 7. Which trip suits you: the best match moves to the top of the list.
const match = $("[data-match]");
if (match) {
  const rows = $$("li[data-trip]", match);
  const budget = $("#budget");
  const liked = new Set();
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sort = () => {
    const score = (row) => row.dataset.likes.split("|").filter((l) => liked.has(l)).length;
    const cost = (row) => trips.find((t) => t.id === row.dataset.trip).price;
    const fits = (row) => cost(row) <= +budget.value;
    const sorted = [...rows].sort((a, b) => fits(b) - fits(a) || score(b) - score(a) || cost(a) - cost(b));
    rows.forEach((row) => {
      row.classList.toggle("off", !fits(row));
      $$("[data-l]", row).forEach((tag) => tag.classList.toggle("hit", liked.has(tag.dataset.l)));
    });
    $("ol", match).append(...sorted);
    const good = sorted.filter(fits);
    const name = $("strong", sorted[0]).textContent;
    $("[data-match-answer]").textContent = !good.length ? "No trip fits that budget yet. Try moving it up."
      : !liked.size ? `${good.length === 5 ? "All five trips fit" : good.length === 1 ? "One trip fits" : `${good.length} trips fit`} your budget. Pick what you like to sort them.`
      : score(sorted[0]) ? `Start with ${name}. It has ${list([...liked].filter((l) => sorted[0].dataset.likes.split("|").includes(l)).map((l) => l.toLowerCase()))}.`
      : "Nothing in your budget has that. Try another pick or a higher budget.";
  };
  const showBudget = () => { $("[data-budget]").textContent = rupees(+budget.value); };
  const update = () => (document.startViewTransition && !calm ? document.startViewTransition(sort) : sort());
  $$("[data-like]", match).forEach((button) => button.addEventListener("click", () => {
    const on = !liked.delete(button.dataset.like);
    if (on) liked.add(button.dataset.like);
    button.setAttribute("aria-pressed", on);
    update();
  }));
  budget.addEventListener("input", showBudget);
  budget.addEventListener("change", update);
  showBudget();
  sort();
}

// 8. Photos: click one to open it large, then use the arrow keys.
const viewer = $("[data-viewer]");
if (viewer) {
  const shots = $$("[data-shot]");
  let at = 0;
  const show = (i) => {
    at = (i + shots.length) % shots.length;
    $("img", viewer).src = shots[at].dataset.large;
    $("img", viewer).alt = $("p", viewer).textContent = shots[at].dataset.text;
  };
  shots.forEach((shot, i) => shot.addEventListener("click", () => { show(i); viewer.showModal(); }));
  $$("[data-move]", viewer).forEach((b) => b.addEventListener("click", () => show(at + Number(b.dataset.move))));
  $("[data-close]", viewer).addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") show(at + 1);
    if (e.key === "ArrowLeft") show(at - 1);
  });
  viewer.addEventListener("close", () => shots[at].focus());
}

// 9. Packing list: the ticks are remembered on this device.
const pack = $("[data-pack]");
if (pack) {
  const key = "pack-" + pack.dataset.pack;
  const boxes = $$("input", pack);
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(key)) ?? []; } catch { /* storage can be blocked */ }
  boxes.forEach((box, i) => { box.checked = saved.includes(i); });
  const count = () => {
    const done = boxes.flatMap((box, i) => (box.checked ? [i] : []));
    $("[data-pack-count]").textContent = done.length === boxes.length ? "All packed." : `${done.length} of ${boxes.length} packed`;
    try { localStorage.setItem(key, JSON.stringify(done)); } catch { /* storage can be blocked */ }
  };
  pack.addEventListener("change", count);
  count();
}

$("[data-copy]")?.addEventListener("click", async ({ currentTarget: button }) => {
  try { await navigator.clipboard.writeText(location.href.split("#")[0]); button.textContent = "Link copied"; }
  catch { button.textContent = "Copy it from the address bar"; }
});

// 10. Header: hides on the way down, comes back on the way up.
const nav = $("[data-nav]");
let lastY = scrollY;
addEventListener("scroll", () => {
  if (Math.abs(scrollY - lastY) < 6) return;
  nav.classList.toggle("away", scrollY > lastY && scrollY > 300);
  lastY = scrollY;
}, { passive: true });
nav.addEventListener("focusin", () => nav.classList.remove("away"));

// Dark or light. The choice is remembered, and the new look opens out from the button.
const root = document.documentElement;
const themeSwitch = $("[data-theme-switch]");
const showTheme = () => {
  const light = root.dataset.theme === "light";
  themeSwitch.setAttribute("aria-pressed", light);
  $('meta[name="theme-color"]').content = light ? "#ffffff" : "#07070b";
};
showTheme();
themeSwitch.addEventListener("click", () => {
  const change = () => {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("theme", root.dataset.theme); } catch {}
    showTheme();
    document.dispatchEvent(new Event("themechange"));
  };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  root.classList.add("switching");
  const box = themeSwitch.getBoundingClientRect();
  const x = box.left + box.width / 2, y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const swap = document.startViewTransition(change);
  swap.ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
    { duration: 650, easing: "cubic-bezier(.6, 0, .2, 1)", pseudoElement: "::view-transition-new(root)" },
  )).catch(() => {});
  swap.finished.finally(() => root.classList.remove("switching"));
});

const menu = $("[data-menu]");
$("[data-menu-open]").addEventListener("click", () => menu.showModal());
$("[data-menu-close]").addEventListener("click", () => menu.close());
menu.addEventListener("click", (event) => { if (event.target.closest("a")) menu.close(); });

// 11. The photo ring: a cylinder of photos that turns as you scroll, drag it or press the buttons.
// Visitors who ask for less motion get a plain row of photos instead.
const strip = $(".strip");
if (strip && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const cards = $$("figure", strip);
  const step = 360 / cards.length;
  const drum = document.createElement("div");
  drum.className = "drum";
  drum.append(...cards);
  strip.append(drum);
  strip.classList.add("ring");
  strip.removeAttribute("tabindex");
  strip.setAttribute("aria-label", "Photos");
  cards.forEach((card, i) => card.style.setProperty("--turn", i * step + "deg"));
  const controls = $("[data-ring-controls]");
  controls.hidden = false;

  let angle = 0, target = 0, front = -1, running = false, dragged = 0, from = null;
  const draw = () => {
    drum.style.transform = `translateZ(calc(var(--radius) * -1)) rotateX(-7deg) rotateY(${angle}deg)`;
    cards.forEach((card, i) => {
      const near = (Math.cos((i * step + angle) * Math.PI / 180) + 1) / 2; // 1 at the front, 0 at the back
      const opacity = (0.25 + 0.75 * near).toFixed(2);
      if (card.style.opacity !== opacity) card.style.opacity = opacity;
      card.style.pointerEvents = near > 0.6 ? "" : "none";
    });
    const now = ((Math.round(-angle / step) % cards.length) + cards.length) % cards.length;
    if (now !== front) { front = now; $("p", controls).textContent = $("figcaption", cards[now]).textContent; }
  };
  const run = () => {
    if (!seen && from === null) { running = false; return; }
    angle += (target - angle) * 0.12;
    if (Math.abs(target - angle) < 0.02) { angle = target; running = false; }
    draw();
    if (running) requestAnimationFrame(run);
  };
  const go = (to) => { target = to; if (!running) { running = true; requestAnimationFrame(run); } };
  const settle = (to) => go(Math.round(to / step) * step);

  let last = scrollY;
  let seen = false;
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; last = scrollY; if (seen && angle !== target) go(target); }).observe(strip);
  addEventListener("scroll", () => {
    if (seen && from === null) go(target - Math.max(-100, Math.min(100, scrollY - last)) * 0.06);
    last = scrollY;
  }, { passive: true });
  strip.addEventListener("pointerdown", (event) => { from = event.clientX; dragged = 0; });
  addEventListener("pointermove", (event) => {
    if (from === null) return;
    const moved = event.clientX - from;
    from = event.clientX;
    dragged += Math.abs(moved);
    go(target + moved * 0.12);
  });
  const drop = () => { if (from !== null) { from = null; settle(target); } };
  addEventListener("pointerup", drop);
  addEventListener("pointercancel", drop);
  // Letting go after a drag shouldn't open a photo.
  strip.addEventListener("click", (event) => { if (dragged > 8) { event.stopPropagation(); event.preventDefault(); } }, true);
  strip.addEventListener("dragstart", (event) => event.preventDefault());
  $$("[data-turn]", controls).forEach((button) => button.addEventListener("click", () => settle(target - step * button.dataset.turn)));
  // With the Tab key, the focused photo comes round to the front by the shortest way.
  cards.forEach((card, i) => card.addEventListener("focusin", () => {
    if (!$("button", card).matches(":focus-visible")) return;
    const away = ((-i * step - target) % 360 + 540) % 360 - 180;
    go(target + away);
  }));
  draw();
}
