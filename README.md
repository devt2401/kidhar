# Kidhar, a sample travel website

A made-up travel company with nine group trips. Plain HTML, CSS and JavaScript, with no packages to install.

**See it live: https://devt2401.github.io/kidhar/**

![The Kidhar home page: Kidhar? in big letters, answered by Morocco over its photo](preview.jpg)

- `src/trips.mjs`: the trips, stops, sample dates and prices, and phrases
- `build.mjs`: turns that file into the home, dates, prices and contact pages, plus one page per trip
- `style.css`: how it looks. The four colours are at the top
- `grain.webp` and `prints/`: a trace of print grain, and faint one-colour prints of the photos
- `case/`: the suitcase, piece by piece. `src/suitcase.py` is the Blender script that makes it
- `photos/depth/`: small maps of what is near and far in each opening photo
- `site.js`: the opening, saved trips, date filters, seat picker, ticket, phrases, route map and contact form
- `melt.js`: draws the opening photo as it melts from one country to the next
- `src/maps.json`: map outlines, from Natural Earth (public domain)
- `serve.mjs`: opens it at http://localhost:4186

After changing a trip, run `node build.mjs`. To view the site, run `node serve.mjs`.

The contact form is a demo, its email and phone number are samples, and it sends nothing. Photo credits are in the footer. The font, Archivo, is open source (`OFL.txt`).
