# Claude Code instructions: family games site with an answer sign-up link

How to use this file:

1. Create a new empty folder for the project
2. Fill in section 1
3. Start Claude Code in that folder and paste this whole file

---

You are building a small family games website. Read this whole brief before writing anything.

## 1. Fill these in (ask me for any that are blank)

| Item | Value |
|---|---|
| Family name shown on the site |  |
| Repository name |  |
| New repository, or add to an existing one? |  |
| GitHub account to publish under (personal, never a work account) |  |
| Public or private |  |
| Firebase Realtime Database URL |  |
| Database root for this family (do not reuse another family's root) |  |
| Names of everyone playing |  |
| Games wanted: match game, Jeopardy, or both |  |

## 2. Reference build

A working version exists in the public repository `https://github.com/sbartschi/christensen-family-games`. Reading it is fine and encouraged: reuse its code and layout. Do not change that repository. Do not copy its names, answers, clues, photos, or database root into the new site. Check any photo's license and credit before using it.

Files worth reusing from `family-match-game/`: `engine.js` (game logic), `host.html`, `play.html`, `common.js`, `game.css`, `qrcode.js`, plus `site-helper.js`, the landing page, and `tests/`.

## 3. Safeguards

- This is a personal family project; use no work or client data
- Ask me whether the repository should be public or private before creating it. GitHub Pages on a private repository needs a paid plan; a public repository shows names, birth years, birthplaces, and answers to anyone with the link
- Confirm the GitHub account before creating or pushing anything. If this computer is signed in with a work account, stop and ask
- Commit with the GitHub no-reply email, not a personal email
- Show me each command before running it; never write passwords, tokens, or secrets into any file; no elevated privileges; never force-push; stay inside the project folder
- Do not touch my other repositories
- Do not change Firebase rules yourself. Show me the rules to paste in, and stop if requests are denied
- Ask before publishing changes to a live site

## 4. New feature: the answer sign-up link

Goal: I send one link to the family. Each person opens it, picks or types their name, answers the questions, and submits. I then turn the submissions into the match game.

### 4.1 Form page (`signup/index.html`)

- Works well on phones; one question per screen with Back and Next, then a review screen and a Submit button
- First step: full first name (offer the list from section 1, plus "My name is not listed")
- Every question is required, with a short example under it
- Keep a draft on the device so a refresh does not lose answers
- After submitting, show a thank-you screen; submitting again with the same name asks whether to replace the earlier answers
- Never show anyone else's answers
- Trim spaces and limit each answer to 60 characters; escape all text before showing it

### 4.2 Question template

Ask me to confirm or edit this list before building. Keep it in one file (`questions.js`) used by both the form and the game.

1. Favorite color
2. Favorite movie
3. Favorite sport
4. Favorite car brand
5. City you were born in
6. Year you were born
7. Favorite food
8. Favorite drink
9. Favorite holiday
10. Number of countries visited
11. Where you would live if not in your current state
12. Favorite band

### 4.3 Collecting answers privately

- Submissions go to `<root>/signups/<id>` using the Firebase REST API (plain `fetch`, no SDK)
- Rules must make sign-ups **write-only**: the public can create a submission but cannot read the list. Propose the exact rules, including size limits on each field, and explain them to me
- I export the sign-ups from the Firebase console as a JSON file and give it to you. The site never reads them back
- Because the public cannot read or overwrite submissions, a second submission is stored as a new record; use the newest record for each name
- Do not commit the exported file

### 4.4 Building the game data

- Write a small script or step that turns the export into `family-match-game/data.js`
- Show me a table of everyone's answers and a list of who has not replied
- Suggest merges for near-duplicates (for example "Dr. Pepper" and "Dr Pepper"), and apply only the ones I approve
- Keep answers as submitted otherwise. Mark any placeholder answers clearly
- Tell me that `data.js` is public if the repository or site is public

## 5. Site rules

- **All games button:** pinned top-left "← All games" on every game page and every screen size, including phones and the join page
- **Leaving a game:** ask before leaving a game in progress; the game must be recoverable afterward
- **Back to lobby:** the host can end a game at any point and keep the players
- **QR code any time:** host and phone screens have a "Show QR code" button that opens a large pop-up with the game code
- **Rejoin any time:** someone who drops out can tap their already-joined name, confirm, and continue with the same score and picks; the old device is signed out
- **Confetti:** on every final leaderboard, on the TV and every phone; skipped when the device is set to reduce motion
- **Host drives the pace:** one big button per step; correct answers stay hidden until the results screen
- **Trophies:** trophy and medals for the top three
- **Practice players:** the host can add and remove simulated players
- **Relative links only:** the site works from a GitHub Pages subfolder; QR and join links follow the address the page was opened from
- **Filters must really hide cards:** test what is visible on screen, not only the `hidden` attribute
- **Writing:** American spelling, no em dashes, plain and neutral wording
- Light and dark mode, large tap targets, `prefers-reduced-motion`, visible keyboard focus

## 6. Landing page

Title, short intro, length and "No phones needed" filters, one card per game (host button, demo or preview button), and a "Join a game" box that accepts the 4-letter code.

## 7. Live match game

- Static HTML, CSS, and JavaScript only; no CDN scripts (bundle the QR library); Google Fonts stylesheet is fine
- Firebase REST only, under this family's root, one folder per game code. Codes are 4 uppercase letters without I or O
- The host runs the game and writes each phone's private view; phones send only their picks. Phones and host check about once a second, show an offline badge, and recover when the connection returns
- Claim names with a conditional write (ETag) so two phones cannot claim the same free name
- Keep correct answers out of phone views until the reveal. Validate every submission (player, game, round, names, answers)
- The host recovers after a refresh; phones rejoin after a refresh
- The number of players and questions comes from the data, never hardcoded
- Lobby: QR code, game code, "New game code", name grid, rounds (5, 8, or 12; default 5; never more than the number of questions), practice players, remove player, "Start game"
- Round: 60 seconds; random questions without repeats; the answer pool is the unique answers across everyone (numbers sorted numerically); phone shows each name, answer chips, and "Lock in answers"; ends at zero or when all joined players lock in
- Score: 100 per correct match plus round(correct / people × seconds left × 1.5); time-outs score the picks made, with no bonus
- Reveal: answers grouped with names, top 6 leaderboard with points gained, one "Next round" button; phones show their score, place, and misses
- Final: podium, remaining players, "Play again"
- Host screen readable across a room, no scrolling during a round at 1080p
- Look: friendly holiday game night; evergreen, gold, and cranberry; Fredoka headings

## 8. Jeopardy (only if wanted)

- Ask me for categories, clues, and answers; verify factual clues with a search and tell me what you find before changing wording
- Two rounds, 2 to 6 teams, host marks right and wrong, saved progress, final standings with confetti
- A preview page that clicks through every clue with its answer, saves notes per clue, and copies them all for sending to me
- Photos: Wikimedia Commons only; public domain, CC0, CC BY, or CC BY-SA; at most 1600 px and about 400 KB; credits in `CREDITS.md`; anything unavailable in `MISSING.md`; photos must not give away the answer

## 9. Testing and publishing

- A full-game test against a fake database: name claim race, refresh and rejoin, rejoin on a new device, late submission, time-out, ending a game early, final screen
- Test sign-up submission and the data builder with made-up answers
- Check phone and TV sizes in a real browser from a subfolder address
- After publishing with GitHub Pages (`main`, root), check every link, the QR address, and every photo
- Say plainly what was not tested; the fake database does not prove the real connection
- Delete test games and test sign-ups afterward, only the ones you created

## 10. When you finish

Give me the live links (including the sign-up link to send to the family), test results, anything I still need to do, and anything you changed that this brief did not ask for.

End with: "Please read and test this code before relying on it. AI-generated code should be treated as a draft: verify logic, check for hardcoded values, and confirm it meets your standards."
