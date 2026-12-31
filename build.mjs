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
const cap = (word) => word[0].toUpperCase() + word.slice(1);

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

const site = "https://devt2401.github.io/kidhar/";
const count = words[trips.length];
const day = (date) => new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const back = (date, days) => new Date(Date.parse(date + "T00:00:00Z") + (days - 1) * 864e5).toISOString().slice(0, 10);
const routeOf = (trip) => trip.stops.map((s) => s.name).join(", ");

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
<meta property="og:image:alt" content="The Kidhar home page: the word Kidhar? answered by a country over its photo">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b0d0c">
<script>try { document.documentElement.dataset.theme = localStorage.getItem("theme") || "dark"; } catch {}</script>
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="preload" as="font" type="font/woff2" href="${root}archivo.woff2" crossorigin>
${preload ? `<link rel="preload" as="image" href="${root}photos/${preload}.webp" imagesrcset="${root}photos/${preload}-900.webp 900w, ${root}photos/${preload}.webp 1920w" imagesizes="100vw" fetchpriority="high">\n` : ""}<link rel="stylesheet" href="${root}style.css">
<script src="${root}site.js" defer></script>
</head>`;
}

// ---------- Small drawings, all in one stroke ----------
const icon = (path) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const icons = {
  up: icon("M6 15l6-6 6 6"), down: icon("M6 9l6 6 6-6"), left: icon("M15 6l-6 6 6 6"), right: icon("M9 6l6 6-6 6"),
  minus: icon("M6 12h12"), plus: icon("M6 12h12M12 6v12"),
  save: icon("M7 4h10v16l-5-4-5 4z"), sound: icon("M5 10v4h3l4 4V6L8 10zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"),
};
const mark = `<svg class="mark" viewBox="0 0 24 30" aria-hidden="true"><path d="M4 9.5a8 8 0 1 1 11.6 7.1c-2.6 1.3-3.6 2.4-3.6 4.6"/><circle cx="12" cy="26.6" r="2.9"/></svg>`;
const saveButton = (trip) => `<button class="save" type="button" aria-pressed="false" data-save="${trip.id}" aria-label="Save ${trip.name}">${icons.save}</button>`;

const nav = (root, here = "") => {
  const link = (file, text) => `<a href="${root}${file}"${here === file ? ' aria-current="page"' : ""}>${text}</a>`;
  return `<header class="nav" data-nav>
  <a class="brand" href="${root}index.html" aria-label="Kidhar, home">Kidhar${mark}</a>
  <nav aria-label="Main">
    <a href="${root}index.html#trips">Trips</a>
    ${link("dates.html", "Dates")}
    ${link("prices.html", "Prices")}
  </nav>
  <button class="saved-open" type="button" aria-haspopup="dialog" data-saved-open>Saved <b data-saved-count>0</b></button>
  <button class="theme" type="button" aria-label="Light mode" aria-pressed="false" data-theme-switch><i></i></button>
  <a class="button nav-contact" href="${root}ask.html"${here === "ask.html" ? ' aria-current="page"' : ""}>Contact us</a>
  <button class="menu-open" type="button" aria-haspopup="dialog" data-menu-open>Menu</button>
</header>
<dialog class="menu" aria-label="Menu" data-menu>
  <div class="menu-top"><span class="brand">Kidhar${mark}</span><button class="button line" type="button" data-menu-close>Close</button></div>
  <ul class="menu-trips">${trips.map((t) => `<li><a href="${root}trips/${t.id}.html">${t.name}<span lang="hi">${t.hindi}</span></a></li>`).join("")}</ul>
  <ul class="menu-pages">
    <li><a href="${root}dates.html">Dates</a></li>
    <li><a href="${root}prices.html">Prices</a></li>
    </ul>
  <a class="button" href="${root}ask.html">Contact us</a>
</dialog>
<dialog class="saved" aria-labelledby="saved-title" data-saved data-root="${root}">
  <div class="menu-top"><h2 id="saved-title">Saved trips</h2><button class="button line" type="button" data-saved-close>Close</button></div>
  <div data-saved-body></div>
</dialog>`;
};

const tripData = `<script type="application/json" id="trip-data">${JSON.stringify(trips.map((t) => ({ id: t.id, name: t.name, hindi: t.hindi, price: t.price, single: t.single, months: t.months, code: t.code, days: t.days.length, hero: t.hero, line: t.line, caption: t.stops.find((s) => s.photo === t.hero).caption, city: t.stops[0].name, zone: t.zone, stops: t.stops.map((s) => s.name), leaves: t.leaves, walking: t.walking, likes: t.likes })))}</script>`;

const foot = (root) => `<footer>
  <p class="brand">Kidhar${mark}</p>
  <ul>${trips.map((t) => `<li><a href="${root}trips/${t.id}.html">${t.name}</a></li>`).join("")}</ul>
  <div>
    <p>Kidhar is a sample website designed and built by <a href="https://github.com/devt2401">Devavrat Tiwari</a>. The company, trips, dates and prices are made up. The photos are real.</p>
    <details>
      <summary>Photo credits${icons.down}</summary>
      <p>The photos were resized and some are cropped. Faint one-colour prints of them sit behind the contact bands. Our edited copies of CC BY-SA photos are shared under the same licence as the original.</p>
      <ul>${credits.map((c) => `<li><a href="${c.source}">${c.title}</a> by ${c.creator}, <a href="${c.terms}">${c.license}</a></li>`).join("")}</ul>
    </details>
  </div>
</footer>
${tripData}
</body>
</html>`;

// ---------- Departures ----------
const departures = trips.flatMap((t) => t.leaves.map(([date, taken]) => ({ t, date, taken }))).sort((a, b) => a.date.localeCompare(b.date));
const seatDots = (taken) => `<span class="dots" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i${i < taken ? ' class="gone"' : ""}></i>`).join("")}</span>`;
const left = (taken) => (taken === 12 ? "Full" : `${12 - taken} left`);
const row = (root, { t, date, taken }, own = false) => `<li data-date="${date}" data-trip="${t.id}">
      <a${taken === 12 ? ' class="full"' : ""} href="${root}ask.html?trip=${t.id}&date=${date}">
        <time datetime="${date}">${day(date)}</time>
        <b>${own ? "back " + day(back(date, t.days.length)) : t.name}</b>
        <span class="via">${routeOf(t)}</span>
        <span class="length">${t.days.length} days</span>
        <span class="left">${seatDots(taken)}${left(taken)}</span>
        <span class="fare-from">${rupees(t.price)}</span>
      </a>${own ? `<button class="button line" type="button" data-calendar="${date}">Add to calendar</button>` : ""}
    </li>`;
const board = (root, list, extra = "") => `<ol class="board" data-board ${extra}>
    ${list.map((d) => row(root, d)).join("\n    ")}
  </ol>`;

// ---------- The ticket and the van ----------
const ticket = `<div class="ticket" data-ticket>
  <div class="ticket-main">
    <p class="ticket-top" aria-hidden="true"><span class="brand">Kidhar${mark}</span><span lang="hi">किधर?</span></p>
    <p class="ticket-way" aria-hidden="true"><b>BOM</b><svg viewBox="0 0 90 20"><path d="M4 16Q45 -8 86 16"/></svg><b data-t="code"></b></p>
    <p class="ticket-hint" aria-hidden="true">Pick your month and seats</p>
    <div class="punch" role="group" aria-label="Pick your month" data-t="months">${monthNames.map((m) => `<button type="button" disabled>${m.slice(0, 3)}</button>`).join("")}</div>
    <div class="punch" role="group" aria-label="Pick your seats" data-t="seats">${Array.from({ length: 12 }, (_, i) => `<button type="button" disabled>${i + 1}</button>`).join("")}</div>
  </div>
  <div class="ticket-stub" aria-hidden="true"><p data-t="name"></p><p data-t="date"></p><strong data-t="fare"></strong><small>Sample, not a real ticket</small></div>
</div>`;

// Seats in rows of three across, front to back, like the van itself.
const van = `<svg class="van" viewBox="0 0 640 300" role="group" aria-label="A van seen from above. Pick your seats." data-van>
    <defs><linearGradient id="van-sky" x1="0" y1="0" x2=".35" y2="1"><stop class="sky-dusk"/><stop class="sky-paint" offset=".52"/><stop class="sky-glow" offset="1"/></linearGradient></defs>
    <rect class="tyre" x="96" y="12" width="74" height="22" rx="7"/><rect class="tyre" x="96" y="266" width="74" height="22" rx="7"/>
    <rect class="tyre" x="462" y="12" width="74" height="22" rx="7"/><rect class="tyre" x="462" y="266" width="74" height="22" rx="7"/>
    <path class="body" d="M44 26H530c60 0 92 46 92 124s-32 124-92 124H44c-15 0-26-11-26-26V52c0-15 11-26 26-26Z"/>
    <path class="floor" d="M46 42H452V258H46c-6 0-10-4-10-10V52c0-6 4-10 10-10Z"/>
    <path class="glass" d="M536 46c30 22 46 58 46 104s-16 82-46 104l-22-14c18-24 27-54 27-90s-9-66-27-90Z"/>
    ${Array.from({ length: 12 }, (_, i) => { const x = 372 - Math.floor(i / 3) * 104, y = [52, 112, 198][i % 3]; return `<g class="seat" role="checkbox" tabindex="0" aria-checked="false" aria-label="Seat ${i + 1}" data-seat="${i + 1}"><rect x="${x}" y="${y}" width="62" height="50" rx="9"/><path class="back" d="M${x + 11} ${y + 10}v30"/><text x="${x + 37}" y="${y + 32}" text-anchor="middle">${i + 1}</text></g>`; }).join("\n    ")}
    <g class="crew"><rect x="462" y="52" width="48" height="50" rx="9"/><rect x="462" y="198" width="48" height="50" rx="9"/><text x="486" y="82" text-anchor="middle">Driver</text><text x="486" y="228" text-anchor="middle">Guide</text></g>
  </svg>`;
const tripOptions = (chosen) => trips.map((t) => `<option value="${t.id}"${t.id === chosen ? " selected" : ""}>${t.name}, ${t.days.length} days</option>`).join("");
const fareSection = (h, more = "") => `<section class="fare" id="prices" data-prices>
  <div class="fare-words">
    <${h}>Pick your own seat</${h}>
    <p>Twelve seats, and that's the whole group.</p>
  </div>
  <div class="fare-form">
    <div class="field"><label for="price-trip">Trip</label><select id="price-trip">${tripOptions(trips[0].id)}</select></div>
    <div class="field"><label for="price-date">Leaves Mumbai</label><select id="price-date"></select></div>
    <div class="stepper" role="group" aria-label="Travellers">
      <span>Travellers</span>
      <button type="button" data-step="-1" aria-label="One traveller fewer">${icons.minus}</button>
      <output data-count>2</output>
      <button type="button" data-step="1" aria-label="One traveller more">${icons.plus}</button>
    </div>
    <label class="check"><input type="checkbox" data-own-room> Everyone gets their own room</label>
  </div>
  <div class="fare-van">${van}</div>
  <div class="fare-total">
    <strong data-total aria-hidden="true"></strong>
    <span data-sum aria-live="polite"></span>
    <a class="button" href="ask.html" data-take-seats>Contact us about these seats</a>
    <p class="small">Sample prices, without flights from India.</p>
    ${more}
  </div>
  ${ticket}
</section>`;

const included = `<section class="included" id="included">
  <dl>
    <div><dt>In the price</dt><dd>Hotels with breakfast, a guide, travel between stops and entry tickets.</dd></div>
    <div><dt>Not in the price</dt><dd>Flights from India, your visa, insurance, and most lunches and dinners.</dd></div>
  </dl>
</section>`;
// The way out of every page: talk to the company.
const contact = (root, title, text, trip) => `<section class="contact"${trip ? `` : ""}>
  <img class="print" src="${root}prints/${trip ? trip.id : "kidhar"}.webp" width="1000" height="543" alt="" loading="lazy" decoding="async">
  <div><h2>${title}</h2><p>${text}</p></div>
  <a class="button" href="${root}ask.html${trip ? "?trip=" + trip.id : ""}">Contact us</a>
</section>`;
const askBar = (root, text, link) => `<div class="ask-bar" data-ask-bar><span>${text}</span><a class="button" href="${root}ask.html${link}">Contact us</a></div>`;

// The suitcase from src/suitcase.py. Each piece is its own picture, so it can lift out as you scroll.
const pieces = JSON.parse(readFileSync("src/suitcase.json", "utf8"));
const suitcase = `<section class="case" data-case>
  <div class="case-stick">
    <div class="case-words">
      <h2>You bring the bag.<br>We pack the trip.</h2>
      <p>What the price covers, with one thing left for you.</p>
    </div>
    <div class="case-stage" data-stage>
      ${pieces.map((p) => `<img class="piece p-${p.name}" src="case/${p.name}.webp" width="${p.width}" height="${p.height}" style="--l:${p.left};--t:${p.top};--w:${p.across}" alt="" loading="lazy" decoding="async">`).join("\n      ")}
      <ul>
        <li class="for-flag">A local guide</li>
        <li class="for-key">Hotels with breakfast</li>
        <li class="for-map">Travel between stops</li>
        <li class="for-tickets">Entry tickets</li>
        <li class="for-passport">Your passport</li>
      </ul>
    </div>
  </div>
</section>`;

// ---------- Home ----------
const first = trips[0];
const homeTitle = `Kidhar? ${cap(count)} small group trips from Mumbai`;
const home = `${head("", "index.html", homeTitle, `${cap(count)} small group trips from Mumbai, planned day by day, with twelve seats each. A sample travel website for a made-up company.`, first.hero)}
<body class="home">
<a class="skip" href="#trips">Skip to the trips</a>
${nav("").replace('class="nav"', 'class="nav top"')}
<main>
<section class="hero" data-hero aria-label="Choose a destination">
  <div class="views" data-views><div class="view"><img src="photos/${first.hero}.webp" srcset="photos/${first.hero}-900.webp 900w, photos/${first.hero}.webp 1920w" sizes="(max-width: 860px) 200vw, 100vw" alt="${first.stops.find((s) => s.photo === first.hero).caption}" fetchpriority="high"></div></div>
  <div class="hero-words">
    <h1>Kidhar?</h1>
    <div class="roll" data-roll aria-hidden="true"><ol>${trips.map((t) => `<li>${t.name}</li>`).join("")}</ol></div>
  </div>
  <div class="hero-side">
    <p class="hero-line" data-line>${first.line}</p>
    <p><span data-days>${first.days.length} days</span>, from <span data-price>${rupees(first.price)}</span></p>
    <div class="hero-buttons"><a class="button" href="ask.html?trip=${first.id}" data-hero-contact>Contact us</a><a class="button line" href="trips/${first.id}.html" data-hero-link>See the trip</a></div>
  </div>
  <div class="tabs" role="group" aria-label="Destinations">${trips.map((t, i) => `<button type="button" aria-pressed="${i === 0}" data-pick="${t.id}">${t.name}</button>`).join("")}</div>
</section>

<section class="all" id="trips">
  <h2>Small groups, out of Mumbai</h2>
  <div class="strip" data-strip>
    ${trips.map((t, i) => `<article class="bay${i ? "" : " open"}">
      <a href="trips/${t.id}.html">
        <img src="photos/${t.stops[2].photo}-900.webp" alt="${t.stops[2].caption}" loading="lazy" decoding="async">
        <h3>${t.name}</h3>
        <p class="bay-facts">${t.days.length} days, from ${rupees(t.price)}</p>
      </a>
      ${saveButton(t)}
    </article>`).join("\n    ")}
  </div>
</section>

${suitcase}

${fareSection("h2")}

<section class="speak">
  <h2>How ${count} countries say “kidhar?”</h2>
  <p>Tap one to hear it.</p>
  <ul>${trips.map((t) => `<li><button type="button" data-speak="${t.say[0][0]}" data-lang="${t.lang}" data-tongue="${t.tongue}"><b lang="${t.lang.slice(0, 2)}" dir="auto">${t.say[0][0]}</b><span>${t.say[0][1]}, ${t.tongue}</span></button></li>`).join("")}</ul>
  <p class="speak-note" role="status" data-speak-note></p>
</section>

${contact("", "Kidhar chalein?", "Tell us the place and the month. We’ll plan the rest.")}
</main>
${askBar("", "Kidhar chalein?", "")}
${foot("")}`;
writeFileSync("index.html", tidy(home));

// ---------- Dates, prices and enquiry ----------
const page = (file, title, description, body) => writeFileSync(file, tidy(`${head("", file, `${title} | Kidhar`, description, "")}
<body class="inner">
<a class="skip" href="#main">Skip to the page</a>
${nav("", file)}
<main id="main">
${body}
</main>
${foot("")}`));

const likes = ["Old cities", "Sea", "Mountains", "Ruins", "Food", "Desert"];
page("dates.html", "Dates", `See when each of the ${count} trips leaves Mumbai, and filter by month, budget and what you like. A sample travel website.`, `<section class="dates" data-finder>
  <h1>When can you go?</h1>
  <div class="finder">
    <div class="months" role="group" aria-label="Month">${monthNames.map((m, i) => `<button type="button" aria-pressed="false" data-month="${i + 1}">${m.slice(0, 3)}</button>`).join("")}</div>
    <div class="likes" role="group" aria-label="What you like">${likes.map((l) => `<button type="button" aria-pressed="false" data-like="${l}">${l}</button>`).join("")}</div>
    <div class="budget"><label for="budget">Most you'd spend, per person</label><output for="budget" data-budget></output><input id="budget" type="range" min="65000" max="220000" step="5000" value="220000"></div>
  </div>
  <p class="dates-answer" aria-live="polite" data-answer></p>
  ${board("", departures)}
  <button class="button line more-dates" type="button" data-more-dates hidden></button>
  <p class="small">Sample dates and seats.</p>
</section>
${contact("", "No date that works?", "Tell us when you’re free.")}`);

page("prices.html", "Prices", "Pick a trip, a date and your seats in the van to see a sample price, and read what it covers. A sample travel website.", `${fareSection("h1")}\n${included}\n${contact("", "Coming as a family or a group?", "Tell us how many you are.")}`);

page("ask.html", "Contact us", "Contact Kidhar about a trip. This is a sample travel website, so nothing you type is sent or saved.", `<section class="ask" id="ask">
  <div class="ask-intro">
    <h1>Contact us</h1>
    <p>This is a sample form, so nothing you type is sent or saved.</p>
    <dl class="reach">
      <div><dt>Email</dt><dd>hello@kidhar.example</dd></div>
      <div><dt>WhatsApp</dt><dd>+91 00000 00000</dd></div>
      <div><dt>Open</dt><dd>Monday to Saturday, 10 to 7</dd></div>
    </dl>
    <p class="small">Sample details for a made-up company.</p>
    ${ticket}
  </div>
  <!-- method="dialog" outside a dialog does nothing. Without it, a visitor with no JavaScript would put their details in the page address. -->
  <form method="dialog" novalidate data-ask>
    <div class="field wide"><label for="trip">Trip</label><select id="trip" name="trip">${tripOptions(first.id)}</select></div>
    <div class="field"><label for="date">Leaves Mumbai</label><select id="date" name="date"></select></div>
    <div class="field"><label for="people">Travellers</label><input id="people" name="people" type="number" inputmode="numeric" min="1" max="12" value="2" required aria-describedby="people-error"><p class="error" id="people-error"></p></div>
    <div class="field wide"><label for="name">Your name</label><input id="name" name="name" autocomplete="name" required aria-describedby="name-error"><p class="error" id="name-error"></p></div>
    <div class="field wide"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required aria-describedby="email-error"><p class="error" id="email-error"></p></div>
    <div class="field wide"><label for="note">Anything we should know? (optional)</label><textarea id="note" name="note" rows="3"></textarea></div>
    <label class="check wide"><input type="checkbox" name="own"> Everyone gets their own room</label>
    <div class="send wide">
      <p class="estimate" aria-live="polite" data-estimate></p>
      <button class="button" type="submit">Preview my message</button>
      <noscript><p>This form needs JavaScript to work.</p></noscript>
      <p class="small">This only shows you a preview. It isn't sent.</p>
    </div>
  </form>
  <div class="receipt" hidden tabindex="-1" data-receipt>
    <h2>Your message</h2>
    <dl></dl>
    <p>Nothing was sent. On a real site, this would now go to the travel company.</p>
    <button class="button line" type="button" data-again>Change my answers</button>
  </div>
</section>`);

// ---------- One page per trip ----------
// The coast and the stops come from src/maps.json, so the map is to scale.
function map(trip) {
  const m = maps[trip.id];
  const place = { right: [16, 6, "start"], left: [-16, 6, "end"], above: [0, -16, "middle"], below: [0, 30, "middle"], "above-left": [-10, -18, "end"], "above-right": [-8, -20, "start"], "below-left": [-6, 34, "end"] };
  return `<svg class="map" viewBox="0 0 480 320" role="img" aria-label="Map of the route from ${trip.stops.map((s) => s.name).join(" to ")}">
    <defs><linearGradient id="map-sky" x1="0" y1="0" x2=".35" y2="1"><stop class="sky-dusk"/><stop class="sky-paint" offset=".52"/><stop class="sky-glow" offset="1"/></linearGradient></defs>
    <path class="land" d="${m.land}"/><path class="home" d="${m.home}"/>
    <polyline points="${m.stops.map((p) => p.join(",")).join(" ")}"/>
    ${m.stops.map(([x, y], i) => { const [dx, dy, a] = place[trip.stops[i].label]; return `<g data-stop="${i}" data-x="${x}" data-y="${y}"><circle cx="${x}" cy="${y}" r="6"/><text x="${x + dx}" y="${y + dy}" text-anchor="${a}">${trip.stops[i].name}</text></g>`; }).join("")}
    <circle class="marker" r="12" style="transform:translate(${m.stops[0][0]}px,${m.stops[0][1]}px)"/>
  </svg>`;
}

mkdirSync("trips", { recursive: true });
trips.forEach((t, i) => {
  const next = trips[(i + 1) % trips.length];
  // One entry each time you arrive somewhere, with the days you spend there.
  const visits = [];
  t.days.forEach((stop, n) => { if (visits.at(-1)?.stop === stop) visits.at(-1).to = n + 1; else visits.push({ stop, from: n + 1, to: n + 1 }); });
  const plan = visits.map(({ stop, from, to }, n) => {
    const s = t.stops[stop], again = visits.findIndex((v) => v.stop === stop) !== n;
    return `<li id="day-${from}" tabindex="-1" data-stop="${stop}">
        <p class="when">${from === to ? `Day ${from}` : `Days ${from} to ${to}`}</p>
        <h3>${s.name}</h3>
        <p>${!again ? s.about : n === visits.length - 1 ? "One last dinner, then home." : "Back for some free time."}</p>
      </li>`;
  }).join("\n      ");
  const windows = t.stops.map((s, n) => { const d = t.days.indexOf(n) + 1; return `<a href="#day-${d}">${img("../", s.photo, s.caption, "(max-width: 760px) 80vw, 45vw", n ? "" : 'fetchpriority="high"')}<span>Day ${d} <b>${s.name}</b></span></a>`; }).join("");
  const html = `${head("../", `trips/${t.id}.html`, `${t.name} in ${t.days.length} days | Kidhar`, `${t.line} See the route and dates for ${t.days.length} days on this sample travel website.`, t.stops[0].photo)}
<body class="trip" data-trip-page="${t.id}">
<a class="skip" href="#days">Skip to the route</a>
${nav("../")}
<main>
<section class="trip-hero">
  <h1><b>${t.name}</b><span lang="hi" aria-hidden="true">${t.hindi}</span></h1>
  <div class="windows">${windows}</div>
  <div class="trip-words">
    <p>${t.line}</p>
    <div class="trip-actions">
      <a class="button" href="../ask.html?trip=${t.id}">Contact us</a>
      <button class="button line" type="button" aria-pressed="false" data-save="${t.id}">Save</button>
      <a class="quiet" href="https://wa.me/?text=${encodeURIComponent(`${t.name} in ${t.days.length} days, from ${rupees(t.price)}. Coming? ${site}trips/${t.id}.html`)}" rel="noreferrer">Send to a friend</a>
    </div>
  </div>
  <dl class="facts">
    <div><dt>Length</dt><dd>${t.days.length} days</dd></div>
    <div><dt>Runs</dt><dd>${monthText(t.months)}</dd></div>
    <div><dt>Walking</dt><dd>${t.walking}</dd></div>
    <div><dt>Sample price</dt><dd>${rupees(t.price)} each. <a href="../prices.html?trip=${t.id}">Pick your seats</a></dd></div>
  </dl>
</section>

<section class="days" id="days" data-days>
  <div class="days-side"><div class="days-stick">
    <h2>The route</h2>
    ${map(t)}
  </div></div>
  <div class="days-list">
    <div class="lane" aria-hidden="true"><i data-lane-dot></i></div>
    <ol>
      ${plan}
    </ol>
  </div>
</section>

<section class="leaving own">
  <div class="leaving-top"><h2>When it leaves Mumbai</h2></div>
  <ol class="board" data-board>
    ${t.leaves.map(([date, taken]) => row("../", { t, date, taken }, true)).join("\n    ")}
  </ol>
  <p class="small">Sample dates and seats.</p>
</section>

<section class="before">
  <div class="phrases">
    <h2>Say it in ${t.tongue}</h2>
    <ul>${t.say.map(([native, sound, meaning]) => `<li><button type="button" data-speak="${native}" data-lang="${t.lang}" data-tongue="${t.tongue}">${icons.sound}<span>${meaning}</span><b lang="${t.lang.slice(0, 2)}" dir="auto">${native}</b><small>${sound}</small></button></li>`).join("")}</ul>
    <p class="speak-note" role="status" data-speak-note></p>
  </div>
</section>

${contact("../", `Want the full ${t.name} plan?`, "Hotels, food, visas and what to pack. Ask, and we’ll walk you through it.", t)}
<a class="next-trip" href="${next.id}.html">
  <img src="../photos/${next.hero}-900.webp" alt="" loading="lazy" decoding="async">
  <span>Phir kidhar?</span> <b>${next.name}</b>
</a>
</main>
${askBar("../", "From " + rupees(t.price), "?trip=" + t.id)}
${foot("../")}`;
  writeFileSync(`trips/${t.id}.html`, tidy(html));
});
console.log(`Built 4 pages and ${trips.length} trip pages.`);
