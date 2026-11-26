# Christensen Family Games

One landing page for two family games, hosted on GitHub Pages.

| Game | Folder | Phones needed | Length |
|---|---|---|---|
| Family Match Game | `family-match-game/` | Yes | 10 to 20 min |
| Christensen Family Jeopardy | `family-jeopardy/` | No | 20 min or more |

## Layout

- `index.html`: landing page with length and phone filters, game cards, and a "Join a game" box
- `site-helper.js`: shared "All games" button (host and teacher screens only) and confetti for final leaderboards
- `family-jeopardy/index.html`: the Jeopardy board; edit clues in the `GAME` block near the top of the script; photos go in `family-jeopardy/images/`
- `family-jeopardy/review.html`: click through every clue with its answer and keep notes; it reads the clues from the game page
- `family-match-game/demo.html`: the demo with simulated players
- `family-match-game/host.html` and `play.html`: the live game (TV and phones); edit questions and answers in `data.js`
- `tests/`: full-game test against a fake database; open `tests/index.html` from a local server, or run `node tests/match-game.test.js`
- `docs/`: build spec for the live match game and the Jeopardy photo list
- `.nojekyll`: tells GitHub to serve the files as is

## Hosting on GitHub Pages

1. In the repository, open **Settings**, then **Pages**
2. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save
3. After a minute or two the site is live at `https://<github-username>.github.io/christensen-family-games/`

All links are relative, so the site also works from a custom domain or a local server.

## Updating

After you upload new files, do a hard refresh (Ctrl+Shift+R, or Cmd+Shift+R on a Mac) so the browser loads the newest version.
