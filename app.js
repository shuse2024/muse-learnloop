"use strict";
/* Muse LearnLoop workbench — zero dependencies, local-first.
   Course packs are shareable JSON. Learner state is private JSON kept in
   localStorage unless the learner exports it to a private repository. */

const STORAGE_KEY = "muse-learnloop-v2";
const LEGACY_STORAGE_KEY = "learning-workbench-v1";
const STATE_FORMAT = "muse-learnloop-state";
const COURSE_FORMAT = "muse-learnloop-course";
const PRIVATE_BUNDLE_FORMAT = "muse-learnloop-private-bundle";
const SCHEMA_VERSION = 2;

const DEFAULT_COURSE = {
  format: COURSE_FORMAT,
  schemaVersion: SCHEMA_VERSION,
  id: "learnloop-starter",
  title: "Muse LearnLoop 入门",
  subtitle: "把资料编译成 wiki，再用练习、验收和间隔复习形成闭环",
  targetDate: "",
  dailyCapacityHours: 2,
  units: [
    {
      id: "collect",
      date: "",
      hours: 1,
      title: "收集原始资料",
      description: "保存网页、PDF、转录、笔记或 GitHub 仓库的来源清单；原始资料只读，不直接改写。",
      links: [{ label: "数据格式", url: "docs/DATA-FORMAT.md" }]
    },
    {
      id: "compile",
      date: "",
      hours: 2,
      title: "编译成 wiki",
      description: "让 LLM 把资料整理成总览、概念、实体、对比和综合页，并保留来源与日期。",
      links: [{ label: "架构说明", url: "docs/ARCHITECTURE.md" }]
    },
    {
      id: "practice",
      date: "",
      hours: 2,
      title: "练习与验收",
      description: "为每个单元写可检查的产物：练习、错题、证据链接和验收标准，而不是只标记“看过”。",
      links: [{ label: "使用案例", url: "docs/CASES.md" }]
    },
    {
      id: "review",
      date: "",
      hours: 1,
      title: "间隔复习与 lint",
      description: "把关键问题做成记忆卡；定期检查矛盾、过期说法、孤立页面和缺失链接。",
      links: []
    }
  ],
  acceptanceItems: [
    { key: "source", title: "来源可回查", description: "重要结论能回到原始资料、commit 或页码。" },
    { key: "wiki", title: "Wiki 已编译", description: "有索引、概念页和综合页，不是原始资料堆积。" },
    { key: "evidence", title: "学习证据齐全", description: "每个完成单元都有产物、练习结果或证据备注。" },
    { key: "review", title: "复习队列运行", description: "到期卡片已复习，答错卡片回到短期队列。" }
  ],
  seedCards: [
    {
      front: "LLM Wiki 和普通 RAG 的核心区别是什么？",
      back: "LLM Wiki 先把原始资料编译成持续维护的 wiki，查询时先读 wiki；普通 RAG 通常在每次提问时重新检索原始片段。成熟形态会把两者结合。",
      explanation: "编译适合沉淀结构与综合判断，检索适合回查原文和处理大规模、快速变化的资料。",
      sourceUnit: "入门",
      tags: "LLM Wiki,RAG"
    },
    {
      front: "为什么公开框架仓库和私有学习数据仓库要分开？",
      back: "公开仓库放通用代码、模板和示例；私有仓库放个人资料、进度、错题和复习记录，避免公开时泄露历史提交中的私人内容。",
      explanation: ".gitignore 不是隐私边界，Git 历史同样需要审查。",
      sourceUnit: "入门",
      tags: "隐私,GitHub"
    },
    {
      front: "什么才算一个学习单元真正完成？",
      back: "有可检查的证据：产物、练习结果、验收记录或能独立复述的关键判断，而不只是打开过链接。",
      explanation: "证据让多位协作者和未来的自己都能复查进度。",
      sourceUnit: "入门",
      tags: "验收,证据"
    }
  ],
  knowledge: [
    {
      title: "Muse LearnLoop 使用案例",
      category: "文档",
      url: "docs/CASES.md",
      note: "AI Agent、英语、数学备考和研究阅读四种可落地用法。"
    }
  ]
};

let state = loadState();
let reviewQueue = null;
let reviewIndex = 0;
let reviewShown = false;
let reviewResults = [];
let deferredInstallPrompt = null;

function todayISO() {
  return SRS.toISODate(new Date());
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function number(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function safeUrl(value) {
  const raw = text(value).trim();
  if (!raw) return "";
  if (/^(docs|examples|templates)\//.test(raw) || raw.startsWith("./") || raw.startsWith("../")) return raw;
  try {
    const url = new URL(raw, window.location.href);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function normalizeLink(link) {
  if (Array.isArray(link)) return { label: text(link[0], "链接"), url: safeUrl(link[1]) };
  if (!isObject(link)) return null;
  const url = safeUrl(link.url);
  return url ? { label: text(link.label, url), url } : null;
}

function normalizeCourse(input) {
  const source = isObject(input) ? input : {};
  const units = Array.isArray(source.units) ? source.units : [];
  const acceptanceItems = Array.isArray(source.acceptanceItems)
    ? source.acceptanceItems
    : Array.isArray(source.acceptance)
      ? source.acceptance
      : [];
  const seedCards = Array.isArray(source.seedCards) ? source.seedCards : [];
  const knowledge = Array.isArray(source.knowledge) ? source.knowledge : [];

  return {
    format: COURSE_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    id: text(source.id, "custom-course").trim() || "custom-course",
    title: text(source.title, "未命名课程").trim() || "未命名课程",
    subtitle: text(source.subtitle),
    targetDate: /^\d{4}-\d{2}-\d{2}$/.test(text(source.targetDate)) ? source.targetDate : "",
    dailyCapacityHours: Math.max(0.25, number(source.dailyCapacityHours, 2)),
    units: units.filter(isObject).map((unit, index) => ({
      id: text(unit.id, `unit-${index + 1}`).trim() || `unit-${index + 1}`,
      date: /^\d{4}-\d{2}-\d{2}$/.test(text(unit.date)) ? unit.date : "",
      hours: Math.max(0, number(unit.hours)),
      title: text(unit.title, `单元 ${index + 1}`),
      description: text(unit.description || unit.desc),
      links: (Array.isArray(unit.links) ? unit.links : []).map(normalizeLink).filter(Boolean)
    })),
    acceptanceItems: acceptanceItems.filter(isObject).map((item, index) => ({
      key: text(item.key, `check-${index + 1}`).trim() || `check-${index + 1}`,
      title: text(item.title, `验收项 ${index + 1}`),
      description: text(item.description || item.desc)
    })),
    seedCards: seedCards.filter(isObject).map((card) => ({
      front: text(card.front),
      back: text(card.back),
      explanation: text(card.explanation),
      sourceUnit: text(card.sourceUnit),
      tags: text(card.tags)
    })).filter((card) => card.front && card.back),
    knowledge: knowledge.filter(isObject).map((item, index) => ({
      id: number(item.id, index + 1),
      title: text(item.title, "未命名材料"),
      category: text(item.category),
      url: safeUrl(item.url),
      note: text(item.note)
    }))
  };
}

function cardsFromCourse(course) {
  const today = todayISO();
  return course.seedCards.map((card, index) =>
    SRS.newCard(Object.assign({ id: index + 1, isSeed: true }, clone(card)), today)
  );
}

function stateFromCourse(courseInput) {
  const course = normalizeCourse(courseInput);
  return {
    format: STATE_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    course,
    planChoice: "custom",
    tasks: [],
    acceptance: [],
    knowledge: clone(course.knowledge),
    reminders: { memoryReview: true, sourceRefresh: true, weeklyLint: true },
    bundleMeta: null,
    memoryCards: cardsFromCourse(course)
  };
}

function legacyCourseFromState(source) {
  const tasks = Array.isArray(source.tasks) ? source.tasks : [];
  const acceptance = Array.isArray(source.acceptance) ? source.acceptance : [];
  return normalizeCourse({
    id: "imported-legacy-workbench",
    title: "导入的学习工作台",
    subtitle: "由旧版 learning-workbench 备份迁移",
    units: tasks.map((task, index) => ({
      id: text(task.unitId, `legacy-unit-${index + 1}`),
      title: text(task.unitId, `旧单元 ${index + 1}`),
      description: "旧版备份未包含课程定义；可导入课程包恢复完整单元说明。",
      hours: 0,
      links: []
    })),
    acceptanceItems: acceptance.map((item, index) => ({
      key: text(item.key, `legacy-check-${index + 1}`),
      title: text(item.key, `旧验收项 ${index + 1}`),
      description: "旧版备份未包含验收说明。"
    })),
    seedCards: [],
    knowledge: Array.isArray(source.knowledge) ? source.knowledge : []
  });
}

function normalizeState(input) {
  const source = isObject(input) ? input : {};
  const hasCourse = isObject(source.course);
  const course = hasCourse ? normalizeCourse(source.course) : legacyCourseFromState(source);
  const fallback = stateFromCourse(course);
  const memoryCards = Array.isArray(source.memoryCards) ? source.memoryCards : fallback.memoryCards;

  return {
    format: STATE_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    course,
    planChoice: text(source.planChoice, fallback.planChoice),
    tasks: Array.isArray(source.tasks) ? source.tasks.filter(isObject).map((task) => ({
      unitId: text(task.unitId),
      status: ["todo", "doing", "done"].includes(task.status) ? task.status : "todo",
      evidence: text(task.evidence),
      minutes: Math.max(0, number(task.minutes))
    })) : [],
    acceptance: Array.isArray(source.acceptance) ? source.acceptance.filter(isObject).map((item) => ({
      key: text(item.key),
      status: ["todo", "doing", "done"].includes(item.status) ? item.status : "todo",
      note: text(item.note)
    })) : [],
    knowledge: Array.isArray(source.knowledge) ? source.knowledge.filter(isObject).map((item, index) => ({
      id: number(item.id, index + 1),
      title: text(item.title, "未命名材料"),
      category: text(item.category),
      url: safeUrl(item.url),
      note: text(item.note)
    })) : fallback.knowledge,
    reminders: Object.assign({}, fallback.reminders, isObject(source.reminders) ? source.reminders : {}),
    bundleMeta: isObject(source.bundleMeta) ? clone(source.bundleMeta) : null,
    memoryCards: memoryCards.filter(isObject).map((card, index) => Object.assign(
      SRS.newCard({ id: index + 1 }, todayISO()),
      clone(card),
      { id: number(card.id, index + 1) }
    ))
  };
}

function loadState() {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    if (current) return normalizeState(JSON.parse(current));
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) return normalizeState(JSON.parse(legacy));
  } catch {
    // A damaged local copy should not prevent the workbench from opening.
  }
  return stateFromCourse(DEFAULT_COURSE);
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function setMessage(message) {
  const el = document.getElementById("app-message");
  if (el) el.textContent = message || "";
}

function taskOf(unitId) {
  return state.tasks.find((task) => task.unitId === unitId) ||
    { unitId, status: "todo", evidence: "", minutes: 0 };
}

function setTask(unitId, patch) {
  const index = state.tasks.findIndex((task) => task.unitId === unitId);
  const next = Object.assign({}, taskOf(unitId), patch);
  if (index >= 0) state.tasks[index] = next;
  else state.tasks.push(next);
  save();
  render();
}

function acceptanceOf(key) {
  return state.acceptance.find((item) => item.key === key) ||
    { key, status: "todo", note: "" };
}

function setAcceptance(key, patch) {
  const index = state.acceptance.findIndex((item) => item.key === key);
  const next = Object.assign({}, acceptanceOf(key), patch);
  if (index >= 0) state.acceptance[index] = next;
  else state.acceptance.push(next);
  save();
  render();
}

function progress() {
  const today = todayISO();
  const units = state.course.units;
  const current = units.find((unit) => taskOf(unit.id).status !== "done") || null;
  const slip = current && current.date ? Math.max(0, SRS.diffDays(current.date, today)) : 0;
  let doneHours = 0;
  let remainingHours = 0;
  let doneUnits = 0;

  for (const unit of units) {
    const task = taskOf(unit.id);
    if (task.status === "done") {
      doneUnits += 1;
      doneHours += task.minutes ? task.minutes / 60 : unit.hours;
    } else {
      remainingHours += unit.hours;
    }
  }

  const hasTarget = Boolean(state.course.targetDate);
  const daysLeft = hasTarget ? Math.max(0, SRS.diffDays(today, state.course.targetDate)) : null;
  const perDay = hasTarget ? remainingHours / Math.max(1, daysLeft) : null;
  const capacity = state.course.dailyCapacityHours || 2;
  const risk = !current || remainingHours === 0 || !hasTarget
    ? "normal"
    : perDay <= capacity
      ? "normal"
      : perDay <= capacity * 1.3
        ? "tight"
        : "cannot";

  return { current, slip, doneHours, remainingHours, doneUnits, daysLeft, perDay, risk, capacity };
}

const RISK_LABEL = { normal: "正常", tight: "紧张", cannot: "塞不进" };
const STATUS_LABEL = { todo: "待做", doing: "进行中", done: "已完成" };

function renderHeader() {
  document.title = `${state.course.title} · Muse LearnLoop`;
  document.getElementById("course-title").textContent = state.course.title;
  document.getElementById("course-subtitle").textContent =
    state.course.subtitle || "Muse LearnLoop 学习工作台";
}

function renderProgress() {
  const p = progress();
  const due = SRS.dueCards(state.memoryCards, todayISO()).length;
  const el = document.getElementById("progress-bar");
  el.className = "card progress" +
    (p.risk === "tight" ? " risk-tight" : p.risk === "cannot" ? " risk-cannot" : "");
  el.innerHTML = `
    <div class="current">${p.current
      ? `当前单元：${esc(p.current.title)}${p.slip ? `（已顺延 ${p.slip} 天）` : ""}`
      : state.course.units.length ? "全部单元已确认完成" : "尚未导入课程单元"}</div>
    <div class="stats">
      <span>单元 <b>${p.doneUnits} / ${state.course.units.length}</b></span>
      <span>已完成 <b>${fmt(p.doneHours)} 小时</b></span>
      <span>剩余 <b>${fmt(p.remainingHours)} 小时</b></span>
      ${p.daysLeft === null ? "<span>目标日期 <b>未设置</b></span>" : `
        <span>距目标 <b>${p.daysLeft} 天</b></span>
        <span>约需 <b>${fmt(p.perDay)} 小时/天</b></span>
        <span>每日容量 <b>${fmt(p.capacity)} 小时</b></span>
        <span>风险档 <b class="risk-${p.risk === "normal" ? "normal" : `${p.risk}-t`}">${RISK_LABEL[p.risk]}</b></span>`}
      <span>今日到期记忆卡 <b>${due} 张</b></span>
    </div>
    ${p.risk === "cannot" ? `<p class="desc">剩余工作量超过每日容量：请明确选择加时、缩小范围或顺延目标，不要静默降低验收标准。</p>` : ""}`;
  const badge = document.getElementById("due-badge");
  badge.hidden = due === 0;
  badge.textContent = due;
}

function renderUnits() {
  const p = progress();
  const panel = document.getElementById("tab-units");
  if (!state.course.units.length) {
    panel.innerHTML = `<div class="card muted">这个课程包没有学习单元。可导入 examples/ 中的示例，或按 templates/course-pack.json 创建自己的课程包。</div>`;
    return;
  }
  panel.innerHTML = state.course.units.map((unit) => {
    const task = taskOf(unit.id);
    const isCurrent = p.current && p.current.id === unit.id;
    return `<article class="card unit ${task.status === "done" ? "done" : ""} ${isCurrent ? "current-unit" : ""}">
      <div class="unit-head">
        ${unit.date ? `<span class="date">${esc(unit.date)}</span>` : ""}
        <strong>${esc(unit.title)}</strong>
        ${unit.hours ? `<span class="hours">${fmt(unit.hours)} 小时</span>` : ""}
        <span class="tag ${task.status}">${STATUS_LABEL[task.status]}</span>
        ${isCurrent ? '<span class="tag">当前单元</span>' : ""}
      </div>
      ${unit.description ? `<p class="desc">${esc(unit.description)}</p>` : ""}
      ${unit.links.length ? `<div class="links">${unit.links.map((link) =>
        `<a href="${escAttr(link.url)}" target="_blank" rel="noopener">${esc(link.label)} ↗</a>`).join("")}</div>` : ""}
      <div class="row">
        <label class="small">状态
          <select data-unit-status="${escAttr(unit.id)}">
            ${["todo", "doing", "done"].map((status) =>
              `<option value="${status}" ${task.status === status ? "selected" : ""}>${STATUS_LABEL[status]}</option>`).join("")}
          </select>
        </label>
        <label class="small">实际用时（分钟）
          <input type="number" min="0" step="5" value="${task.minutes || ""}" data-unit-minutes="${escAttr(unit.id)}" class="minutes-input">
        </label>
      </div>
      <div class="row">
        <input type="text" class="grow" placeholder="证据 / 备注（产物链接、笔记位置、卡在哪）"
          value="${escAttr(task.evidence || "")}" data-unit-evidence="${escAttr(unit.id)}">
        <button type="button" data-unit-save="${escAttr(unit.id)}">保存</button>
      </div>
    </article>`;
  }).join("");

  panel.querySelectorAll("[data-unit-status]").forEach((select) =>
    select.addEventListener("change", () => setTask(select.dataset.unitStatus, { status: select.value })));
  panel.querySelectorAll("[data-unit-save]").forEach((button) =>
    button.addEventListener("click", () => {
      const id = button.dataset.unitSave;
      setTask(id, {
        evidence: panel.querySelector(`[data-unit-evidence="${cssEscape(id)}"]`).value,
        minutes: Number(panel.querySelector(`[data-unit-minutes="${cssEscape(id)}"]`).value) || 0
      });
      setMessage("单元证据已保存到本机。");
    }));
}

function renderMemory() {
  const today = todayISO();
  const cards = state.memoryCards;
  const due = SRS.dueCards(cards, today);
  const mastered = cards.filter((card) => SRS.isMastered(card)).length;
  const short = cards.filter((card) => card.status === "new" || card.status === "short").length;
  const dist = SRS.dueDistribution(cards, today, 7);
  const maxDist = Math.max(1, ...dist);
  const dayNames = ["今天", "+1", "+2", "+3", "+4", "+5", "+6"];
  let sessionHtml = "";

  if (reviewQueue && reviewIndex < reviewQueue.length) {
    const card = cards.find((item) => item.id === reviewQueue[reviewIndex]);
    if (card) {
      sessionHtml = `<div class="card review-card">
        <div class="muted">复习中 ${reviewIndex + 1} / ${reviewQueue.length} · ${esc(card.sourceUnit || "")}${card.tags ? ` · ${esc(card.tags)}` : ""}</div>
        <p class="front">${esc(card.front)}</p>
        ${reviewShown ? `
          <div class="back"><p>${esc(card.back)}</p><p class="explain">${esc(card.explanation || "")}</p></div>
          <div class="grades">
            ${[["again", "忘了"], ["hard", "模糊"], ["good", "记得"], ["easy", "很熟"]].map(([grade, label]) => {
              const preview = SRS.grade(card, grade, today);
              return `<button type="button" data-grade="${grade}">${label}<small>${preview.intervalDays} 天后再来</small></button>`;
            }).join("")}
          </div>`
        : `<div class="row"><button type="button" class="primary" id="btn-show-answer">先想一想，再显示答案</button></div>`}
      </div>`;
    }
  } else if (reviewQueue) {
    const right = reviewResults.filter((result) => result === "good" || result === "easy").length;
    sessionHtml = `<div class="card"><strong>本轮完成</strong>：${reviewResults.length} 张，
      答对 ${right} 张（${reviewResults.length ? Math.round(right / reviewResults.length * 100) : 0}%）。
      答错的已回短期队列，明天再来。
      <div class="row"><button type="button" id="btn-review-done">收起</button></div></div>`;
  }

  const panel = document.getElementById("tab-memory");
  panel.innerHTML = `
    <div class="card">
      <strong>今日到期 ${due.length} 张</strong>
      <span class="muted">· 短期队列 ${short} 张 · 长期掌握 ${mastered} / ${cards.length} 张 ·
      间隔阶梯 ${SRS.LADDER.join(" / ")} 天</span>
      <div class="row">
        <button type="button" class="primary" id="btn-start-review" ${due.length ? "" : "disabled"}>
          开始复习（约 ${Math.max(1, Math.round(due.length * 40 / 60))} 分钟）</button>
      </div>
      <div class="dist">${dist.map((count, index) => `
        <div class="col"><div>${count || ""}</div>
        <div class="bar" style="height:${Math.round(count / maxDist * 44)}px"></div>
        <div>${dayNames[index]}</div></div>`).join("")}</div>
      <div class="muted">未来 7 天到期分布（逾期并入今天）</div>
    </div>
    ${sessionHtml}
    <div class="card">
      <strong>新增记忆卡</strong>
      <form class="stack" id="form-card">
        <input type="text" name="front" required placeholder="正面：问题（主动回忆的提示）">
        <textarea name="back" required placeholder="背面：答案"></textarea>
        <input type="text" name="explanation" placeholder="一句话解释（可选）">
        <div class="row no-margin">
          <input type="text" name="sourceUnit" class="grow" placeholder="来源单元">
          <input type="text" name="tags" class="grow" placeholder="标签，逗号分隔">
          <button type="submit" class="primary">加卡（今天到期）</button>
        </div>
      </form>
    </div>
    <div class="card">
      <div class="unit-head"><strong>全部卡片（${cards.length}）</strong></div>
      <input type="search" id="card-search" class="grow search-input" placeholder="搜索问题、来源或标签">
      <div class="table-wrap">
      <table class="cards"><thead><tr>
        <th>问题</th><th class="hide-sm">来源</th><th>状态</th><th>间隔</th><th>下次</th><th></th>
      </tr></thead><tbody id="card-rows"></tbody></table>
      </div>
    </div>`;

  const renderRows = () => {
    const query = panel.querySelector("#card-search").value.trim().toLowerCase();
    const visible = cards.filter((card) =>
      !query || `${card.front} ${card.back} ${card.sourceUnit} ${card.tags}`.toLowerCase().includes(query));
    panel.querySelector("#card-rows").innerHTML = visible.length ? visible.map((card) => `<tr>
        <td>${esc(card.front)}<div class="muted">${esc(card.tags || "")}</div></td>
        <td class="hide-sm">${esc(card.sourceUnit || "")}</td>
        <td>${{ new: "新卡", short: "短期", long: "长期", mastered: "已掌握" }[card.status] || esc(card.status)}
          <div class="muted">${card.correctCount || 0}/${card.reviewCount || 0} 对</div></td>
        <td>${card.intervalDays || 0} 天</td>
        <td>${esc(card.nextReviewDate || "")}</td>
        <td><button type="button" data-card-del="${card.id}">删</button></td>
      </tr>`).join("") : `<tr><td colspan="6" class="muted">没有匹配的卡片。</td></tr>`;
    panel.querySelectorAll("[data-card-del]").forEach((button) =>
      button.addEventListener("click", () => {
        if (!confirm("删除这张卡？删后不自动恢复。")) return;
        state.memoryCards = state.memoryCards.filter((card) => card.id !== Number(button.dataset.cardDel));
        save();
        render();
      }));
  };
  renderRows();
  panel.querySelector("#card-search").addEventListener("input", renderRows);

  const startButton = panel.querySelector("#btn-start-review");
  if (startButton) startButton.addEventListener("click", () => {
    reviewQueue = SRS.dueCards(state.memoryCards, todayISO()).map((card) => card.id);
    reviewIndex = 0;
    reviewShown = false;
    reviewResults = [];
    render();
  });
  const showButton = panel.querySelector("#btn-show-answer");
  if (showButton) showButton.addEventListener("click", () => {
    reviewShown = true;
    render();
  });
  panel.querySelectorAll("[data-grade]").forEach((button) =>
    button.addEventListener("click", () => {
      const id = reviewQueue[reviewIndex];
      const index = state.memoryCards.findIndex((card) => card.id === id);
      if (index >= 0) {
        state.memoryCards[index] = SRS.grade(state.memoryCards[index], button.dataset.grade, todayISO());
      }
      reviewResults.push(button.dataset.grade);
      reviewIndex += 1;
      reviewShown = false;
      save();
      render();
    }));
  const doneButton = panel.querySelector("#btn-review-done");
  if (doneButton) doneButton.addEventListener("click", () => {
    reviewQueue = null;
    render();
  });

  panel.querySelector("#form-card").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const id = Math.max(0, ...state.memoryCards.map((card) => card.id || 0)) + 1;
    state.memoryCards.push(SRS.newCard({
      id,
      front: text(form.get("front")).trim(),
      back: text(form.get("back")).trim(),
      explanation: text(form.get("explanation")).trim(),
      sourceUnit: text(form.get("sourceUnit")).trim(),
      tags: text(form.get("tags")).trim()
    }, todayISO()));
    save();
    render();
    setMessage("记忆卡已添加，今天到期。");
  });
}

function renderAcceptance() {
  const panel = document.getElementById("tab-acceptance");
  if (!state.course.acceptanceItems.length) {
    panel.innerHTML = `<div class="card muted">这个课程包没有验收项。建议至少包含来源、产物、练习和复习四类检查。</div>`;
    return;
  }
  panel.innerHTML = state.course.acceptanceItems.map((item) => {
    const current = acceptanceOf(item.key);
    return `<article class="card">
      <div class="unit-head"><strong>${esc(item.title)}</strong>
        <span class="tag ${current.status}">${STATUS_LABEL[current.status]}</span></div>
      ${item.description ? `<p class="desc">${esc(item.description)}</p>` : ""}
      <div class="row">
        <select data-acc-status="${escAttr(item.key)}" aria-label="${escAttr(item.title)}状态">
          ${["todo", "doing", "done"].map((status) =>
            `<option value="${status}" ${current.status === status ? "selected" : ""}>${STATUS_LABEL[status]}</option>`).join("")}
        </select>
        <input type="text" class="grow" placeholder="备注 / 证据位置" value="${escAttr(current.note || "")}" data-acc-note="${escAttr(item.key)}">
        <button type="button" data-acc-save="${escAttr(item.key)}">保存</button>
      </div>
    </article>`;
  }).join("");

  panel.querySelectorAll("[data-acc-status]").forEach((select) =>
    select.addEventListener("change", () => setAcceptance(select.dataset.accStatus, { status: select.value })));
  panel.querySelectorAll("[data-acc-save]").forEach((button) =>
    button.addEventListener("click", () => {
      setAcceptance(button.dataset.accSave, {
        note: panel.querySelector(`[data-acc-note="${cssEscape(button.dataset.accSave)}"]`).value
      });
      setMessage("验收证据已保存到本机。");
    }));
}

function renderKnowledge() {
  const panel = document.getElementById("tab-knowledge");
  panel.innerHTML = `
    <div class="card"><strong>新增材料</strong>
      <form class="stack" id="form-knowledge">
        <input type="text" name="title" required placeholder="标题">
        <div class="row no-margin">
          <input type="text" name="category" placeholder="分类（如 课程 / 论文 / 工具）">
          <input type="url" name="url" class="grow" placeholder="链接 https://…（可选）">
        </div>
        <input type="text" name="note" placeholder="备注（可选）">
        <div><button type="submit" class="primary">加入知识库</button></div>
      </form>
    </div>
    <div class="card">
      <input type="search" id="knowledge-search" class="grow search-input" placeholder="搜索标题、分类、链接或备注">
      <div id="knowledge-list"></div>
    </div>`;

  const renderList = () => {
    const query = panel.querySelector("#knowledge-search").value.trim().toLowerCase();
    const visible = state.knowledge.filter((item) =>
      !query || `${item.title} ${item.category} ${item.url} ${item.note}`.toLowerCase().includes(query));
    panel.querySelector("#knowledge-list").innerHTML = visible.length ? visible.map((item) => `
      <article class="knowledge-item">
        <div class="unit-head"><strong>${esc(item.title)}</strong>
          ${item.category ? `<span class="tag">${esc(item.category)}</span>` : ""}</div>
        ${item.url ? `<div class="links"><a href="${escAttr(item.url)}" target="_blank" rel="noopener">${esc(item.url)} ↗</a></div>` : ""}
        ${item.note ? `<p class="desc">${esc(item.note)}</p>` : ""}
        <div class="row"><button type="button" data-knowledge-del="${item.id}">删除</button></div>
      </article>`).join("")
      : `<p class="muted">${state.knowledge.length ? "没有匹配的材料。" : "知识库还是空的。学到的材料、链接、笔记位置都可以记在这里。"}</p>`;
    panel.querySelectorAll("[data-knowledge-del]").forEach((button) =>
      button.addEventListener("click", () => {
        state.knowledge = state.knowledge.filter((item) => item.id !== Number(button.dataset.knowledgeDel));
        save();
        render();
      }));
  };
  renderList();
  panel.querySelector("#knowledge-search").addEventListener("input", renderList);

  panel.querySelector("#form-knowledge").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.target);
    const id = Math.max(0, ...state.knowledge.map((item) => item.id || 0)) + 1;
    state.knowledge.push({
      id,
      title: text(form.get("title")).trim(),
      category: text(form.get("category")).trim(),
      url: safeUrl(form.get("url")),
      note: text(form.get("note")).trim()
    });
    save();
    render();
    setMessage("材料已加入知识库。");
  });
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function escAttr(value) {
  return esc(value);
}

function cssEscape(value) {
  if (window.CSS && typeof CSS.escape === "function") return CSS.escape(value);
  return String(value).replace(/["\\]/g, "\\$&");
}

function fmt(value) {
  return Math.round(number(value) * 10) / 10;
}

function render() {
  renderHeader();
  renderProgress();
  renderUnits();
  renderMemory();
  renderAcceptance();
  renderKnowledge();
}

function activateTab(name) {
  const valid = ["units", "memory", "acceptance", "knowledge"];
  const selected = valid.includes(name) ? name : "units";
  document.querySelectorAll(".tabs [data-tab]").forEach((button) => {
    const active = button.dataset.tab === selected;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  for (const tab of valid) {
    document.getElementById(`tab-${tab}`).hidden = tab !== selected;
  }
}

function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function importPayload(parsed, sourceLabel) {
  if (!isObject(parsed)) throw new Error("JSON 根节点必须是对象");

  if (parsed.format === PRIVATE_BUNDLE_FORMAT) {
    if (!isObject(parsed.state)) throw new Error("私有学习包缺少 state");
    if (!confirm("导入私有学习包将覆盖当前浏览器里的数据，继续？它包含个人进度，请勿公开分享。")) return false;
    state = normalizeState(Object.assign({}, parsed.state, {
      bundleMeta: {
        learner: text(parsed.learner),
        sourceRepo: text(parsed.sourceRepo),
        sources: Array.isArray(parsed.sources) ? parsed.sources : [],
        wikiIndex: Array.isArray(parsed.wikiIndex) ? parsed.wikiIndex : [],
        importedAt: new Date().toISOString()
      }
    }));
    reviewQueue = null;
    save();
    render();
    setMessage(`私有学习包已导入（${sourceLabel}）。`);
    return true;
  }

  const isCourse = parsed.format === COURSE_FORMAT ||
    (Array.isArray(parsed.units) && !("memoryCards" in parsed) && !("tasks" in parsed));
  if (isCourse) {
    const course = normalizeCourse(parsed);
    if (!course.units.length && !course.seedCards.length) {
      throw new Error("课程包至少需要一个学习单元或一张种子卡");
    }
    if (!confirm(`导入课程包「${course.title}」将重置当前单元进度和记忆卡，继续？建议先导出学习备份。`)) return false;
    state = stateFromCourse(course);
    reviewQueue = null;
    save();
    render();
    setMessage(`已导入课程包：${course.title}（${sourceLabel}）。`);
    return true;
  }

  if (!("memoryCards" in parsed || "tasks" in parsed || parsed.format === STATE_FORMAT)) {
    throw new Error("不是 Muse LearnLoop 课程包、私有学习包或学习备份格式");
  }
  if (!confirm("导入学习备份将覆盖当前浏览器里的数据，继续？")) return false;
  state = normalizeState(parsed);
  reviewQueue = null;
  save();
  render();
  setMessage(`学习备份已导入（${sourceLabel}）。`);
  return true;
}

async function loadExample(path) {
  try {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    importPayload(await response.json(), path);
  } catch (error) {
    setMessage(`示例加载失败：${error.message}。如果直接打开本地文件，请改用“导入课程包 / 备份”选择 examples 中的 JSON。`);
  }
}

function updateNetworkStatus() {
  const el = document.getElementById("network-status");
  const online = navigator.onLine;
  el.textContent = online ? "在线" : "离线可用";
  el.classList.toggle("offline", !online);
}

function wireEvents() {
  document.querySelectorAll(".tabs [data-tab]").forEach((button) =>
    button.addEventListener("click", () => activateTab(button.dataset.tab)));

  document.querySelectorAll("[data-example]").forEach((button) =>
    button.addEventListener("click", () => loadExample(button.dataset.example)));

  document.getElementById("btn-export-state").addEventListener("click", () => {
    downloadJson(`learnloop-state-${state.course.id}-${todayISO()}.json`, Object.assign({
      exportedAt: new Date().toISOString(),
      source: "Muse LearnLoop PWA"
    }, clone(state)));
    setMessage("学习备份已导出。它包含个人进度，请放入私有仓库或妥善保管。");
  });

  document.getElementById("btn-export-bundle").addEventListener("click", () => {
    const meta = isObject(state.bundleMeta) ? state.bundleMeta : {};
    downloadJson(`learnloop-private-bundle-${state.course.id}-${todayISO()}.json`, {
      format: PRIVATE_BUNDLE_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      learner: text(meta.learner),
      sourceRepo: text(meta.sourceRepo),
      sources: Array.isArray(meta.sources) ? meta.sources : [],
      wikiIndex: Array.isArray(meta.wikiIndex) ? meta.wikiIndex : [],
      state: clone(state)
    });
    setMessage("私有学习包已导出。它包含个人进度，只能放回私有仓库。");
  });

  document.getElementById("btn-export-course").addEventListener("click", () => {
    downloadJson(`learnloop-course-${state.course.id}.json`, clone(state.course));
    setMessage("课程包已导出。课程包不含个人进度，可以公开分享。");
  });

  document.getElementById("input-import").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      importPayload(JSON.parse(await file.text()), file.name);
    } catch (error) {
      setMessage(`导入失败：${error.message}`);
    } finally {
      event.target.value = "";
    }
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    if (!confirm("清空当前记录并恢复入门演示？此操作不可撤销，建议先导出学习备份。")) return;
    state = stateFromCourse(DEFAULT_COURSE);
    reviewQueue = null;
    save();
    render();
    setMessage("已恢复入门演示。");
  });

  window.addEventListener("online", updateNetworkStatus);
  window.addEventListener("offline", updateNetworkStatus);

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    document.getElementById("btn-install").hidden = false;
  });
  document.getElementById("btn-install").addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    document.getElementById("btn-install").hidden = true;
  });
  window.addEventListener("appinstalled", () => {
    document.getElementById("btn-install").hidden = true;
    setMessage("Muse LearnLoop 已安装到设备。");
  });
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("./sw.js", { scope: "./" });
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) {
            setMessage("新版本已下载，刷新页面即可使用。");
          }
        });
      });
    } catch {
      // The workbench remains usable online if service-worker registration fails.
    }
  });
}

wireEvents();
render();
activateTab(new URLSearchParams(window.location.search).get("tab"));
updateNetworkStatus();
registerServiceWorker();
