// Small helpers
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const trips = JSON.parse($("#trip-data").textContent);
const tripOf = (id) => trips.find((trip) => trip.id === id);
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const rupees = (n) => "₹" + n.toLocaleString("en-IN");
const list = (names) => names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names.at(-1);
const niceDate = (date) => new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const today = new Date().toISOString().slice(0, 10);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;
const store = {
  get(key, or) { try { return JSON.parse(localStorage.getItem(key)) ?? or; } catch { return or; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage can be blocked */ } },
};
const upcoming = (trip) => trip.leaves.filter(([date]) => date >= today);

// The opening photo can melt into the next one. melt.js draws it, away from the page, when the device can.
function meltingPhoto(views, image, name) {
  if (!window.Worker || !HTMLCanvasElement.prototype.transferControlToOffscreen) return Promise.resolve(null);
  const canvas = document.createElement("canvas");
  canvas.className = "melt";
  canvas.setAttribute("aria-hidden", "true");
  const urls = (picture, id) => [picture.currentSrc || picture.src, new URL(`photos/depth/${id}.webp`, location).href];
  const box = () => ({ width: views.clientWidth, height: views.clientHeight, sharp: Math.min(devicePixelRatio, 1.5) });
  return new Promise((resolve) => {
    const worker = new Worker("melt.js"), surface = canvas.transferControlToOffscreen();
    let done = null;
    const photo = {
      works: true,
      show() { views.append(canvas); worker.postMessage({ box: box() }); },
      look(x, y) { worker.postMessage({ look: [x, y] }); },
      hurry() { worker.postMessage({ hurry: true }); },
      melt(picture, id, side) { return new Promise((over) => { done = over; worker.postMessage({ melt: urls(picture, id), side }); }); },
      stop() { photo.works = false; canvas.remove(); worker.terminate(); done?.(); resolve(null); },
    };
    worker.onerror = photo.stop;
    worker.onmessage = ({ data }) => { if (data === "ready") resolve(photo); else if (data === "done") done?.(); else photo.stop(); };
    addEventListener("resize", () => worker.postMessage({ box: box() }));
    worker.postMessage({ canvas: surface, photo: urls(image, name), box: box() }, [surface]);
  });
}

// 1. Opening: Kidhar? asks, and the country you pick answers. Its photo melts in from the side you moved to.
const hero = $("[data-hero]");
if (hero) {
  const strip = $("[data-roll] ol"), views = $("[data-views]"), picks = $$("[data-pick]");
  let shown = trips[0].id, turning = null, swipe = 0, now = 0;

  const rollTo = (row, time = 900) => {
    cancelAnimationFrame(turning);
    const from = now, start = performance.now();
    const set = (y) => { now = y; strip.style.setProperty("--at", y); };
    if (calm) return set(row);
    const ease = (t) => 1 - (1 - t) ** 4;
    const step = (time0) => {
      const t = Math.min(1, Math.max(0, (time0 - start) / time));
      set(t < 1 ? from + (row - from) * ease(t) : row);
      if (t < 1) turning = requestAnimationFrame(step);
    };
    turning = requestAnimationFrame(step);
  };

  // The melting gets ready once the page has settled. A pick before that uses a plain slide.
  let photo = null, busy = null, onScreen = shown;
  const wake = async () => {
    // Only start while the photo on screen is the chosen one, or the old photo would cover the new one.
    if (onScreen !== shown) return setTimeout(wake, 1000);
    const id = shown, made = await meltingPhoto(views, $("img", views), tripOf(id).hero);
    if (!made) return;
    if (id === shown && id === onScreen) { made.show(); photo = made; } else { made.stop(); setTimeout(wake, 1000); }
  };
  if (!calm) addEventListener("load", () => setTimeout(() => (window.requestIdleCallback ?? setTimeout)(wake), 600));
  if (!calm && matchMedia("(hover: hover)").matches) {
    const words = $(".hero-words");
    hero.addEventListener("pointermove", (event) => {
      const x = event.clientX / innerWidth * 2 - 1, y = event.clientY / innerHeight * 2 - 1;
      words.style.translate = `${(-x * 7).toFixed(1)}px ${(-y * 4).toFixed(1)}px`;
      photo?.look(x, y);
    });
  }

  const slide = async (trip, side) => {
    const mine = ++swipe;
    const image = new Image();
    image.sizes = $("img", views).sizes;
    image.srcset = `photos/${trip.hero}-900.webp 900w, photos/${trip.hero}.webp 1920w`;
    image.src = `photos/${trip.hero}.webp`;
    image.alt = trip.caption;
    image.draggable = false;
    try { await image.decode(); } catch { /* show it anyway */ }
    if (busy) { photo.hurry(); await busy; }
    if (mine !== swipe) return;
    const view = document.createElement("div");
    view.className = "view";
    view.append(image);
    const old = $$(".view", views);
    views.prepend(view);
    const clear = () => { old.forEach((other) => other.remove()); if (mine === swipe) onScreen = trip.id; };
    if (calm) return clear();
    if (photo?.works) {
      clear();
      busy = photo.melt(image, trip.hero, side);
      await busy;
      busy = null;
      return;
    }
    const move = { duration: 950, easing: "cubic-bezier(.7, 0, .15, 1)" };
    old.forEach((other) => other.animate({ transform: ["none", `translateX(${-12 * side}%)`] }, { ...move, fill: "forwards" }));
    image.animate({ transform: [`translateX(${28 * side}%) scale(1.08)`, "none"] }, move);
    view.animate({ clipPath: [side > 0 ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)", "inset(0)"] }, move).finished.then(clear).catch(() => {});
  };

  const pick = (id, side) => {
    if (id === shown) return;
    const trip = tripOf(id), index = trips.indexOf(trip);
    side ??= index > trips.findIndex((t) => t.id === shown) ? 1 : -1;
    shown = id;
    rollTo(index);
    picks.forEach((button) => button.setAttribute("aria-pressed", button.dataset.pick === id));
    $("[data-line]").textContent = trip.line;
    $("[data-days]").textContent = `${trip.days} days`;
    $("[data-price]").textContent = rupees(trip.price);
    const link = $("[data-hero-link]");
    link.href = `trips/${id}.html`;
    $("[data-hero-contact]").href = `ask.html?trip=${id}`;
    slide(trip, side);
  };
  const move = (by) => pick(trips[(trips.findIndex((t) => t.id === shown) + by + trips.length) % trips.length].id, by);

  picks.forEach((button) => button.addEventListener("click", () => pick(button.dataset.pick)));
  // Swipe or drag the photo to go to the next country.
  let from = null;
  views.addEventListener("pointerdown", (event) => { from = event.clientX; views.setPointerCapture(event.pointerId); });
  views.addEventListener("pointerup", (event) => { if (from === null) return; const gone = event.clientX - from; from = null; if (Math.abs(gone) > 40) move(gone < 0 ? 1 : -1); });
  views.addEventListener("pointercancel", () => { from = null; });
  views.addEventListener("dragstart", (event) => event.preventDefault());

}

// 2. All the trips: one photo strip is open at a time. Hover, focus or tap opens another.
const strip = $("[data-strip]");
if (strip) {
  const bays = $$(".bay", strip);
  const open = (bay) => bays.forEach((other) => other.classList.toggle("open", other === bay));
  bays.forEach((bay) => {
    let shut = false;
    bay.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") open(bay); });
    bay.addEventListener("focusin", () => open(bay));
    // The first tap opens a strip, the next one goes to the trip.
    bay.addEventListener("pointerdown", (event) => { shut = event.pointerType !== "mouse" && !bay.classList.contains("open"); });
    bay.addEventListener("click", (event) => { if (shut) { event.preventDefault(); open(bay); } shut = false; });
  });
}

// The suitcase lifts apart as you scroll, holds, then shuts again.
const suitcase = $("[data-case]");
if (suitcase && !calm) {
  const stage = $("[data-stage]");
  let queued = false;
  suitcase.classList.add("live");
  const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const draw = () => {
    queued = false;
    const box = suitcase.getBoundingClientRect(), room = box.height - innerHeight;
    if (box.top > innerHeight || box.bottom < 0) return;
    const at = -box.top / room;
    stage.style.setProperty("--p", (smooth(at / .45) - smooth((at - .82) / .18)).toFixed(4));
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  stage.style.setProperty("--p", 0);
  draw();
}

// 3. Departures: past dates go away, and the Dates page can filter the rest.
$$("[data-board]").forEach((board) => {
  $$("[data-date]", board).forEach((row) => { if (row.dataset.date < today) row.remove(); });
  $$("[data-date]", board).slice(+board.dataset.limit || 99).forEach((row) => row.remove());
});
const finder = $("[data-finder]");
if (finder) {
  const answer = $("[data-answer]"), budget = $("#budget"), rows = $$("[data-date]", finder), more = $("[data-more-dates]");
  let month = 0, all = false;
  const update = () => {
    const wants = $$("[data-like][aria-pressed=true]", finder).map((b) => b.dataset.like);
    const most = +budget.value;
    $("[data-budget]").textContent = most >= +budget.max ? "Any price" : rupees(most);
    const names = new Set();
    let count = 0;
    rows.forEach((row) => {
      const trip = tripOf(row.dataset.trip);
      const fits = (!month || +row.dataset.date.slice(5, 7) === month) && trip.price <= most && wants.every((w) => trip.likes.includes(w));
      row.hidden = !fits || (!all && count >= 6);
      if (fits) { count++; names.add(trip.name); }
    });
    more.hidden = all || count <= 6;
    more.textContent = `Show all ${count} dates`;
    answer.textContent = count === rows.length ? "The next few dates. Pick a month to see more." : count ? `${count} ${count === 1 ? "date" : "dates"}: ${list([...names])}.` : "Nothing fits all of that. Try another month or fewer likes.";
  };
  $$("[data-month]", finder).forEach((button) => button.addEventListener("click", () => {
    month = month === +button.dataset.month ? 0 : +button.dataset.month;
    $$("[data-month]", finder).forEach((b) => b.setAttribute("aria-pressed", +b.dataset.month === month));
    update();
  }));
  $$("[data-like]", finder).forEach((button) => button.addEventListener("click", () => { button.setAttribute("aria-pressed", button.getAttribute("aria-pressed") !== "true"); update(); }));
  budget.addEventListener("input", update);
  more.addEventListener("click", () => {
    const next = rows.filter((row) => !row.hidden).length;
    all = true;
    update();
    rows.filter((row) => !row.hidden)[next].querySelector("a").focus({ preventScroll: true });
  });
  update();
}
// A calendar file for one departure, made on this device.
$$("[data-calendar]").forEach((button) => button.addEventListener("click", () => {
  const trip = tripOf(document.body.dataset.tripPage), start = button.dataset.calendar;
  const end = new Date(start + "T00:00:00Z");
  end.setUTCDate(end.getUTCDate() + trip.days);
  const plain = (date) => date.replaceAll("-", "");
  const file = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kidhar sample//EN", "BEGIN:VEVENT", `UID:${trip.id}-${start}@kidhar.sample`, `DTSTAMP:${plain(today)}T000000Z`, `DTSTART;VALUE=DATE:${plain(start)}`, `DTEND;VALUE=DATE:${plain(end.toISOString().slice(0, 10))}`, `SUMMARY:${trip.name} with Kidhar (sample trip)`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([file], { type: "text/calendar" }));
  link.download = `kidhar-${trip.id}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  button.textContent = "Added";
}));

// 4. The ticket: punches the month and the seats, and shows the fare.
const fareFor = (trip, people, own) => people * trip.price + (own ? people : people % 2) * trip.single;
const ticket = $("[data-ticket]");
// The dates that still have seats in one month.
const leavingIn = (trip, month) => upcoming(trip).filter(([date, taken]) => +date.slice(5, 7) === month && taken < 12).map(([date]) => date);
// Press a month on the ticket to choose that date. Press again for the next date in it, or to clear it if the menu allows.
function monthsPick(tripBox, dateBox) {
  $$("[data-t=months] button").forEach((box, i) => box.addEventListener("click", () => {
    const days = leavingIn(tripOf(tripBox.value), i + 1), at = days.indexOf(dateBox.value);
    dateBox.value = days[at + 1] ?? (dateBox.options[0].value === "" ? "" : days[0]);
    dateBox.dispatchEvent(new Event("change", { bubbles: true }));
  }));
}
// Press a seat number on the ticket to take that seat, or to give it back.
const seatsPick = (press) => $$("[data-t=seats] button").forEach((box, i) => box.addEventListener("click", () => press(i + 1)));
function punch(trip, date, seats, fare, name) {
  if (!ticket) return;
  $("[data-t=code]").textContent = trip.code;
  $("[data-t=name]").textContent = name || trip.name;
  $("[data-t=date]").textContent = date ? niceDate(date) : "Date open";
  $("[data-t=fare]").textContent = fare ? rupees(fare) : "";
  const month = date ? +date.slice(5, 7) : 0;
  $$("[data-t=months] button").forEach((box, i) => {
    const days = leavingIn(trip, i + 1), on = i + 1 === month;
    box.disabled = !days.length;
    box.classList.toggle("on", on);
    box.setAttribute("aria-pressed", on);
    box.setAttribute("aria-label", `${box.textContent}${on ? `, leaves ${niceDate(date)}` : days.length ? `, leaves ${niceDate(days[0])}` : ", no trip"}`);
  });
  const gone = takenOn(trip, date);
  $$("[data-t=seats] button").forEach((box, i) => {
    const taken = gone.includes(i + 1), on = seats.includes(i + 1);
    box.disabled = taken;
    box.classList.toggle("on", on);
    box.setAttribute("aria-pressed", on);
    box.setAttribute("aria-label", `Seat ${i + 1}${taken ? ", taken" : ""}`);
  });
}
// Other people's seats on a departure. Made up, but the same every time.
const takenOn = (trip, date) => {
  const count = trip.leaves.find(([d]) => d === date)?.[1] ?? 0;
  const order = [1, 3, 2, 6, 11, 4, 9, 12, 5, 8, 10, 7];
  return order.slice(0, count);
};
const dateOptions = (trip, open) => (open ? '<option value="">Not sure yet</option>' : "") + upcoming(trip).map(([date, taken]) => `<option value="${date}"${taken === 12 ? " disabled" : ""}>${niceDate(date)}${taken === 12 ? ", full" : ""}</option>`).join("");

// 5. Prices: pick real seats, and the total follows.
const prices = $("[data-prices]");
if (prices) {
  const tripBox = $("#price-trip"), dateBox = $("#price-date"), own = $("[data-own-room]"), seats = $$("[data-seat]"), steps = $$("[data-step]");
  const wanted = new URLSearchParams(location.search).get("trip");
  if (tripOf(wanted)) tripBox.value = wanted;
  let mine = [], gone = [];
  // Free seats, with the emptiest rows first, so people who travel together sit together.
  const free = () => {
    const open = seats.map((s) => +s.dataset.seat).filter((n) => !gone.includes(n) && !mine.includes(n));
    const row = (n) => Math.floor((n - 1) / 3);
    const room = (n) => open.filter((o) => row(o) === row(n)).length + 2 * mine.filter((m) => row(m) === row(n)).length;
    return open.sort((a, b) => room(b) - room(a) || a - b);
  };
  const update = () => {
    const trip = tripOf(tripBox.value), n = mine.length, extra = own.checked ? n : n % 2;
    seats.forEach((seat) => {
      const no = +seat.dataset.seat, taken = gone.includes(no), on = mine.includes(no);
      seat.classList.toggle("gone", taken); seat.classList.toggle("on", on);
      seat.setAttribute("aria-checked", on);
      seat.setAttribute("aria-label", `Seat ${no}${taken ? ", taken" : ""}`);
      taken ? seat.setAttribute("aria-disabled", "true") : seat.removeAttribute("aria-disabled");
    });
    $("[data-count]").textContent = n;
    steps[0].disabled = n <= 1; steps[1].disabled = !free().length;
    const total = fareFor(trip, n, own.checked);
    $("[data-total]").textContent = rupees(total);
    $("[data-sum]").innerHTML = `<span class="hidden">${rupees(total)}</span> for ${n} ${n === 1 ? "person" : "people"}${extra ? `, with ${extra === 1 ? "one room" : extra + " rooms"} for one` : ", sharing rooms"}.`;
    punch(trip, dateBox.value, mine, total);
    const link = new URLSearchParams({ trip: trip.id, people: n, date: dateBox.value });
    link.set("seats", [...mine].sort((a, b) => a - b).join("-"));
    if (own.checked) link.set("own", "1");
    $("[data-take-seats]").href = `ask.html?${link}`;
  };
  const board = (n) => { gone = takenOn(tripOf(tripBox.value), dateBox.value); mine = []; for (let i = Math.max(1, n); i > 0 && free().length; i--) mine.push(free()[0]); update(); };
  const newTrip = () => {
    dateBox.innerHTML = dateOptions(tripOf(tripBox.value));
    const roomy = [...dateBox.options].find((o) => 12 - takenOn(tripOf(tripBox.value), o.value).length >= 2 && !o.disabled);
    if (roomy) roomy.selected = true;
    board(Math.max(2, mine.length));
  };
  const toggle = (no) => {
    if (gone.includes(no)) return;
    if (mine.includes(no)) { if (mine.length > 1) mine = mine.filter((m) => m !== no); } else mine.push(no);
    update();
  };
  seats.forEach((seat) => {
    seat.addEventListener("click", () => toggle(+seat.dataset.seat));
    seat.addEventListener("keydown", (event) => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); toggle(+seat.dataset.seat); } });
  });
  steps.forEach((button) => button.addEventListener("click", () => { +button.dataset.step > 0 ? mine.push(free()[0]) : mine.pop(); update(); }));
  tripBox.addEventListener("change", newTrip);
  dateBox.addEventListener("change", () => board(mine.length));
  own.addEventListener("change", update);
  monthsPick(tripBox, dateBox);
  seatsPick(toggle);
  newTrip();
}

// 6. Enquiry page: check the answers, then show them back. Nothing leaves the page.
const form = $("[data-ask]");
if (form) {
  const field = (name) => form.elements[name];
  const link = new URLSearchParams(location.search);
  if (tripOf(link.get("trip"))) field("trip").value = link.get("trip");
  const fill = () => { field("date").innerHTML = dateOptions(tripOf(field("trip").value), true); };
  fill();
  if ([...field("date").options].some((o) => o.value === link.get("date") && !o.disabled)) field("date").value = link.get("date");
  const room = () => 12 - (field("date").value ? takenOn(tripOf(field("trip").value), field("date").value).length : 0);
  const asked = Number(link.get("people"));
  if (Number.isInteger(asked) && asked >= 1 && asked <= room()) field("people").value = asked;
  else if (room() < 2) field("people").value = 1;
  if (link.get("own") === "1") field("own").checked = true;
  let picked = (link.get("seats") ?? "").split("-").map(Number).filter((n) => n >= 1 && n <= 12);

  const people = () => { const n = Number(field("people").value); return Number.isInteger(n) && n >= 1 && n <= room() ? n : 0; };
  const seatsNow = () => {
    const gone = field("date").value ? takenOn(tripOf(field("trip").value), field("date").value) : [];
    const good = [...new Set(picked)].filter((n) => !gone.includes(n));
    return good.length === people() ? good : Array.from({ length: 12 }, (_, i) => i + 1).filter((n) => !gone.includes(n)).slice(0, people());
  };
  const update = () => {
    const trip = tripOf(field("trip").value), n = people(), fare = fareFor(trip, n, field("own").checked);
    $("[data-estimate]").textContent = n ? `About ${rupees(fare)} for ${n} ${n === 1 ? "person" : "people"}, before flights from India.` : "";
    punch(trip, field("date").value, seatsNow(), fare, field("name").value.trim().slice(0, 24));
  };
  field("trip").addEventListener("change", () => { fill(); picked = []; });
  form.addEventListener("input", (event) => { const box = event.target; if (box.getAttribute("aria-invalid")) { box.removeAttribute("aria-invalid"); const note = $(`#${box.id}-error`); if (note) note.textContent = ""; } update(); });
  form.addEventListener("change", update);
  monthsPick(field("trip"), field("date"));
  seatsPick((no) => {
    const now = seatsNow(), next = now.includes(no) ? now.filter((n) => n !== no) : [...now, no];
    if (!next.length) return;
    picked = next;
    field("people").value = next.length;
    field("people").dispatchEvent(new Event("input", { bubbles: true }));
  });
  update();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const problems = {
      people: people() ? "" : room() < 12 ? `This date has ${room()} seats left.` : "Choose between 1 and 12 travellers.",
      name: field("name").value.trim() ? "" : "Tell us your name.",
      email: field("email").validity.valid ? "" : field("email").value ? "Check this email address." : "Add an email so we could reply.",
    };
    Object.entries(problems).forEach(([name, text]) => { $(`#${name}-error`).textContent = text; text ? field(name).setAttribute("aria-invalid", "true") : field(name).removeAttribute("aria-invalid"); });
    const wrong = Object.keys(problems).find((name) => problems[name]);
    if (wrong) return field(wrong).focus();
    const trip = tripOf(field("trip").value), date = field("date").value;
    const answers = { Trip: `${trip.name}, ${trip.days} days`, Leaves: date ? niceDate(date) : "Not sure yet", Travellers: people(), Seats: date ? list(seatsNow().sort((a, b) => a - b).map(String)) : "", Rooms: field("own").checked ? "One each" : "Sharing", Name: field("name").value.trim(), Email: field("email").value, Note: field("note").value.trim() };
    $("[data-receipt] dl").replaceChildren(...Object.entries(answers).filter(([, value]) => value !== "").map(([name, value]) => {
      const row = document.createElement("div"), term = document.createElement("dt"), said = document.createElement("dd");
      term.textContent = name; said.textContent = value;
      row.append(term, said);
      return row;
    }));
    form.hidden = true;
    ticket.classList.add("torn");
    ticket.inert = true;
    const receipt = $("[data-receipt]");
    receipt.hidden = false;
    receipt.focus({ preventScroll: true });
    receipt.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  });
  $("[data-again]").addEventListener("click", () => { $("[data-receipt]").hidden = true; ticket.classList.remove("torn"); ticket.inert = false; form.hidden = false; field("trip").focus(); });
}

// 7. Trip pages: the dot moves down the line beside the plan, and the map follows.
const days = $("[data-days].days");
if (days) {
  const items = $$(".days-list li", days), lane = $(".lane", days), dot = $("[data-lane-dot]"), marker = $(".marker", days), stops = $$("g[data-stop]", days);
  let now = -1, queued = false;
  const draw = () => {
    queued = false;
    const box = lane.getBoundingClientRect(), middle = innerHeight * .45;
    dot.style.setProperty("--y", Math.max(0, Math.min(box.height - 20, middle - box.top)) + "px");
    const index = Math.max(0, items.findLastIndex((item) => item.getBoundingClientRect().top < middle));
    const stop = +items[index].dataset.stop;
    if (stop === now) return;
    now = stop;
    stops.forEach((g) => g.classList.toggle("now", +g.dataset.stop === stop));
    marker.style.transform = `translate(${stops[stop].dataset.x}px, ${stops[stop].dataset.y}px)`;
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(draw); } }, { passive: true });
  addEventListener("resize", draw);
  draw();
}
const askBar = $("[data-ask-bar]");
if (askBar) {
  // On phones the bar appears once the first Contact us button is gone, and leaves when the last one arrives.
  const first = $(".trip-actions, .hero-buttons"), last = $(".contact");
  const passed = { first: false, last: false };
  const watch = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting, boundingClientRect: box }) => { if (target === first) passed.first = !isIntersecting && box.top < 0; else passed.last = isIntersecting || box.top < 0; });
    askBar.classList.toggle("show", passed.first && !passed.last);
  });
  watch.observe(first);
  watch.observe(last);
}

// 8. Say it out loud, with a voice that is already on the visitor's device.
speechSynthesis?.getVoices();
$$("[data-speak]").forEach((button) => button.addEventListener("click", () => {
  const { speak, lang, tongue } = button.dataset, note = $("[data-speak-note]");
  const short = lang.slice(0, 2);
  const voice = window.speechSynthesis?.getVoices().find((v) => v.lang.replace("_", "-") === lang) ?? window.speechSynthesis?.getVoices().find((v) => v.lang.startsWith(short));
  $$(".talk").forEach((other) => other.classList.remove("talk"));
  button.classList.add("talk");
  setTimeout(() => button.classList.remove("talk"), 1600);
  if (!voice) { note.textContent = `Your device has no ${tongue} voice, so read the spelling under the words.`; return; }
  note.textContent = "";
  const line = new SpeechSynthesisUtterance(speak);
  line.voice = voice; line.lang = voice.lang; line.rate = .85;
  speechSynthesis.cancel();
  speechSynthesis.speak(line);
}));

// 9. Saved trips: kept on this device, and compared side by side.
const savedBox = $("[data-saved]");
let kept = store.get("saved", []);
kept = Array.isArray(kept) ? kept.filter(tripOf) : [];
const showSaved = () => {
  $("[data-saved-count]").textContent = kept.length;
  $$("[data-save]").forEach((button) => {
    const on = kept.includes(button.dataset.save);
    button.setAttribute("aria-pressed", on);
    if (!button.classList.contains("save")) button.textContent = on ? "Saved" : "Save";
  });
  const body = $("[data-saved-body]"), chosen = kept.map(tripOf), base = savedBox.dataset.root;
  if (!chosen.length) { body.innerHTML = "<p>Nothing saved yet. Press the bookmark on a trip, and compare your picks here.</p>"; return; }
  const line = (name, value) => `<tr><th scope="row">${name}</th>${chosen.map((t) => `<td>${value(t)}</td>`).join("")}</tr>`;
  const text = `Kidhar? ${chosen.map((t) => `${t.name}, ${t.days} days, from ${rupees(t.price)}`).join(". ")}. https://devt2401.github.io/kidhar/`;
  body.innerHTML = `<div class="saved-scroll"><table><thead><tr><td></td>${chosen.map((t) => `<th scope="col"><a href="${base}trips/${t.id}.html">${t.name}</a></th>`).join("")}</tr></thead><tbody>
    ${line("Length", (t) => `${t.days} days`)}${line("Price", (t) => rupees(t.price))}${line("Next date", (t) => { const open = upcoming(t).find(([, taken]) => taken < 12); return open ? niceDate(open[0]) : "Ask us"; })}${line("Walking", (t) => t.walking)}${line('<span class="hidden">Remove</span>', (t) => `<button type="button" data-drop="${t.id}" aria-label="Remove ${t.name}">Remove</button>`)}
  </tbody></table></div><div class="saved-tools"><a class="button" href="${base}ask.html?trip=${kept[0]}">Contact us</a><a class="button line" href="https://wa.me/?text=${encodeURIComponent(text)}" rel="noreferrer">Send to a friend</a></div>`;
};
const keep = (id) => {
  kept = kept.includes(id) ? kept.filter((k) => k !== id) : [...kept, id];
  store.set("saved", kept);
  showSaved();
};
const savedButton = $("[data-saved-open]");
$$("[data-save]").forEach((button) => button.addEventListener("click", () => {
  keep(button.dataset.save);
  savedButton.classList.remove("bump"); void savedButton.offsetWidth; savedButton.classList.add("bump");
}));
savedBox.addEventListener("click", (event) => {
  const drop = event.target.closest("[data-drop]");
  if (drop) { keep(drop.dataset.drop); ($("[data-drop]", savedBox) ?? $("[data-saved-close]")).focus(); }
  else if (event.target === savedBox) savedBox.close();
});
savedButton.addEventListener("click", () => savedBox.showModal());
$("[data-saved-close]").addEventListener("click", () => savedBox.close());
showSaved();

// 10. Header, menu and theme.
const nav = $("[data-nav]");
let lastY = scrollY;
const atTop = () => nav.classList.toggle("top", !!hero && scrollY < innerHeight * .6);
atTop();
addEventListener("scroll", () => {
  atTop();
  if (Math.abs(scrollY - lastY) < 6) return;
  nav.classList.toggle("away", scrollY > lastY && scrollY > 300);
  lastY = scrollY;
}, { passive: true });
nav.addEventListener("focusin", () => nav.classList.remove("away"));

const themeSwitch = $("[data-theme-switch]");
const showTheme = () => {
  const light = root.dataset.theme === "light";
  themeSwitch.setAttribute("aria-pressed", light);
  $('meta[name="theme-color"]').content = light ? "#eef0f1" : "#0b0b0c";
};
const switchTheme = () => {
  root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
  try { localStorage.setItem("theme", root.dataset.theme); } catch { /* storage can be blocked */ }
  showTheme();
};
showTheme();
themeSwitch.addEventListener("click", switchTheme);

const menu = $("[data-menu]");
$("[data-menu-open]").addEventListener("click", () => menu.showModal());
$("[data-menu-close]").addEventListener("click", () => menu.close());
menu.addEventListener("click", (event) => { if (event.target.closest("a")) menu.close(); });
