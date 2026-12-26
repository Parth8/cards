// Browser tests: picking cards, the advice, both games, on a phone-sized screen.
//   python3 -m http.server 8766 &
//   NODE_PATH=$(npm root -g) node tests/app.e2e.mjs

import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE || "http://localhost:8766/";
const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
const p = await ctx.newPage();
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => m.type() === "error" && errors.push(m.text()));

const pick = async (rank, suit) => {
  await p.click(`.key.rank:text-is("${rank}")`);
  await p.click(`.key.suit[aria-label="${suit}"]`);
};
const result = () => p.textContent("#result");
/** Wait for the precise win chance (no "≈"), and return it as a number. */
async function chance() {
  await p.waitForFunction(() => /^\d/.test(document.querySelector(".r-num")?.textContent || ""), null, { timeout: 15000 });
  return Number((await p.textContent(".r-num")).replace(/[^\d.]/g, ""));
}
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`ok - ${name}`);
  } catch (err) {
    console.log(`not ok - ${name}`);
    throw err;
  }
};

try {
  await p.goto(SITE);

  await step("Teen Patti: pick three cards in two taps each, see the hand and the win chance", async () => {
    assert.match(await result(), /Pick your 3 cards/);
    await pick("K", "spades");
    await p.click('.key.rank:text-is("K")');
    assert.equal(await p.isDisabled('.key.suit[aria-label="spades"]'), true, "the K♠ can't be picked twice");
    await p.click('.key.suit[aria-label="hearts"]');
    assert.match(await result(), /1 more card/);
    await pick("9", "clubs");
    assert.match(await result(), /Pair of kings/);
    assert.match(await result(), /Beats 90% of all hands/);
    assert.equal(await p.locator(".keypad.done").count(), 1, "the keypad dims once every card is picked");
    const c = await chance();
    assert.ok(c > 76 && c < 84, `about 80% against two players: ${c}`);
    assert.match(await result(), /Add the pot and the stake/);
  });

  await step("the advice: break-even, average gain, and raise / stay in / pack", async () => {
    await p.fill("#pot", "60");
    await p.fill("#call", "20");
    assert.match(await result(), /Raise/);
    assert.match(await result(), /Needs 25% to break even/);
    await p.click(".why");
    assert.match(await p.textContent("#sheet"), /20 ÷ 80 = 25%/);
    await p.click("#sheet .close");
  });

  await step("change one card; a weak hand says it's a high card, and to pack when it costs too much", async () => {
    await p.click(".slot >> nth=0");
    assert.equal(await p.locator(".keypad.done").count(), 0, "keypad live again to change the card");
    await pick("7", "diamonds");
    assert.match(await result(), /High card: king high/);
    assert.equal(await p.textContent(".tag.weak"), "High card");
    await p.fill("#pot", "10");
    await p.fill("#call", "50");
    await chance();
    assert.match(await result(), /Pack/);
  });

  await step("playing blind: no cards needed, about 1 in 3 against two players", async () => {
    await p.click("#blind");
    assert.equal(await p.locator(".slot").count(), 0);
    assert.match(await result(), /Playing blind/);
    const c = await chance();
    assert.ok(Math.abs(c - 33) <= 3, String(c));
    await p.click("#blind");
  });

  await step("players and how they play change the chance, and are remembered", async () => {
    await p.click("#new");
    await pick("A", "spades");
    await pick("A", "hearts");
    await pick("A", "diamonds");
    assert.match(await result(), /Trail of aces/);
    await p.click("#more");
    assert.equal(await p.textContent("#players"), "3");
    await p.click('#style button:has-text("Raising")');
    assert.match(await result(), /raising/);
    await p.reload();
    assert.equal(await p.textContent("#players"), "3");
    assert.equal(await p.getAttribute('#style button:has-text("Raising")', "aria-checked"), "true");
  });

  await step("blind players count as any hand; '+ a round' adds a round of stakes; New hand keeps the stake", async () => {
    await p.click('#style button:has-text("Raising")');
    await p.click("#new");
    await pick("Q", "spades");
    await pick("Q", "diamonds");
    await pick("5", "clubs");
    const seen = await chance();
    await p.click("#bmore");
    assert.equal(await p.textContent("#blind-opp"), "1");
    const oneBlind = await chance();
    assert.ok(oneBlind > seen + 3, `a blind player holds any cards, so a pair of queens does better: ${seen} → ${oneBlind}`);
    await p.fill("#pot", "40");
    await p.fill("#call", "10");
    // you (10) + 2 seen players (10 each) + 1 blind player (5)
    assert.equal(await p.textContent("#round"), "+35");
    await p.click("#round");
    assert.equal(await p.inputValue("#pot"), "75");
    assert.equal(await p.locator(".meter b").count(), 1, "the bar marks where it starts to pay");
    await p.click("#new");
    assert.equal(await p.inputValue("#pot"), "", "a new pot");
    assert.equal(await p.inputValue("#call"), "10", "the same stake");
    assert.equal(await p.locator(".slot.empty").count(), 3);
    await p.click("#bfewer");
  });

  await step("house rule: A-2-3 lowest makes it a weaker hand", async () => {
    await pick("A", "spades");
    await pick("2", "diamonds");
    await pick("3", "clubs");
    const before = await p.textContent(".r-lines p >> nth=0");
    await p.click("#menu");
    await p.click('#sheet button:has-text("Lowest")');
    await p.click("#sheet .close");
    assert.notEqual(await p.textContent(".r-lines p >> nth=0"), before);
    assert.match(await p.textContent(".r-lines p >> nth=0"), /Beats 9\d%/);
    await p.click("#menu");
    await p.click('#sheet button:has-text("Second highest")');
    await p.click("#sheet .close");
  });

  await step("Hold'em: two cards, then the flop; draws and outs; the turn and river", async () => {
    await p.click('#game [data-game="poker"]');
    assert.match(await result(), /Pick your 2 cards/);
    await pick("A", "hearts");
    await pick("K", "hearts");
    assert.match(await result(), /Ace-king suited/);
    assert.match(await result(), /Better than 9\d% of starting hands/);
    await p.click(".key.back");
    assert.match(await result(), /1 more card/, "⌫ takes back the last card");
    await pick("K", "hearts");
    await pick("Q", "hearts");
    assert.match(await result(), /The flop is 3 cards/);
    await pick("7", "hearts");
    await pick("2", "clubs");
    assert.match(await result(), /Flush draw · 15 outs, 54% by the river/);
    await chance();
    await pick("3", "hearts");
    assert.match(await result(), /Flush \(hearts\), ace high/);
    await chance();
    await p.fill("#pot", "100");
    await p.fill("#call", "0");
    assert.match(await result(), /Bet/);
  });

  await step("hand rankings and the menu", async () => {
    await p.click("#learn");
    assert.match(await p.textContent("#sheet"), /Royal flush|Straight flush/);
    await p.click("#sheet .close");
    await p.click('#game [data-game="teenpatti"]');
    await p.click("#learn");
    assert.match(await p.textContent("#sheet"), /Trail[\s\S]*Pure sequence[\s\S]*Sequence[\s\S]*Colour[\s\S]*Pair[\s\S]*High card/);
    assert.match(await p.textContent("#sheet"), /0\.2% of hands/);
    await p.click("#sheet .close");
    await p.click("#menu");
    await p.click('#sheet button:has-text("Light theme")');
    assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), "light");
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false, "no sideways scroll");
  });

  assert.deepEqual(errors, []);
  console.log("all browser tests passed");
} finally {
  await browser.close();
}
