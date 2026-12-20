import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const SRS = createRequire(import.meta.url)("../srs.js");
const TODAY = "2026-12-20";

test("new card is due today, in short-term queue", () => {
  const c = SRS.newCard({ front: "q", back: "a" }, TODAY);
  assert.equal(c.nextReviewDate, TODAY);
  assert.equal(c.intervalDays, 0);
  assert.equal(c.status, "new");
  assert.equal(SRS.isDue(c, TODAY), true);
  assert.deepEqual(SRS.dueCards([c], TODAY), [c]);
});

test("忘了 (again) resets to 1 day, short-term, due tomorrow", () => {
  const c = Object.assign(SRS.newCard({}, TODAY), {
    intervalDays: 14, reviewCount: 5, correctCount: 4, consecutiveCorrect: 3,
  });
  const n = SRS.grade(c, "again", TODAY);
  assert.equal(n.intervalDays, 1);
  assert.equal(n.nextReviewDate, "2026-12-21");
  assert.equal(n.status, "short");
  assert.equal(n.consecutiveCorrect, 0);
  assert.equal(n.reviewCount, 6);
  assert.equal(n.correctCount, 4);
  // input untouched
  assert.equal(c.intervalDays, 14);
});

test("模糊 (hard) steps one rung down, floor 1 day", () => {
  const c = Object.assign(SRS.newCard({}, TODAY), { intervalDays: 7, reviewCount: 2 });
  const n = SRS.grade(c, "hard", TODAY);
  assert.equal(n.intervalDays, 3);
  assert.equal(n.nextReviewDate, "2026-12-23");
  const floor = SRS.grade(Object.assign(SRS.newCard({}, TODAY), { intervalDays: 1, reviewCount: 1 }), "hard", TODAY);
  assert.equal(floor.intervalDays, 1);
  assert.equal(floor.status, "short");
});

test("记得 (good) steps up the ladder 1/3/7/14/30/60", () => {
  let c = SRS.newCard({}, TODAY);
  const seen = [];
  let day = TODAY;
  for (let i = 0; i < 7; i++) {
    c = SRS.grade(c, "good", day);
    seen.push(c.intervalDays);
    day = c.nextReviewDate;
  }
  assert.deepEqual(seen, [1, 3, 7, 14, 30, 60, 60]); // capped at top
});

test("很熟 (easy) skips a rung", () => {
  const c = Object.assign(SRS.newCard({}, TODAY), { intervalDays: 1, reviewCount: 1 });
  const n = SRS.grade(c, "easy", TODAY);
  assert.equal(n.intervalDays, 7); // 1 -> skip 3 -> 7
  assert.equal(n.status, "long");
  const fresh = SRS.grade(SRS.newCard({}, TODAY), "easy", TODAY);
  assert.equal(fresh.intervalDays, 3); // new -> skip 1 -> 3
});

test("mastery needs interval >= 30 and >= 3 consecutive correct", () => {
  let c = Object.assign(SRS.newCard({}, TODAY), {
    intervalDays: 14, reviewCount: 4, correctCount: 4, consecutiveCorrect: 2,
  });
  c = SRS.grade(c, "good", TODAY); // -> 30 days, 3 consecutive
  assert.equal(c.intervalDays, 30);
  assert.equal(SRS.isMastered(c), true);
  assert.equal(c.status, "mastered");

  // 30-day interval but only 2 consecutive correct: not mastered
  const notYet = Object.assign(SRS.newCard({}, TODAY), {
    intervalDays: 30, reviewCount: 6, consecutiveCorrect: 2,
  });
  assert.equal(SRS.isMastered(notYet), false);

  // forgetting a mastered card drops it back to short-term
  const dropped = SRS.grade(c, "again", TODAY);
  assert.equal(dropped.status, "short");
  assert.equal(SRS.isMastered(dropped), false);
});

test("due distribution folds overdue into today", () => {
  const cards = [
    Object.assign(SRS.newCard({}, TODAY), { nextReviewDate: "2026-12-18" }), // overdue
    Object.assign(SRS.newCard({}, TODAY), { nextReviewDate: TODAY }),
    Object.assign(SRS.newCard({}, TODAY), { nextReviewDate: "2026-12-22" }),
    Object.assign(SRS.newCard({}, TODAY), { nextReviewDate: "2027-01-15" }), // beyond window
  ];
  assert.deepEqual(SRS.dueDistribution(cards, TODAY, 7), [2, 0, 1, 0, 0, 0, 0]);
});

test("unknown grade throws", () => {
  assert.throws(() => SRS.grade(SRS.newCard({}, TODAY), "perfect", TODAY));
});
