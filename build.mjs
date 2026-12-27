// Turns src/trips.mjs into index.html and one page per trip.
// Run it with: node build.mjs   (no packages to install)
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { trips as written, monthNames } from "./src/trips.mjs";

// Proper typographic apostrophes, so you can type plain ones in trips.mjs.
const trips = JSON.parse(JSON.stringify(written).replaceAll("'", "’"));
const tidy = (html) => html.replace(/>[^<]+</g, (text) => (text.startsWith(">{") || text.startsWith(">[") ? text : text.replaceAll("'", "’")));

const credits = JSON.parse(readFileSync("src/credits.json", "utf8"));
const maps = JSON.parse(readFileSync("src/maps.json", "utf8"));
const rupees = (n) => "₹" + n.toLocaleString("en-IN");
const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

// "April to June, September to October" from [4, 5, 6, 9, 10], including runs that cross New Year.
function monthText(months) {
  const starts = months.filter((m) => !months.includes(m === 1 ? 12 : m - 1));
  return starts.map((start) => {
    let end = start;
    while (months.includes((end % 12) + 1)) end = (end % 12) + 1;
    return start === end ? monthNames[start - 1] : `${monthNames[start - 1]} to ${monthNames[end - 1]}`;
  }).join(", ");
}

const img = (root, name, alt, sizes, extra = "") =>
  `<img src="${root}photos/${name}.webp" srcset="${root}photos/${name}-900.webp 900w, ${root}photos/${name}.webp 1920w" sizes="${sizes}" alt="${alt}" ${extra}>`;

const altFor = (name) => trips.flatMap((t) => t.stops).find((s) => s.photo === name)?.caption ?? "";

// The live address. Canonical links and share previews need the full address, not a relative one.
const site = "https://devt2401.github.io/kidhar/";

// noindex stays on purpose: the company and prices are made up, so they shouldn't turn up in search results.
// Links and share previews still work. A real client site must not have it.
function head(root, file, title, description, preload) {
  const address = site + (file === "index.html" ? "" : file);
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="robots" content="noindex">
<link rel="canonical" href="${address}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Kidhar, a sample website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${address}">
<meta property="og:image" content="${site}share.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The Kidhar home page, with photos of five countries">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#07070b">
<script>try { document.documentElement.dataset.theme = localStorage.getItem("theme") || "dark"; } catch {}</script>
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
${preload ? `<link rel="preload" as="image" href="${root}photos/${preload}.webp" fetchpriority="high">
` : ""}<style>@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; } }</style>
<link rel="stylesheet" href="${root}font.css">
<link rel="stylesheet" href="${root}style.css">
${title.startsWith("Kidhar?") ? '<script src="glass.js" defer></script>\n' : ""}<script src="${root}site.js" defer></script>
${root === "../" ? '<script src="../lens.js" defer></script>' : ""}
</head>`;
}

// The van's seating plan: twelve seats in fours, with an aisle.
const seats = (size = 4.6, step = 6.4, aisle = 3) => [0, 1, 2].flatMap((row) => [0, 1, 2, 3].map((col) =>
  `<rect x="${(col * step).toFixed(1)}" y="${(row * step + (row === 2 ? aisle : 0)).toFixed(1)}" width="${size}" height="${size}" rx=".8" style="--n:${row * 4 + col}"/>`)).join("");
// "Kidhar?" is Hindi for "where to?", so the logo ends in a question mark: a road, and the place it leads to.
const mark = `<svg class="mark" viewBox="0 0 24 30" aria-hidden="true"><path d="M4 9.5a8 8 0 1 1 11.6 7.1c-2.6 1.3-3.6 2.4-3.6 4.6"/><circle cx="12" cy="26.6" r="2.9"/></svg>`;
// The headline font has no Vietnamese D, so we use a plain one and add its bar in CSS.
const letters = (word) => [...word].map((c) => c === "Đ" ? '<i class="big-d">D</i>' : c === "đ" ? '<i class="small-d">d</i>' : `<i>${c === " " ? "&nbsp;" : c}</i>`).join("");

const nav = (root, here = "") => `<header class="nav" data-nav>
  <a class="brand" href="${root}index.html" aria-label="Kidhar, home">Kidhar${mark}</a>
  <nav aria-label="Main">
    <a href="${root}index.html#trips">Trips</a>
    <a href="${root}dates.html"${here === "dates.html" ? ' aria-current="page"' : ""}>Dates</a>
    <a href="${root}prices.html"${here === "prices.html" ? ' aria-current="page"' : ""}>Prices</a>
    <a href="${root}ask.html"${here === "ask.html" ? ' aria-current="page"' : ""}>Ask about a trip</a>
  </nav>
  <button class="theme" type="button" aria-label="Light mode" aria-pressed="false" data-theme-switch><i></i></button>
  <button class="menu-open" type="button" aria-haspopup="dialog" data-menu-open>Menu</button>
</header>
<dialog class="menu" aria-label="Menu" data-menu>
  <div class="menu-top"><span class="brand">Kidhar${mark}</span><button type="button" data-menu-close>Close</button></div>
  <ul class="menu-trips">${trips.map((t) => `<li><a href="${root}trips/${t.id}.html">${t.name}</a></li>`).join("")}</ul>
  <ul>
    <li><a href="${root}dates.html">Dates</a></li>
    <li><a href="${root}prices.html">Prices</a></li>
    <li><a href="${root}ask.html">Ask about a trip</a></li>
  </ul>
</dialog>`;

// The coast and the stops come from src/maps.json, so the map is to scale.
function route(trip) {
  const map = maps.route[trip.id];
  const place = { right: [20, 6, "start"], left: [-20, 6, "end"], "above-left": [-10, -18, "end"], "above-right": [-8, -20, "start"], "below-left": [-6, 34, "end"] };
  return `<svg class="route" viewBox="0 0 480 320" role="img" aria-label="Map of the route from ${trip.stops.map((s) => s.name).join(" to ")}">
    <path class="land" d="${map.land}"/><path class="home" d="${map.home}"/>
    <polyline points="${map.stops.map((p) => p.join(",")).join(" ")}"/>
    ${map.stops.map(([x, y], i) => { const [dx, dy, a] = place[trip.stops[i].label]; return `<g data-stop="${i}" data-x="${x}" data-y="${y}"><circle cx="${x}" cy="${y}" r="6"/><text x="${x + dx}" y="${y + dy}" text-anchor="${a}">${trip.stops[i].name}</text></g>`; }).join("\n    ")}
    <circle class="marker" r="11" style="transform:translate(${map.stops[0][0]}px,${map.stops[0][1]}px)"/>
  </svg>`;
}

// A trip's country with its route, for the big panels on the home page.
const outline = (trip) => `<svg class="outline" viewBox="0 0 360 360" aria-hidden="true">
    <path d="${maps.country[trip.id].path}"/>
    <polyline points="${maps.country[trip.id].stops.map((p) => p.join(",")).join(" ")}"/>
    ${maps.country[trip.id].stops.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7"/>`).join("")}
  </svg>`;

// The world map: one curved line from Mumbai to the first stop of each trip.
function world() {
  const [fx, fy] = maps.world.from;
  const side = { turkiye: [0, -16, "middle"], vietnam: [14, 5, "start"], morocco: [-12, -10, "end"], egypt: [-14, 16, "end"], peru: [-16, 5, "end"] };
  return `<svg class="world" viewBox="0 0 1000 440" aria-hidden="true">
    <path class="land" d="${maps.world.land}"/>
    ${trips.map((t) => { const { path, at: [x, y] } = maps.world.to[t.id]; const [dx, dy, a] = side[t.id]; const lift = Math.hypot(x - fx, y - fy) * 0.28; return `<g data-name="${t.name}" style="--h:${t.hue}"><path class="country" d="${path}"/><path class="arc" d="M${fx} ${fy}Q${((fx + x) / 2).toFixed(1)} ${((fy + y) / 2 - lift).toFixed(1)} ${x} ${y}"/><circle cx="${x}" cy="${y}" r="5"/><text x="${x + dx}" y="${y + dy}" text-anchor="${a}">${t.name}</text></g>`; }).join("\n    ")}
    <circle class="start" cx="${fx}" cy="${fy}" r="5"/><text class="start" x="${fx}" y="${fy + 24}" text-anchor="middle">Mumbai</text>
  </svg>`;
}

// Balloons lifted out of the photo so they can drift. x, y and width are % of the photo.
const balloons = [["b", 61.5, 20, 3.5, 1], ["c", 66.5, 26, 3.2, 1.6], ["d", 71, 9, 4.2, 2.3], ["e", 79.5, 19.5, 2.9, 1.3], ["a", 88.5, 7.5, 2.9, 1.8], ["f", 55.3, 40, 2.2, .7]];

function days(root, trip, title, more = "") {
  const photos = [...new Set(trip.stops.map((s) => s.photo))];
  return `<section class="days" id="days" data-days>
  <h2>${title}</h2>
  <div class="days-side">
    <div class="days-stick">
      <figure class="days-photo">
        <div>${photos.map((p) => img(root, p, altFor(p), "(max-width: 860px) 1px, 60vw", `loading="lazy" data-photo="${p}"${p === trip.stops[0].photo ? ' class="on"' : ""}`)).join("\n        ")}</div>
        <figcaption>${trip.stops[0].caption}</figcaption>
      </figure>
      ${route(trip)}
      <nav class="day-track" style="--step:${100 / trip.days.length}%" aria-label="Jump to a day">
        ${trip.days.map(([stop, name], i) => `<a href="#day-${i + 1}" aria-label="Day ${i + 1}, ${trip.stops[stop].name}: ${name}">${String(i + 1).padStart(2, "0")}</a>`).join("")}
      </nav>
    </div>
  </div>
  <div class="days-list">
    <ol>
      ${trip.days.map(([stop, name, text], i) => `<li id="day-${i + 1}" tabindex="-1" data-stop="${stop}" data-photo="${trip.stops[stop].photo}" data-caption="${trip.stops[stop].caption}">
        ${i === 0 || trip.days[i - 1][0] !== stop ? img(root, trip.stops[stop].photo, trip.stops[stop].caption, "(max-width: 860px) 100vw, 1px", 'class="day-photo" loading="lazy"') : ""}
        <p class="day-n">Day ${i + 1}, ${trip.stops[stop].name}</p>
        <h3>${name}</h3>
        <p>${text}</p>
      </li>`).join("\n      ")}
    </ol>
    ${more}
  </div>
</section>`;
}

const included = `<section class="included" id="included">
  <h2>What the price covers</h2>
  <div class="covers">
    <div>
      <h3>We pay for</h3>
      <ul>
        <li>Hotels, with breakfast every day</li>
        <li>Flights, trains and the van between stops</li>
        <li>Airport rides at both ends</li>
        <li>A guide who stays with the group</li>
        <li>Entry tickets for places in the day plan</li>
      </ul>
    </div>
    <div>
      <h3>You pay for</h3>
      <ul>
        <li>Flights from India and back</li>
        <li>Your visa and travel insurance</li>
        <li>Lunches and dinners, unless the day plan says so</li>
        <li>Extras you choose, like a balloon ride</li>
      </ul>
    </div>
  </div>
</section>`;

const postcard = `<div class="postcard wide" data-postcard>
  ${trips.map(t => `<img loading="lazy" src="photos/${t.panel}-900.webp" alt="" style="object-position:${t.panelFocus}" data-view="${t.id}">`).join("")}
  <span></span>
</div>`;
const ask = (chosen) => `<section class="ask" id="ask">
  <div class="ask-intro">
    <h1>Ask about a trip</h1>
    <p>Tell us where and when. This is a sample form, so nothing you type is sent or saved.</p>
    <div class="ticket" aria-hidden="true" data-ticket>
      <div class="ticket-main">
        <p class="ticket-brand">Kidhar${mark}</p>
        <p class="ticket-way"><b>BOM</b><svg viewBox="0 0 90 20"><path d="M4 16Q45 -8 86 16"/></svg><b data-t="code">IST</b></p>
        <dl><div><dt>Traveller</dt><dd data-t="name">You</dd></div><div><dt>Month</dt><dd data-t="month"></dd></div></dl>
      </div>
      <div class="ticket-stub"><svg viewBox="0 0 23.8 20.4">${seats()}</svg><p data-t="people"></p><p>Sample, not a real ticket</p></div>
    </div>
  </div>
  <!-- method="dialog" outside a dialog does nothing. Without it, a visitor with no JavaScript would put their details in the page address. -->
  <form method="dialog" novalidate data-ask>
    ${postcard}
    <div class="field wide">
      <label for="trip">Trip</label>
      <select id="trip" name="trip">${trips.map((t) => `<option value="${t.id}"${t.id === chosen ? " selected" : ""}>${t.name}, ${t.days.length} days</option>`).join("")}</select>
    </div>
    <div class="field">
      <label for="month">Month</label>
      <select id="month" name="month"></select>
    </div>
    <div class="field">
      <label for="people">Travellers</label>
      <input id="people" name="people" type="number" inputmode="numeric" min="1" max="12" value="2" required aria-describedby="people-error">
      <p class="error" id="people-error"></p>
    </div>
    <div class="field wide">
      <label for="name">Your name</label>
      <input id="name" name="name" autocomplete="name" required aria-describedby="name-error">
      <p class="error" id="name-error"></p>
    </div>
    <div class="field">
      <label for="email">Email</label>
      <input id="email" name="email" type="email" autocomplete="email" required aria-describedby="email-error">
      <p class="error" id="email-error"></p>
    </div>
    <div class="field">
      <label for="phone">Phone (optional)</label>
      <input id="phone" name="phone" type="tel" autocomplete="tel">
    </div>
    <div class="field wide">
      <label for="note">Anything we should know? (optional)</label>
      <textarea id="note" name="note" rows="3"></textarea>
    </div>
    <label class="check wide"><input type="checkbox" name="own"> Everyone gets their own room</label>
    <div class="send wide">
      <p class="estimate wide" aria-live="polite" data-estimate></p>
      <button class="button" type="submit">Preview my enquiry</button>
      <noscript><p>This form needs JavaScript to work.</p></noscript>
      <p>This only shows you a preview. It isn't sent.</p>
    </div>
  </form>
  <div class="receipt" hidden tabindex="-1" data-receipt>
    <h2>Your enquiry</h2>
    <dl></dl>
    <p>Nothing was sent. On a real site, this would now go to the travel company.</p>
    <button class="button quiet" type="button" data-again>Change my answers</button>
  </div>
</section>`;

const foot = (root) => `<footer>
  <p class="brand">Kidhar${mark}</p>
  <ul>${trips.map((t) => `<li><a href="${root}trips/${t.id}.html">${t.name}</a></li>`).join("")}</ul>
  <div>
    <p>Kidhar is a sample website designed and built by <a href="https://github.com/devt2401">Devavrat Tiwari</a>. The company, trips and prices are made up. The photos are real.</p>
    <details>
      <summary>Photo credits</summary>
      <p>The photos were resized and some are cropped. In the big Cappadocia photo on the home page, the balloons were cut out so they can move. Our edited copies of CC BY-SA photos are shared under the same licence as the original.</p>
      <ul>${credits.map((c) => `<li><a href="${c.source}">${c.title}</a> by ${c.creator}, <a href="${c.terms}">${c.license}</a></li>`).join("")}</ul>
    </details>
  </div>
</footer>
</body>
</html>`;

// ---------- Sections used on more than one page, or on their own page ----------
const tripData = `<script type="application/json" id="trip-data">${JSON.stringify(trips.map(({ id, name, price, single, months, code, hue, stops }) => ({ id, name, price, single, months, code, hue, route: stops.map(s => s.name).join(" → ") })))}</script>`;

const datesSection = `<section class="dates" id="dates">
  <div class="dates-top">
    <h1>When can you go?</h1>
    <p class="dates-answer" aria-live="polite" data-answer>Pick a month to see which trips run.</p>
    <a class="button" href="ask.html" data-ask-month hidden></a>
  </div>
  ${world()}
  <div class="year" data-year>
    <div class="year-months" role="group" aria-label="Month">
      ${monthNames.map((m, i) => `<button type="button" aria-pressed="false" data-month="${i + 1}" aria-label="${m}"><span class="long">${m.slice(0, 3)}</span><span class="short">${m[0]}</span></button>`).join("")}
    </div>
    ${trips.map((t) => `<div class="year-row" style="--h:${t.hue}" data-months="${t.months.join(" ")}" data-name="${t.name}">
      <a href="trips/${t.id}.html">${t.name}</a>
      <p class="hidden">${monthText(t.months)}</p>
      <div class="year-cells" aria-hidden="true">${monthNames.map((_, i) => `<i class="${t.months.includes(i + 1) ? "open" : ""}${t.months.includes(i + 1) && !t.months.includes(i || 12) ? " start" : ""}${t.months.includes(i + 1) && !t.months.includes(((i + 1) % 12) + 1) ? " end" : ""}"></i>`).join("")}</div>
    </div>`).join("\n    ")}
  </div>
  <div class="available" hidden data-available>
    ${trips.map(t => `<a href="trips/${t.id}.html" data-option="${t.name}"><img loading="lazy" src="photos/${t.panel}-900.webp" alt=""><span>${t.name}<small>${t.days.length} days · from ${rupees(t.price)}</small></span></a>`).join("")}
  </div>
</section>`;

const matchSection = `<section class="match" id="match" data-match>
  <h2>Which trip suits you?</h2>
  <div class="match-controls">
    <div class="likes" role="group" aria-label="What you like">
      ${["Old cities", "Sea", "Mountains", "Ruins", "Food", "Desert"].map((l) => `<button type="button" aria-pressed="false" data-like="${l}">${l}</button>`).join("")}
    </div>
    <div class="budget">
      <label for="budget">Most you'd spend, per person</label>
      <output for="budget" data-budget></output>
      <input id="budget" type="range" min="90000" max="220000" step="5000" value="220000">
    </div>
  </div>
  <p class="match-answer" aria-live="polite" data-match-answer></p>
  <ol class="match-list">
    ${trips.map((t) => `<li data-trip="${t.id}" data-likes="${t.likes.join("|")}" style="--h:${t.hue};view-transition-name:row-${t.id}">
      <a href="trips/${t.id}.html"><img src="photos/${t.photo}-900.webp" alt="" loading="lazy"><strong>${t.name}</strong></a>
      <p class="match-likes">${t.likes.map((l) => `<span data-l="${l}">${l}</span>`).join(", ")}</p>
      <p>${t.days.length} days</p>
      <p>${t.walking} walking</p>
      <p>${rupees(t.price)}</p>
    </li>`).join("\n    ")}
  </ol>
</section>`;

const vanSection = (h, more = "") => `<section class="prices" id="prices" data-prices>
  <div class="prices-form">
    <${h}>One van, 12 seats</${h}>
    <p>That's the whole group. Pick a seat to see a sample price.</p>
    <div class="field"><label for="price-trip">Trip</label>
      <select id="price-trip">${trips.map((t) => `<option value="${t.id}">${t.name}</option>`).join("")}</select></div>
    ${postcard}
    <div class="stepper" role="group" aria-label="Travellers">
      <span>Travellers</span>
      <button type="button" data-step="-1" aria-label="One traveller fewer">−</button>
      <output data-count>2</output>
      <button type="button" data-step="1" aria-label="One traveller more">+</button>
    </div>
    <label class="check"><input type="checkbox" data-own-room> Everyone gets their own room</label>
    <div class="total">
      <strong data-total aria-hidden="true"></strong>
      <span data-sum aria-live="polite"></span>
    </div>
    <a class="button dark" href="ask.html" data-take-seats>Ask for these seats</a>
    <p class="small">Sample prices, without flights from India.</p>
    ${more}
  </div>
  <svg class="van" viewBox="0 0 640 300" role="img" aria-label="A van seen from above with 12 passenger seats. Use the plus and minus buttons to fill them." data-van>
    <defs><linearGradient id="paint"><stop stop-color="#ff9a5c"/><stop offset=".55" stop-color="#ffb93a"/><stop offset="1" stop-color="#ffd24a"/></linearGradient><linearGradient id="beam"><stop stop-color="#ffe9a8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></linearGradient></defs>
    <path class="road" d="M-30 -26H1700M-30 326H1700"/>
    <path class="beam" d="M604 66 1040 -40V150L610 96ZM610 204 1040 150V340L604 234Z" fill="url(#beam)"/>
    <rect class="wheel" x="96" y="14" width="74" height="22" rx="8"/><rect class="wheel" x="96" y="264" width="74" height="22" rx="8"/>
    <rect class="wheel" x="462" y="14" width="74" height="22" rx="8"/><rect class="wheel" x="462" y="264" width="74" height="22" rx="8"/>
    <path class="body" fill="url(#paint)" d="M44 28H530c56 0 88 44 88 122s-32 122-88 122H44c-14 0-24-10-24-24V52c0-14 10-24 24-24Z"/>
    <path class="glass" d="M540 50c26 20 40 54 40 100s-14 80-40 100"/>
    ${[[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2], [3, 0], [3, 1], [3, 2]].map(([col, row]) => { const x = 366 - col * 98, y = [52, 112, 198][row]; return `<g class="seat" data-seat><rect x="${x}" y="${y}" width="58" height="50" rx="5"/><path class="back" d="M${x + 11} ${y + 9}v32"/></g>`; }).join("\n    ")}
    <g class="crew"><rect x="466" y="52" width="54" height="50" rx="5"/><rect x="466" y="198" width="54" height="50" rx="5"/><text x="493" y="83" text-anchor="middle">Driver</text><text x="493" y="229" text-anchor="middle">Guide</text></g>
  </svg>
</section>`;

const nextSection = `<section class="next">
  <h2>After you ask</h2>
  <ol>
    <li><h3>We reply with dates</h3><p>You get the departures for your month and the seats left on each.</p></li>
    <li><h3>We talk it through</h3><p>Food, fitness, rooms, visas. Ask us anything before you decide.</p></li>
    <li><h3>You hold your seats</h3><p>Pay a deposit when you're ready. Until then you owe nothing.</p></li>
  </ol>
</section>`;

const questionsSection = `<section class="questions">
  <h2>Good to know</h2>
  <div>
    <details><summary>Can I come on my own?</summary><p>Yes. If you come alone, the price above includes your own room.</p></details>
    <details><summary>How fit do I need to be?</summary><p>You should be comfortable walking for two or three hours with breaks. Peru is harder, because Cusco is about 3,400 metres above sea level.</p></details>
    <details><summary>Is there vegetarian food?</summary><p>Yes, on every trip. Tell us about Jain, vegan or allergy needs when you ask, so we can check each stop.</p></details>
    <details><summary>Do you arrange visas?</summary><p>You apply yourself. We send the hotel and travel papers you need, and tell you where to find the official form.</p></details>
    <details><summary>What if the weather is bad?</summary><p>The guide swaps days around when that helps. Balloon flights and boat trips only go when the operator says it's safe.</p></details>
  </div>
</section>`;

// A small page: header, one or two sections, footer.
const page = (file, title, description, body) => writeFileSync(file, tidy(`${head("", file, `${title} | Kidhar`, description, "")}
<body class="inner">
<a class="skip" href="#main">Skip to the page</a>
${nav("", file)}
<main id="main">
${body}
</main>
${tripData}
${foot("")}`));

// ---------- Home ----------
const shots = [...new Map(trips.flatMap((t) => t.stops).map((s) => [s.photo, s])).values()];
// Use the same route on the trip cover and the itinerary.
function routeStrip(trip, linked = false) {
  const stops = trip.stops.map((stop, index) => {
    const day = trip.days.findIndex(([city]) => city === index) + 1;
    const label = `<small>Day ${day}</small>${stop.name}`;
    return linked ? `<a href="#day-${day}">${label}</a>` : `<span>${label}</span>`;
  });
  return linked
    ? `<nav class="journey" aria-label="Jump to a day in the itinerary">${stops.join("")}</nav>`
    : `<div class="journey">${stops.join("")}</div>`;
}
const first = trips[0];

const home = `${head("", "index.html", "Kidhar? Five small group trips a year", "Five small group trips from India, planned day by day. A sample travel website for a made-up company.", "")}
<body>
<a class="skip" href="#trips">Skip to the trips</a>
${nav("")}
<main>
<div class="opening" data-hero>
  <canvas data-globe aria-hidden="true"></canvas>
  <div class="picker" role="group" aria-label="Choose a trip to look at">
    ${trips.map((t, i) => `<button type="button" aria-pressed="${i === 0}" data-pick="${t.id}" style="--h:${t.hue}" data-name="${t.name}" data-zone="${t.zone}" data-place="${t.place}" data-say="${t.ask}" data-photo="photos/${t.id === "turkiye" ? "istanbul" : t.photo}.webp" data-city="${t.stops[0].name}" data-lng="${t.stops[0].lng}" data-lat="${t.stops[0].lat}"><img src="photos/${t.photo}-900.webp" alt="" style="--at:${t.crop[0]}%;object-position:50% ${t.crop[1]}%"><b>${t.name}</b><span>${t.days.length} days<i>from ${rupees(t.price)}</i></span>${outline(t)}</button>`).join("\n    ")}
  </div>
  <h1 aria-label="Kidhar?" data-word><span class="layer" aria-hidden="true" data-photo="photos/cappadocia-sky.webp"><span style="background-image:var(--shade),url(photos/cappadocia-sky.webp)">${letters("Kidhar?")}</span><span class="frost">${letters("Kidhar?")}</span></span></h1>
  <div class="opening-words">
    <p class="opening-line">Five trips <span class="cap" aria-hidden="true">${trips.map((t, i) => `<img src="photos/${t.panel}-900.webp" alt="" style="object-position:${t.panelFocus}" data-for="${t.id}"${i ? ' loading="lazy"' : ' class="on"'}>`).join("")}</span> a&nbsp;year.<br>Twelve seats <span class="cap cap-seats" aria-hidden="true"><svg viewBox="0 0 23.8 20.4">${seats()}</svg></span> each.</p>
    <p data-clock>Kidhar is Hindi for “where to?”</p>
    <div class="explore">
      <a class="button" href="trips/${first.id}.html" data-hero-link>See the ${first.name} trip</a>
      <button data-shift="-1" aria-label="Previous destination"></button>
      <button data-shift="1" aria-label="Next destination"></button>
    </div>
  </div>
</div>
<section class="scene" data-scene>
  <div class="scene-stick">
    <div class="sky"><div class="frame">
      <img src="photos/cappadocia-sky.webp" alt="${altFor(first.photo)}" loading="lazy">
      ${balloons.map(([id, x, y, w, speed]) => `<span style="left:${x}%;top:${y}%;width:${w}%;--speed:${speed}"><img src="photos/balloons/${id}.webp" alt="" loading="lazy"></span>`).join("")}
    </div></div>
    <div class="scene-copy">
      <span>Cappadocia, Türkiye</span>
      <p>One van. One guide.<br>Twelve travellers.</p>
      <a class="scene-link" href="#trips">Explore all five trips ↓</a>
    </div>
  </div>
</section>

<section class="trips" id="trips" data-trips>
<div class="trips-stick"><div class="trips-track">
  <h2>The five trips</h2>
  ${trips.map((t) => `<article class="trip trip-${t.id}" id="panel-${t.id}" style="--h:${t.hue}">
    <a href="trips/${t.id}.html">
      <div class="trip-photo" style="view-transition-name:${t.id}">${img("", t.panel, altFor(t.panel), "(max-width: 860px) 100vw, 76vw", `loading="lazy" decoding="async" style="object-position:${t.panelFocus}"`)}</div>
      ${routeStrip(t)}
      <div class="trip-words">
        <h3>${t.name}</h3>
        <p>${t.line}</p>
        <p class="trip-facts">${t.days.length} days, from ${rupees(t.price)}</p>
        ${outline(t)}
      </div>
    </a>
  </article>`).join("\n  ")}
</div></div>
</section>

${vanSection("h2", `<p><a href="prices.html">See what the price covers</a></p>`)}

<section class="gallery" id="gallery" aria-label="Photos" data-gallery>
  <h2>Along the way</h2>
  <div class="strip" tabindex="0" role="group" aria-label="Photos, scroll sideways">
    ${shots.map((s, i) => `<figure><button type="button" data-shot="${i}" data-large="photos/${s.photo}.webp" data-text="${s.caption}">${img("", s.photo, s.caption, "(max-width: 640px) 80vw, 40vw", 'loading="lazy" decoding="async"')}</button><figcaption>${s.caption}</figcaption></figure>`).join("\n    ")}
  </div>
  <div class="ring-controls" hidden data-ring-controls>
    <p aria-live="polite"></p>
    <button type="button" class="button line" data-turn="-1">Previous</button><button type="button" class="button line" data-turn="1">Next</button>
  </div>
  <dialog class="viewer" aria-label="Photo" data-viewer>
    <img src="photos/${shots[0].photo}-900.webp" alt="" loading="lazy"><p></p>
    <div><button type="button" class="button quiet" data-move="-1">Previous</button><button type="button" class="button quiet" data-move="1">Next</button><button type="button" class="button" data-close>Close</button></div>
  </dialog>
</section>

<section class="asks" aria-hidden="true">
  <p>${[["Kidhar?", 84], ...trips.map((t) => [t.ask, t.hue])].map(([word, hue]) => `<span style="--h:${hue}">${letters(word)}</span>`).join(" ")}</p>
</section>

<a class="closing" href="ask.html"><h2>Where would you like to go first?</h2><span class="button">Ask about a trip</span></a>
</main>
${tripData}
<script src="globe-dots.js" defer></script>
<script src="globe.js" defer></script>
${foot("")}`;

writeFileSync("index.html", tidy(home));

// ---------- Dates, prices and enquiry ----------
page("dates.html", "Dates", "See which of the five trips run each month, and find one that suits what you like and your budget. A sample travel website.", `${datesSection}\n${matchSection}`);
page("prices.html", "Prices", "Pick a trip and seats in the van to see a sample price, and read what it covers. A sample travel website.", `${vanSection("h1")}\n${included}`);
page("ask.html", "Ask about a trip", "Try the enquiry form on this sample travel website. Nothing you type is sent or saved.", `${ask(first.id)}\n${nextSection}\n${questionsSection}`);

// ---------- One page per trip ----------
mkdirSync("trips", { recursive: true });
trips.forEach((t, i) => {
  const next = trips[(i + 1) % trips.length];
  const count = words[t.days.length];
  const html = `${head("../", `trips/${t.id}.html`, `${t.name} in ${t.days.length} days | Kidhar`, `${t.line} See the ${t.days.length}-day plan, route map and packing list on this sample travel website.`, t.photo)}
<body style="--h:${t.hue}">
<a class="skip" href="#days">Skip to the day plan</a>
${nav("../")}
<main>
<div class="hero trip-hero">
  <div class="offer">
    <h1 aria-label="${t.name}">${[...t.name].map((c, i) => `<span aria-hidden="true" style="--i:${i}">${c}</span>`).join("")}</h1>
    <p>${t.line}</p>
    <a class="button" href="../ask.html?trip=${t.id}">Ask about ${t.name}</a>
  </div>
  <div class="trip-hero-photo" style="view-transition-name:${t.id}">${img("../", t.photo, altFor(t.photo), "100vw", `fetchpriority="high" style="object-position:${t.focus}"`)}${routeStrip(t, true)}</div>
</div>
<dl class="facts">
  <div><dt>Length</dt><dd>${t.days.length} days</dd></div>
  <div><dt>Runs</dt><dd>${monthText(t.months)}</dd></div>
  <div><dt>Sample price</dt><dd>${rupees(t.price)} each, sharing a room. <a href="../prices.html?trip=${t.id}">Calculate your price</a></dd></div>
  <div><dt>Own room</dt><dd>${rupees(t.single)} more</dd></div>
</dl>
${days("../", t, `${count[0].toUpperCase() + count.slice(1)} days, ${words[t.stops.length]} stops`, `<div class="plan-tools"><button class="button dark" type="button" data-print>Print the day plan</button><button class="button line" type="button" data-copy>Copy the link</button></div>`)}
<section class="food">
  <h2>Eat this</h2>
  <dl>${t.food.map(([dish, text]) => `<div><dt>${dish}</dt><dd>${text}</dd></div>`).join("")}</dl>
</section>
<section class="pack" data-pack="${t.id}">
  <div><h2>Pack for ${t.name}</h2><p data-pack-count aria-live="polite"></p></div>
  <ul>${t.pack.map((p) => `<li><label><input type="checkbox"> <span>${p}</span></label></li>`).join("")}</ul>
</section>
<a class="next-trip" href="${next.id}.html" style="--h:${next.hue}">
  ${img("../", next.photo, "", "100vw", `loading="lazy" style="object-position:${next.focus}"`)}
  <span>Next, ${next.name}</span>
</a>
</main>
<div class="ask-bar" data-ask-bar><span>From ${rupees(t.price)}</span><a class="button" href="../ask.html?trip=${t.id}">Ask about ${t.name}</a></div>
${tripData}
${foot("../")}`;
  writeFileSync(`trips/${t.id}.html`, tidy(html));
});
console.log(`Built 4 pages and ${trips.length} trip pages.`);
