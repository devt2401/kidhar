# Kidhar, a sample travel website

A made-up travel company with five group trips. Plain HTML, CSS and JavaScript, with no packages to install.

**See it live: https://devt2401.github.io/kidhar/**

![The Kidhar home page with Morocco picked](preview.jpg)

- `src/trips.mjs`: the trips, days, months and sample prices
- `build.mjs`: turns that file into the home, dates, prices and enquiry pages, plus five trip pages
- `style.css`: how it looks. Each trip has one `hue` in `trips.mjs`, and its colours are worked out from that
- `globe.js` and `globe-dots.js`: the dotted globe on the home page
- `glass.js`: the frosted glass on the big word
- `lens.js`: the ripple on photos under the mouse
- `site.js`: the big word, theme switch, photo ring, month chart, day map, price calculator and enquiry form
- `src/maps.json`: map outlines, from Natural Earth (public domain)
- `serve.mjs`: opens it at http://localhost:4180

After changing a trip, run `node build.mjs`. To view the site, run `node serve.mjs`.

The enquiry form is a demo and sends nothing. Photo credits are in the footer. The fonts are open source (`OFL.txt`).
