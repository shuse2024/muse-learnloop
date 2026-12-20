// srs.js — spaced-repetition scheduling (pure logic, no DOM).
// Works in the browser as window.SRS and in Node via require().
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.SRS = api;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  // Interval ladder in days. Short-term queue = new cards and cards that
  // fell back (interval 0-1); long-term = climbing this ladder.
  const LADDER = [1, 3, 7, 14, 30, 60];
  const GRADES = ["again", "hard", "good", "easy"]; // 忘了 / 模糊 / 记得 / 很熟

  function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function addDays(iso, days) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    return toISODate(dt);
  }

  function diffDays(fromISO, toISO) {
    const a = fromISO.split("-").map(Number);
    const b = toISO.split("-").map(Number);
    return Math.round(
      (Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86400000
    );
  }

  // A brand-new card is due today and sits in the short-term queue.
  function newCard(fields, todayISO) {
    return Object.assign(
      {
        front: "",
        back: "",
        explanation: "",
        sourceUnit: "",
        tags: "",
        status: "new", // new | short | long | mastered
        intervalDays: 0,
        nextReviewDate: todayISO,
        reviewCount: 0,
        correctCount: 0,
        consecutiveCorrect: 0,
        lastGrade: null,
        lastReviewedDate: null,
        isSeed: false,
      },
      fields
    );
  }

  function rungIndex(intervalDays) {
    let idx = -1;
    for (let i = 0; i < LADDER.length; i++) {
      if (intervalDays >= LADDER[i]) idx = i;
    }
    return idx; // -1 for interval 0 (new card)
  }

  function isMastered(card) {
    return card.intervalDays >= 30 && card.consecutiveCorrect >= 3;
  }

  function statusFor(card) {
    if (isMastered(card)) return "mastered";
    if (card.reviewCount === 0) return "new";
    return card.intervalDays <= 1 ? "short" : "long";
  }

  // Apply a self-rating; returns a NEW card object (input untouched).
  // again 忘了: reset to 1 day, back to short-term queue, due tomorrow.
  // hard  模糊: step one rung down (floor 1 day).
  // good  记得: step one rung up (new card -> 1 day).
  // easy  很熟: skip a rung (two rungs up, capped at ladder top).
  function grade(card, gradeName, todayISO) {
    if (!GRADES.includes(gradeName)) throw new Error("unknown grade: " + gradeName);
    const idx = rungIndex(card.intervalDays || 0);
    let nextIdx;
    if (gradeName === "again") nextIdx = 0;
    else if (gradeName === "hard") nextIdx = Math.max(0, idx - 1);
    else if (gradeName === "good") nextIdx = Math.min(LADDER.length - 1, idx + 1);
    else nextIdx = Math.min(LADDER.length - 1, idx + 2);

    const correct = gradeName === "good" || gradeName === "easy";
    const next = Object.assign({}, card, {
      intervalDays: LADDER[nextIdx],
      reviewCount: (card.reviewCount || 0) + 1,
      correctCount: (card.correctCount || 0) + (correct ? 1 : 0),
      consecutiveCorrect: correct ? (card.consecutiveCorrect || 0) + 1 : 0,
      lastGrade: gradeName,
      lastReviewedDate: todayISO,
    });
    next.nextReviewDate = addDays(todayISO, next.intervalDays);
    next.status = statusFor(next);
    return next;
  }

  function isDue(card, todayISO) {
    return !card.nextReviewDate || card.nextReviewDate <= todayISO;
  }

  function dueCards(cards, todayISO) {
    return cards
      .filter((c) => isDue(c, todayISO))
      .sort((a, b) => String(a.nextReviewDate).localeCompare(String(b.nextReviewDate)));
  }

  // Counts of cards coming due on each of the next `days` days (index 0 = today,
  // overdue cards fold into today).
  function dueDistribution(cards, todayISO, days) {
    const n = days || 7;
    const out = new Array(n).fill(0);
    for (const c of cards) {
      const d = diffDays(todayISO, c.nextReviewDate || todayISO);
      if (d < 0) out[0]++;
      else if (d < n) out[d]++;
    }
    return out;
  }

  return { LADDER, GRADES, toISODate, addDays, diffDays, newCard, grade, isDue, dueCards, dueDistribution, isMastered };
});
