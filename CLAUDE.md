# Family games site

- Two versions share this site: Christensen (root) and Bartschi (`bartschi/`). Any new game is added to both.
- The owner edits question text on `preview.html`. Edits are saved in Firebase at `familyMatchGame/edits/<family>` and games apply them on load.
  Before changing any question text, read `https://penny-project-fb5da-default-rtdb.firebaseio.com/familyMatchGame/edits.json`,
  fold those edits into the source files, and keep the owner's wording. Edits are keyed by the original text (see `edits.js`).
- A new game with editable text needs its list added to `preview.html`.
- Jeopardy content differs by family: keep the Christensen clues as they are; Bartschi clues are in `bartschi/jeopardy/clues.js`. `board.html` previews both.
