# Live Family Match Game: build spec

This is the full spec for turning the demo (`family-match-game/demo.html`) into the live, multiplayer game inside the Christensen Family Games site. The demo shows the exact look, screens, and wording; this spec says how the live version must behave. Read all of it before writing code.

## 1. Where it lives

- Static files only (HTML, CSS, JavaScript), served by GitHub Pages from the site root
- Live address: `https://<github-username>.github.io/christensen-family-games/family-match-game/`
- Use relative links everywhere, so the game works from that subfolder, from a custom domain, or from a local server
- The QR code must point to `play.html?g=CODE` built from the current page location (strip the file name from `location.pathname`), never a hardcoded address
- Bundle the QR code library locally (for example the MIT-licensed `qrcode-generator` package, copied into `family-match-game/` as one file); do not load scripts from a CDN
- American spelling, no em dashes, plain and neutral wording
- Support light and dark mode, large tap targets, and `prefers-reduced-motion`

## 2. Files to create inside `family-match-game/`

- `host.html`: runs on the TV or laptop and owns the game engine; replaces the placeholder page
- `play.html`: opened by phones from the QR code (`play.html?g=CODE`); replaces the placeholder page
- `data.js`: the questions and family answers (section 4), kept separate so they are easy to edit
- `config.js`: `window.GAME_CONFIG = { databaseURL: 'https://penny-project-fb5da-default-rtdb.firebaseio.com', root: 'familyMatchGame' };`
- Keep `demo.html` unchanged; the landing page links to it
- The landing page (`../index.html`) already has a "Join a game" box that opens `play.html?g=CODE`; make sure it works with the codes your host page creates (4 uppercase letters)

## 3. Syncing phones and the host with Firebase

- Use the Firebase Realtime Database REST API only (plain `fetch`, no SDK, no API key), at `https://penny-project-fb5da-default-rtdb.firebaseio.com`
- Save everything under the root `familyMatchGame`, in one folder per game code, for example `familyMatchGame/ABCD/...`
- Never read or write any other root in this database; other apps live there (`seminaryGames`, `activities`, `games`)
- Database rules already allow read and write on `familyMatchGame`
- The host page runs the game engine and writes each phone's private view; phones only send picks and read their own view
- Phones poll about once per second; host polls similarly for phone submissions
- Show an offline badge and a toast when requests fail, and recover when the connection returns
- Firebase drops empty arrays and empty objects; normalize in the screen code
- Object keys cannot contain `. $ # [ ] /`; family names are values, not keys, so they are fine
- Escape every string before putting it in HTML
- Claim names atomically: use a conditional write with the REST ETag (`X-Firebase-ETag: true` on the read, then `if-match` on the write) so two phones cannot claim the same name
- Every mutation increments a version number so phones can skip re-rendering when nothing changed (do not wipe text or taps during polling)
- A phone that refreshes can rejoin as the same name (store the claimed name in `localStorage` for that game code)
- The host page recovers its state from Firebase after a refresh

## 4. Game data (put this in data.js)

Questions, in order (index 0 to 11):

0 Favorite color
1 Favorite movie
2 Favorite sport
3 Favorite car brand
4 City they were born in
5 Year they were born
6 Favorite food
7 Favorite drink
8 Favorite holiday
9 Countries visited
10 Where they would live if not California
11 Favorite band

People and answers (same order as the questions). Entries marked placeholder are demo values to replace later; keep them easy to find:

```js
window.GAME_DATA = {
  questions: [
    "Favorite color","Favorite movie","Favorite sport","Favorite car brand",
    "City they were born in","Year they were born","Favorite food","Favorite drink",
    "Favorite holiday","Countries visited","Where they would live if not California","Favorite band"
  ],
  people: [
    {n:"Eloise",  a:["Blue","Harry Potter and the Sorcerer’s Stone","Soccer","Ferrari","The Woodlands, TX","2020","Pizza","Root Beer","Christmas","3","Montana","Taylor Swift"]},
    {n:"Haley",   a:["Green","High School Musical","Dancing","Mercedes","Laguna Hills, CA","1993","Hamburgers","Diet Coke","Christmas","8","Utah","One Direction"]},
    {n:"Stetson", a:["Blue","Pride and Prejudice","Hockey","McLaren","Missoula, MT","1993","Breakfast tacos","Root Beer","Christmas","12","Montana","Fred Again.."]},
    {n:"Alex",    a:["Cream","Titanic","Football","Porsche","Laguna","1992","Sushi","Coke","Christmas","8","Portugal","Fleetwood Mac"]},
    {n:"Chad",    a:["Blue","Star Wars","Surfing","Honda","Newport Beach, CA","1987","Pizza","Water","Fourth of July","9","Mexico","Above and Beyond"]},
    {n:"Margo",   a:["Blue","Camp Rock","Football","Bronco","American Fork, UT","2018","Soup and sandwich","Shirley Temple","Christmas","2","California","Malachi Barton"]},
    {n:"Nolan",   a:["Blue","Jurassic Park","Basketball","Race car","American Fork, UT","2020","Mac and cheese","Sprite","Christmas","2","California","Jonas Brothers"]},
    {n:"Trevor",  a:["Blue","The Shawshank Redemption","Football","Ford","Provo, UT","1986","Pizza","Dr Pepper","Christmas","3","Montana","Rush"]},
    {n:"Mitchell",a:["Blue","The Other Guys","Baseball","Lamborghini","Laguna Hills, CA","1998","New York pizza","Dr Pepper","Fourth of July","7","New Zealand","Spacey Jane"]},
    {n:"Kathryn", a:["Green","A Walk to Remember","Football","Land Rover","Newport Beach, CA","1989","Baja fish chicken tacos","Diet Coke","Christmas","23","New York","Taylor Swift"]},
    {n:"Grace",   a:["Blue","The Fall Guy","Badminton","Toyota","Redding, CA","2000","Tacos","Coconut Red Bull","Ones with good food","10","Hawaii","Whatever is giving good vibes"]},
    {n:"Janet",   a:["Green","Back to the Future","Whatever the grandkids are playing","Kia","Vernal, UT","1960","Steak","Diet Coke","Christmas","10","Arizona","The Eagles"], ph:[8,9,10,11]}, // placeholder answers for questions 8 to 11
    {n:"Steve",   a:["Blue","Top Gun","Golf","Chevrolet","Provo, UT","1958","Steak","Coffee","Christmas","15","Idaho","The Beach Boys"], ph:[0,1,2,3,4,5,6,7,8,9,10,11]} // all placeholders
  ]
};
```

Data notes to keep as submitted for now (do not "fix" them): Alex's birthplace is "Laguna"; Margo's car is "Bronco" and Nolan's is "Race car"; Margo and Nolan both answered "California" for where they would live; Margo and Nolan's countries visited is 2; Grace's holiday and band answers are free text.

## 5. Game flow and rules

**Joining (lobby)**
- Host screen shows: a QR code that opens `play.html?g=CODE` (build the full URL from the current page location so it works from the GitHub subfolder), a big 4-letter game code (uppercase letters, skip I and O), a "New game code" button, the grid of 13 family names (joined names highlighted), a rounds selector (5, 8, 12; default 5), a "Practice players" button that fills in simulated players so the host can test alone, and a "Start game" button
- Host can remove a joined player
- Phone flow: open the link, see a name grid, tap a name to claim it; claimed names are disabled and labeled "Already joined"; then a waiting screen showing "You’re in, NAME" and how many have joined

**Rounds**
- The host picks the number of rounds (5, 8, or 12); questions are chosen in random order without repeats
- One question per round. The list shown is all 13 family members (whether or not they joined)
- The pool of answers for the round is the set of unique answers to that question across all 13 people, sorted alphabetically (numbers sorted numerically). Answers can be used more than once, since several people can share an answer
- Phone screen: round header with a 60 second countdown, the question as a heading, a scrolling list of the 13 names (each row shows the chosen answer or "Tap to match"), a tray of answer chips, and a "Lock in answers (x of 13)" button
- Interaction: tap a name to select it, then tap an answer chip to assign it; after assigning, automatically select the next unassigned name; keep scroll positions stable on re-render
- Host screen during a round: round number, count of players locked in, big countdown with a progress bar, the question in large type, and the pool of possible answers
- The round ends when the timer hits 0, or when everyone who joined has locked in
- Scoring per player: 100 points per correct match, plus a speed bonus of round(correct / 13 * secondsLeftWhenLockedIn * 1.5); timeouts get 0 seconds left
- Validate every submission inside the host engine (right round number, valid names, valid answers); the phone UI is only a convenience, and late submissions from a previous round are dropped
- Keep correct answers out of what phones can read until the reveal

**Reveal (after each round)**
- Host screen: answers grouped by answer, with the names that gave it; a leaderboard of the top 6 showing total points and points gained this round; one big "Next round" button (the final one says "See final scores")
- Phone screen: "X of 13", points gained, current place, and a list of names showing the correct answer, with misses marked and showing what the player picked; text telling them to look at the big screen

**Final**
- Host screen: podium for the top three with trophy and medal icons (first place trophy, second and third medals), the remaining players listed below, and a "Play again" button (returns to the lobby, keeps players, new game code optional)
- Phone screen: final place, total points, and a play again button
- Confetti on the host screen and on every phone when the final screen appears; call `window.sgConfetti()` from `../site-helper.js` (about 6 seconds) instead of writing a new animation
- `sgConfetti()` already skips the animation when the device is set to reduce motion

## 6. Visual design

- Holiday family game night feel, friendly and bold
- Colors: host panel deep evergreen `#0E2B20` with `#17402F` for raised surfaces and `#F1F7F3` text; page background `#EAF1EC` (light) or `#0A130F` (dark); buttons evergreen `#17503A` with white text (dark mode `#46B085`); accent gold `#E7A93B` with dark text `#2A1D00`; cranberry `#B3263E` for the timer and misses; success green `#1E7B4F`
- Fonts: Fredoka (Google Fonts stylesheet is allowed) for headings, timers, and big numbers, with fallback `"Trebuchet MS","Avenir Next",system-ui,sans-serif`; system sans for body text
- Player avatars are colored circles with the first initial
- Phone layout is one column and fills the screen; the names list scrolls and the answer tray is pinned at the bottom
- Respect safe-area insets on phones, visible keyboard focus, and `prefers-reduced-motion`
- Load `../site-helper.js` on `host.html` and `play.html`; it adds the "All games" button on host screens only (it hides itself on `play.html`, on phone-size screens, and on join links)
- Host screen must be readable from across a room (large type) and not need scrolling during a round on a 1080p display

## 7. Testing

- Write a Node test with a fake in-memory Firebase (an object that mimics GET, PUT, PATCH, and ETag conditional writes) and run a full game with at least 5 simulated phones, including: two phones trying to claim the same name, a phone refresh and rejoin, a late submission from a previous round, a timeout, and the final screen with confetti triggered
- Also run a browser test (for example with Playwright) from a local server at a subfolder address, and check that the QR code and join link include the subfolder path
- Report results honestly: say clearly that the tests do not prove the connection to the real Firebase database
- Put the tests in a `tests/` folder at the project root, not inside `family-match-game/`

## 8. Out of scope

- No accounts, passwords, or logins
- No analytics or tracking
- Do not touch any other Firebase root
