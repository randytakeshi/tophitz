# topHitz

A two-team music timeline game. One iPhone plays the songs; you bring slips of paper, a pencil, and about 10 chips.

## Play
Open **https://randytakeshi.github.io/tophitz/** on an iPhone, do the sound check, and allow motion access.

## Try changes on a Mac before publishing
Run `npm start` in this folder, then open http://localhost:8080 on the Mac, or https://tophitz.local:8443 on an iPhone on the same Wi-Fi. Safari will warn about the Mac's homemade certificate; tap Show Details, then visit this website.

Every push to `main` runs the tests and then publishes the `public` folder.

## Change things
- Songs: `public/songs.js` (one line each; instructions at the top)
- Rules: `public/engine.js`, tested with `npm test`
- Screens and YouTube playback: `public/app.js`

A song can look fine on YouTube and still refuse to play here, because owners can block embedding. The game swaps in another song when that happens.
