# PLAY ANTS!

A little ant-hauling puzzle. Tap a numbered tile to send a crew of that color out of the nest. The ants walk around the frame and carry off any block of their color they can reach from the outside. Keep the slots moving: a tile leaves its slot once its crew has hauled every block it promised.

- Linked tiles go together and need that many free slots.
- Padlocked tiles open when an ant carries off the block with the matching key.
- You always get 5 slots. Power-ups in the bottom bar (once per level each, paid with coins from wins): Extra slot 30, Send home 25, Dig up 35, Master key 40. Coins: 10 Normal, 20 Hard, 35 Super hard.
- Once every tile has left the tray, the game switches to 2x speed for the rest of the level.
- Your spot is saved as you play and the game works offline once loaded.
- Stars on your levels (3 = first try, no power-ups; first 3-star win pays 15 bonus coins). Owen collects a sticker for every picture he finishes.
- Take a photo and play it: the camera button (big in kid mode, in the Library for everyone) turns a photo into a 60-block picture you can't lose.
- Tap the level title to open the Library: every level you have beaten in that mode, ready to replay. Replays keep your progress and earn no coins.
- **Kid mode** button: kid mode with its own 60 holiday, space, pup, snow and garden pictures, smaller tiles, no locks, and no lose screen (stuck crews walk back to the tray). Turning it off takes a single-digit addition problem.

200 levels, 62 pictures: Glocks, the Stealth Arms Platypus, an agent platypus, VMI, range gear, mental health, the outdoors, and azimuth/compass designs, each in several color and background variants. Designs live in `levels.js`.

Plain HTML + canvas, no build step. Open `index.html` or visit the GitHub Pages site.

## Playing
- Tap a tile to send its crew; hold a tile to preview exactly which blocks it will dig. Undo a tap in the moment before the first ant leaves.
- Swipe a slot tile down to send it home (25 coins). Clear 3 tiles in quick succession for a Rush.
- When you win, the finished picture pops back in whole.
- The Shop (tap your coins) sells hats, nest ant colors and nest themes. They're just for looks.
- The daily puzzle, replays and photos never touch the level you're in the middle of.
- Tap an ant by the nest to say hi. Owen can stick his stickers on a page in his sticker book.
- Daily puzzle (Library): one Hard puzzle a day, timed, 25 coins and a streak.

## Code
`levels.js` (picture designs), then `js/deals.js`, `js/levelgen.js`, `js/state.js`, `js/render.js`, `js/screens.js`, `js/input.js`, loaded in that order. `sw.js` makes it work offline: it asks for the whole new version on every open and falls back to the saved one after 2 seconds.

## Level layouts
Each level can be dealt many ways. `npm run deals` has bots play them (one taps at random, one is careful, one plans ahead) and keeps the layout that fits that level's difficulty, but only if the planner wins it in the real game with 5 slots and no power-ups. It writes `js/deals.js` and `tests/plans.json`. Run it again after changing pictures, puzzles or difficulty; the tests fail if you forget. `npm run deals -- 40 60` redoes just levels 41 to 60.

## Tests
`npm install && npx playwright install chromium && npm test`. GitHub Actions runs the same suite on every push.
