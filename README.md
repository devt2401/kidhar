# Twelve Seats, a sample travel website

A made-up travel company with five group trips. Plain HTML, CSS and JavaScript, with no packages to install.

- `src/trips.mjs`: the trips, days, months and sample prices
- `build.mjs`: turns that file into the home page and five trip pages
- `style.css`: how it looks
- `site.js`: the photo picker, month chart, day map, price calculator and enquiry form
- `src/maps.json`: map outlines, from Natural Earth (public domain)
- `serve.mjs`: opens it at http://localhost:4180

After changing a trip, run `node build.mjs`. To view the site, run `node serve.mjs`.

The enquiry form is a demo and sends nothing. Photo credits are in the footer. The fonts are open source (`OFL.txt`).
