# Cards

**Teen Patti and Texas Hold'em odds at the table. Pick your cards, enter the pot and the stake, and see your chance to win, whether putting the money in pays, and how strong your hand really is.**

One quiet screen, made to be glanced at during a game:
- Dark by default, with no casino colours and nothing that flashes.
- It keeps working offline, and you can add it to your home screen.
- Nothing you enter leaves the phone.

No ads, no sign-ups, no build step. Same approach as [Chalk](https://github.com/parth8/chalk).

---

## Using it

1. **Pick the game:** Teen Patti or Hold'em.
2. **Pick your cards** with two taps each: a rank, then a suit (either order). The highlighted slot fills and the highlight moves on. A card already picked can't be picked twice. Tap a card to change it, or ⌫ to take back the last one.
3. **Set the table:**
   - How many other players are still in, and in Teen Patti how many of them are **playing blind**.
   - How the seen players are playing: **Any**, **Staying in** or **Raising**.
   - The **pot**, and what it costs **to stay in** (chaal) or **to call**.
   - **+ a round** adds one round of everyone paying to the pot. Blind players count as half a chaal.
   - **New hand** clears the cards and the pot. Your stake and the table settings stay, since they rarely change between hands.

It works everything out as you tap, with no button to press:

- **Your hand, by name:** "Pair of kings", "High card: ace high", "Colour (all hearts), jack high".
  - A tag shows the kind of hand. High-card hands are shown in grey, so you learn to tell strong from weak at a glance.
  - A strength word goes with it: Very strong, Strong, Okay, Weak or Very weak.
- **How it ranks:**
  - Teen Patti: the share of all 22,100 possible hands it beats.
  - Hold'em before the flop: the share of starting hands it beats.
  - Hold'em after the flop: your draws and outs, with the exact chance of improving by the river.
- **Your chance to win** against the players still in, also drawn as a bar with a mark where staying in starts to pay.
- **The advice:** Raise, Stay in or Call, Close call, or Pack or Fold. It shows the break-even chance and what the bet wins or loses on average. **Why?** explains the sum step by step.

**Playing blind** (Teen Patti) works without cards: it gives the win chance for an unknown hand.

## The maths

- **Win chance.** Your cards against every hand the others could hold, for the cards still unseen.
  - **Exact** where it can be: Teen Patti against one player, and Hold'em against one player on the turn or river. Every hand they could hold (and every river card) is counted, weighted by how likely they'd still be in with it.
  - Otherwise the rest of the deck is dealt **until the answer is within about 0.3%** (one standard error), up to 80,000 deals. Ties count as a share of the pot.
  - Opponents' hands are drawn straight from their range: every possible hand is weighted once, then dealt in proportion to its weight. That makes it fast enough for a phone, with a quick estimate first and the precise number a moment later. The sums run in a background worker, so tapping never stutters.
- **How they're playing.** Someone who keeps paying or raising usually holds more than a random hand. Each style is a **soft range**: weak hands become unlikely, not impossible, because people bluff.
  - **Staying in** leans to better-than-average hands; **Raising** to strong ones; **Any** is any hand (no idea, or they're blind).
  - **Hold'em after the flop:** what matters most is how their hand ranks *on this board*. Every hand they could hold is ranked on the board, a flush or straight draw counts as a decent hand, and the starting hand counts for a little. So a raiser on Q-7-3 is assumed to have hit it, and A-K with no pair drops from 54% against any hand to about 19% against a raiser.
  - **Teen Patti:** players who haven't looked at their cards (blind) hold any hand, so they're counted separately.
- **More numbers:**
  - Hold'em after the flop: **the share of all hands you beat right now** (exact), and draws and outs with the exact chance of improving by the river.
  - Teen Patti against several players: your chance **one-on-one with a seen player**, for a show or side show.
- **Does it pay.** Putting in *stake* to win *pot* pays on average when your win chance is above *stake* ÷ (*pot* + *stake*).
  - The average result of the bet is *win chance* × (*pot* + *stake*) − *stake*.
  - Within 4 points of break-even it's a **close call**.
  - **Raise** needs a clearly strong hand: a win chance of at least 50%, and at least 1.5× an equal share of the pot, and 15 points above break-even.
  - **How much:** in Teen Patti a raise doubles the chaal. In Hold'em, a bet of about 60% of the pot, or a raise to about three times the bet.
  - These figures cover this bet only. More betting later changes the sums, so check again each round.
- **Hold'em starting hands.** The win chance of each of the 169 starting hands against one random hand, from 300,000 simulated deals each. It's stored in `js/poker/preflop.js`, made by `npm run preflop`, and matches the published figures (AA 85.2%, KK 82.4%, AKs 67%).

Odds are averages over many hands: a good bet can still lose this one. Only play with money you can afford to lose.

## Rules

**Teen Patti**, highest first. Suits never break a tie.

| Hand | What it is | How often |
|---|---|---|
| Trail | three of a kind | 0.24% |
| Pure sequence | three in a row, one suit | 0.22% |
| Sequence | three in a row | 3.3% |
| Colour | all one suit | 5.0% |
| Pair | two of a rank | 16.9% |
| High card | none of the above | 74.4% |

Sequences: by default A-K-Q is the highest, then A-2-3, then K-Q-J down to 4-3-2, the most common house rule. Tables that play A-2-3 as the highest or the lowest sequence can set that in the ⋯ menu, and every strength and win chance follows it. Variations such as Muflis, AK47 and jokers aren't covered.

**Texas Hold'em:** the standard ranking, from straight flush down to high card, with the best five of your seven cards. An ace counts high or low in straights.

## Project structure

The two games are kept apart, each with its own rules and its own screen pieces. What they share lives in `js/cards/` and `js/core/`.

```
index.html, css/app.css   The one screen, and its look (dark and light)
manifest.webmanifest      Name and icons for add to home screen
sw.js                     Offline: serves the app from the cache
js/
  app.js                  The screen: picker, table inputs, result, sheets
  cards/
    deck.js               52 cards, names, drawing, a seeded random generator
    odds.js               Break-even, average result, the advice, the playing styles
    sim.js                Soft ranges, dealing from a range, simulating to a set precision
    picker.js             Two-tap card picking
    worker.js, calc.js    Win-chance sums off the main thread
  teenpatti/
    engine.js             Hand ranking, strength table, win chance
    ui.js                 Teen Patti's words, lessons and rankings
  poker/
    engine.js             Best five of seven, starting hands, outs and draws, win chance
    preflop.js            The 169 starting hands' win chances (generated)
    ui.js                 Hold'em's words, lessons and rankings
  core/                   DOM and sheet helpers, storage, add to home screen (from Chalk)
tools/                    preflop.mjs (starting-hand table), build-icons.mjs
tests/                    Rules and odds tests (node --test), browser tests
```

## Running and testing

```sh
python3 -m http.server 8766        # then open http://localhost:8766
npm test                           # hand counts, rules, odds (Node 22+)
NODE_PATH=$(npm root -g) node tests/app.e2e.mjs   # browser tests (needs Playwright and the server above)
```

The tests check every count against the textbook figures:
- In Teen Patti, the number of each kind of hand among all 22,100.
- In poker, the number of each kind among all 2,598,960 five-card hands.

They also check known match-ups (aces win 85% against one random hand) and the advice for set cases.

To publish: Settings → Pages → Deploy from a branch → `main`, `/ (root)`.
