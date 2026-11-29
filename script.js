/* Kinetic Plus home page. Settings live in config.js; the free-time picker is in availability.js. */

/* ---------- WhatsApp links ---------- */
const waHref = `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(CONFIG.WHATSAPP_MESSAGE)}`;
document.querySelectorAll("[data-whatsapp]").forEach((link) => {
  link.href = waHref;
  link.target = "_blank";
  link.rel = "noopener";
});

/* ---------- Mobile menu ---------- */
const header = document.getElementById("site-header");
const navToggle = document.querySelector(".nav-toggle");
const setMenu = (open) => {
  header.dataset.open = String(open);
  navToggle.setAttribute("aria-expanded", String(open));
  navToggle.textContent = open ? "Close" : "Menu";
};
navToggle.addEventListener("click", () => setMenu(header.dataset.open !== "true"));
document.querySelectorAll(".site-nav a").forEach((link) => link.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && header.dataset.open === "true") {
    setMenu(false);
    navToggle.focus();
  }
});

/* ---------- FKK free trial mode ----------
   Standard mode shows prices for students outside FKK. FKK mode shows the same page
   with every price replaced by "Free". Share it with a link ending in ?fkk=1 */
const pricingField = document.getElementById("pricing-field");
const statusSelect = document.getElementById("status");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
let mode = "std";
const wantsFkk = new URLSearchParams(location.search).has("fkk");

/* Rolling price digits, adapted from 21st.dev "Pricing Toggle": each digit is a 0-9 column
   that slides to its value, so prices roll in when standard pricing is shown. */
const rolls = Array.from(document.querySelectorAll(".roll[data-value]"));
rolls.forEach((roll) => {
  const value = roll.dataset.value;
  roll.setAttribute("role", "img");
  roll.setAttribute("aria-label", `${roll.dataset.prefix || ""}${value}`);
  let html = `<span class="roll-prefix" aria-hidden="true">${roll.dataset.prefix || ""}</span>`;
  for (const ch of value) {
    html += '<span class="digit" aria-hidden="true"><span class="digit-col" data-digit="' + ch + '">' +
      Array.from({ length: 10 }, (_, d) => `<span>${d}</span>`).join("") + "</span></span>";
  }
  roll.innerHTML = html;
});

function rollPrices() {
  const cols = document.querySelectorAll(".digit-col");
  if (reduceMotion) {
    cols.forEach((c) => { c.style.transform = `translateY(${-c.dataset.digit * 10}%)`; });
    return;
  }
  cols.forEach((c) => { c.classList.add("no-anim"); c.style.transform = "translateY(0)"; });
  void document.body.offsetHeight; // commit the reset before rolling
  cols.forEach((c, i) => {
    c.classList.remove("no-anim");
    c.style.transitionDelay = `${(i % 2) * 60}ms`;
    c.style.transform = `translateY(${-c.dataset.digit * 10}%)`;
  });
}

function applyMode(next) {
  mode = next;
  const fkk = mode === "fkk";
  document.documentElement.dataset.mode = mode;
  document.querySelectorAll("[data-show]").forEach((el) => { el.hidden = el.dataset.show !== mode; });
  // Select options: also disable the other mode's choices (Safari ignores hidden options)
  document.querySelectorAll("option[data-show]").forEach((opt) => { opt.disabled = opt.hidden; });
  const planSel = document.getElementById("plan");
  if (planSel.selectedOptions[0] && planSel.selectedOptions[0].disabled) planSel.value = "";
  document.querySelectorAll(".site-nav [data-fkk-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(fkk)));
  document.querySelectorAll("[data-mode-option]").forEach((b) => {
    const on = b.dataset.modeOption === mode;
    b.setAttribute("aria-checked", String(on));
    b.tabIndex = on ? 0 : -1;
  });
  pricingField.value = fkk ? "FKK free trial" : "Standard";
  if (fkk && !statusSelect.value) statusSelect.value = "FKK student, UiTM";
  if (!fkk) rollPrices();

  const url = new URL(location.href);
  if (fkk) url.searchParams.set("fkk", "1"); else url.searchParams.delete("fkk");
  history.replaceState(null, "", url);
}

/* FKK free access check: a student number and a course code from the site's Year 1 to Year 4
   list unlock FKK mode for this browser session. This is a format check on a static site,
   not a lookup in UiTM's records. */
const FKK_KEY = "kineticplus-fkk";
const fkkDialog = document.getElementById("fkk-dialog");
const fkkForm = document.getElementById("fkk-form");
const fkkStudent = document.getElementById("fkk-student");
const fkkCourse = document.getElementById("fkk-course");
const studentNumberField = document.getElementById("student-number-field");
const courseCodes = new Set(Array.from(document.querySelectorAll("#course-list .code")).map((c) => c.textContent.trim().toUpperCase()));
const fkkCodeList = document.getElementById("fkk-course-codes");
Array.from(courseCodes).sort().forEach((code) => {
  const opt = document.createElement("option");
  opt.value = code;
  fkkCodeList.appendChild(opt);
});
let afterFkkUnlock = null;

function fkkVerified() {
  try { return JSON.parse(sessionStorage.getItem(FKK_KEY) || "null"); } catch (err) { return null; }
}
const savedFkk = fkkVerified();
if (savedFkk) studentNumberField.value = savedFkk.student;

function requestFkk(onDone) {
  if (fkkVerified() || studentNumberField.value) {
    applyMode("fkk");
    if (onDone) onDone();
    return;
  }
  afterFkkUnlock = onDone || null;
  ["fkk-student-error", "fkk-course-error"].forEach((id) => { document.getElementById(id).hidden = true; });
  [fkkStudent, fkkCourse].forEach((i) => i.removeAttribute("aria-invalid"));
  if (typeof fkkDialog.showModal === "function") fkkDialog.showModal(); else fkkDialog.setAttribute("open", "");
  fkkStudent.focus();
}

function fkkFieldError(input, errorId, text) {
  const err = document.getElementById(errorId);
  err.textContent = text;
  err.hidden = !text;
  if (text) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
  return !text;
}

fkkStudent.addEventListener("input", () => { fkkStudent.value = fkkStudent.value.replace(/\D/g, "").slice(0, 10); });
fkkCourse.addEventListener("input", () => { fkkCourse.value = fkkCourse.value.toUpperCase().replace(/\s/g, ""); });

fkkForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const student = fkkStudent.value.trim();
  const code = fkkCourse.value.trim().toUpperCase();
  const okStudent = fkkFieldError(fkkStudent, "fkk-student-error",
    /^20\d{8}$/.test(student) ? "" : "Enter your 10-digit student number. It starts with 20, for example 2024xxxxxx.");
  const okCourse = fkkFieldError(fkkCourse, "fkk-course-error",
    courseCodes.has(code) ? "" : "Enter a course code from our Year 1 to Year 4 list, for example CHE463.");
  if (!okStudent) { fkkStudent.focus(); return; }
  if (!okCourse) { fkkCourse.focus(); return; }

  try { sessionStorage.setItem(FKK_KEY, JSON.stringify({ student, code })); } catch (err) { /* blocked storage: still unlock for this page */ }
  studentNumberField.value = student;
  fkkDialog.close();
  applyMode("fkk");
  if (afterFkkUnlock) afterFkkUnlock();
  afterFkkUnlock = null;
});
document.getElementById("fkk-cancel").addEventListener("click", () => fkkDialog.close());
fkkDialog.addEventListener("click", (e) => { if (e.target === fkkDialog) fkkDialog.close(); }); // click on the backdrop

const scrollToTop = () => window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });

document.querySelectorAll("[data-fkk-toggle]").forEach((btn) => {
  btn.addEventListener("click", () => {
    setMenu(false);
    if (mode === "fkk") applyMode("std"); else requestFkk(scrollToTop);
  });
});

// Segmented switch in the Plans section: click, or use the arrow keys like a radio group
const modeOptions = Array.from(document.querySelectorAll("[data-mode-option]"));
const focusOption = (m) => modeOptions.find((b) => b.dataset.modeOption === m).focus();
modeOptions.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.modeOption === "fkk") requestFkk(); else applyMode("std");
  });
  btn.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    if (mode === "fkk") { applyMode("std"); focusOption("std"); }
    else requestFkk(() => focusOption("fkk"));
  });
});
applyMode(mode);
// A link ending in ?fkk=1 opens the check (or goes straight in if already checked this session)
if (wantsFkk) requestFkk();

/* ---------- Header shadow once the page scrolls ---------- */
const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* ---------- Staggered entrance for [data-reveal] grids (adapted from 21st.dev "Icon Feature Grid") ---------- */
if ("IntersectionObserver" in window && !reduceMotion) {
  document.documentElement.classList.add("reveal-ready");
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const grid = entry.target;
      grid.classList.add("is-revealed");
      revealObserver.unobserve(grid);
      // Drop the staggered timing once the entrance is over, so hover feels instant
      setTimeout(() => grid.classList.add("reveal-done"), 600 + grid.children.length * 80);
    });
  }, { rootMargin: "0px 0px -80px 0px" });
  document.querySelectorAll("[data-reveal]").forEach((grid) => {
    Array.from(grid.children).forEach((child, i) => child.style.setProperty("--i", i));
    revealObserver.observe(grid);
  });
}

/* ---------- Phone sticky call to action: hidden over the hero and the register form ---------- */
const mobileCta = document.getElementById("mobile-cta");
if ("IntersectionObserver" in window) {
  const seen = { top: true, register: false };
  const update = () => {
    const show = !seen.top && !seen.register;
    mobileCta.classList.toggle("is-visible", show);
    mobileCta.inert = !show;
  };
  const ctaObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => { seen[entry.target.id] = entry.isIntersecting; });
    update();
  });
  ctaObserver.observe(document.getElementById("top"));
  ctaObserver.observe(document.getElementById("register"));
}

/* ---------- Course search ---------- */
const searchInput = document.getElementById("course-search");
const courses = Array.from(document.querySelectorAll("#course-list li"));
const courseGroups = Array.from(document.querySelectorAll("#course-list .course-group"));
const emptyState = document.getElementById("course-empty");
const emptyTerm = document.getElementById("course-empty-term");

let yearFilter = "all";

function filterCourses() {
  const term = searchInput.value.trim().toLowerCase();
  let shown = 0;
  courseGroups.forEach((group) => {
    const inYear = yearFilter === "all" || group.getAttribute("aria-labelledby") === yearFilter;
    let groupShown = 0;
    group.querySelectorAll("li").forEach((li) => {
      const haystack = `${li.textContent} ${li.dataset.keywords || ""}`.toLowerCase();
      const match = inYear && (term === "" || haystack.includes(term));
      li.hidden = !match;
      if (match) groupShown += 1;
    });
    group.hidden = groupShown === 0;
    shown += groupShown;
  });
  emptyTerm.textContent = searchInput.value.trim() || "this filter";
  emptyState.hidden = shown > 0;
}
searchInput.addEventListener("input", filterCourses);

/* Year filter chips (after 21st.dev "Chip Filter"): a single-select radio group with counts */
const chips = Array.from(document.querySelectorAll(".chip-filter [data-year]"));
document.querySelectorAll("[data-count]").forEach((el) => {
  const key = el.dataset.count;
  el.textContent = key === "all"
    ? courses.length
    : document.querySelectorAll(`[aria-labelledby="${key}"] li`).length;
});
function selectChip(chip, focus) {
  yearFilter = chip.dataset.year;
  chips.forEach((c) => {
    const on = c === chip;
    c.setAttribute("aria-checked", String(on));
    c.tabIndex = on ? 0 : -1;
  });
  if (focus) chip.focus();
  filterCourses();
}
chips.forEach((chip, i) => {
  chip.addEventListener("click", () => selectChip(chip, false));
  chip.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    selectChip(chips[(i + step + chips.length) % chips.length], true);
  });
});

const courseOptions = document.getElementById("course-options");
courses.forEach((li) => {
  const option = document.createElement("option");
  option.value = li.querySelector("h4").textContent.replace(/\s+/g, " ").trim();
  courseOptions.appendChild(option);
});

/* ---------- Plan buttons pre-select the registration form ---------- */
const planSelect = document.getElementById("plan");
document.querySelectorAll("[data-plan]").forEach((btn) => {
  btn.addEventListener("click", () => {
    planSelect.value = btn.dataset.plan;
    document.querySelectorAll(".price-table tr.is-picked").forEach((tr) => tr.classList.remove("is-picked"));
    const row = btn.closest("tr");
    if (row) row.classList.add("is-picked");
  });
});

/* ---------- Progress chart (inline SVG, no library) + grade tracker ----------
   Example data shows until a student types their own scores. Their scores are kept
   only in this browser (localStorage) and are never sent to a server. */
const WEEKS = [1, 2, 3, 4, 5, 6, 7, 8];
const EXAMPLE_STUDENT = [42, 48, 55, 58, 64, 69, 73, 78];
const CLASS_AVERAGE = [50, 52, 55, 57, 60, 62, 64, 66];
const SCORE_KEY = "kineticplus-scores";

function drawChart(student, isExample) {
  const weeks = WEEKS;
  const average = CLASS_AVERAGE;
  const studentName = isExample ? "Example student" : "You";

  const svg = document.getElementById("progress-chart");
  // Clear the previous drawing but keep the <desc>
  Array.from(svg.children).forEach((n) => { if (n.tagName.toLowerCase() !== "desc") n.remove(); });
  const tip = document.getElementById("chart-tooltip");
  const NS = "http://www.w3.org/2000/svg";
  const W = 560, H = 320;
  const m = { top: 16, right: 92, bottom: 40, left: 44 };
  const pw = W - m.left - m.right;
  const ph = H - m.top - m.bottom;
  const x = (w) => m.left + ((w - 1) / (weeks.length - 1)) * pw;
  const y = (v) => m.top + ph - (v / 100) * ph;

  const el = (name, attrs, text) => {
    const node = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    if (text !== undefined) node.textContent = text;
    svg.appendChild(node);
    return node;
  };

  // Grid and y-axis labels, 0 to 100 in steps of 20
  for (let v = 0; v <= 100; v += 20) {
    el("line", { x1: m.left, x2: m.left + pw, y1: y(v), y2: y(v), class: v === 0 ? "base-line" : "grid-line" });
    el("text", { x: m.left - 8, y: y(v) + 4, "text-anchor": "end", class: "axis-label" }, v);
  }
  // X-axis labels
  weeks.forEach((w) => el("text", { x: x(w), y: H - m.bottom + 20, "text-anchor": "middle", class: "axis-label" }, `W${w}`));
  el("text", { x: m.left + pw / 2, y: H - 4, "text-anchor": "middle", class: "axis-label" }, "Week");

  // Lines skip weeks with no score, so a gap stays a gap
  const path = (vals) => {
    let d = "";
    let pen = false;
    vals.forEach((v, i) => {
      if (v === null) { pen = false; return; }
      d += `${pen ? "L" : "M"}${x(weeks[i]).toFixed(1)} ${y(v).toFixed(1)} `;
      pen = true;
    });
    return d.trim();
  };
  el("path", { d: path(average), class: "series series-b" });
  if (student.some((v) => v !== null)) el("path", { d: path(student), class: "series series-a" });

  const crosshair = el("line", { x1: 0, x2: 0, y1: m.top, y2: m.top + ph, class: "crosshair", visibility: "hidden" });

  average.forEach((v, i) => el("circle", { cx: x(weeks[i]), cy: y(v), r: 4, class: "dot dot-b" }));
  student.forEach((v, i) => { if (v !== null) el("circle", { cx: x(weeks[i]), cy: y(v), r: 4.5, class: "dot dot-a" }); });

  // Direct labels at the line ends, nudged apart if they would overlap
  const lastA = average.length - 1;
  const lastS = student.reduce((acc, v, i) => (v !== null ? i : acc), -1);
  let avgLabelY = y(average[lastA]) + 4;
  if (lastS >= 0) {
    const shortName = isExample ? "Student" : "You";
    const label = `${shortName} ${student[lastS]}%`;
    if (lastS === lastA) {
      // Ends at the last week: label to the right, nudged away from the average label
      let stuLabelY = y(student[lastS]) + 4;
      if (Math.abs(stuLabelY - avgLabelY) < 16) stuLabelY = stuLabelY <= avgLabelY ? avgLabelY - 16 : avgLabelY + 16;
      el("text", { x: x(weeks[lastS]) + 10, y: stuLabelY, class: "end-label" }, label);
    } else {
      // Ends mid-chart: label above the dot if it's above the average line, otherwise below
      const above = student[lastS] >= average[lastS];
      el("text", {
        x: x(weeks[lastS]), y: y(student[lastS]) + (above ? -12 : 22),
        "text-anchor": "middle", class: "end-label end-label-halo",
      }, label);
    }
  }
  el("text", { x: x(weeks[lastA]) + 10, y: avgLabelY, class: "end-label" }, `Average ${average[lastA]}%`);

  // Hover and keyboard targets, one column per week, wider than the marks
  const colW = pw / (weeks.length - 1);
  weeks.forEach((w, i) => {
    const hit = el("rect", {
      x: Math.max(m.left - colW / 2, x(w) - colW / 2), y: m.top, width: colW, height: ph,
      class: "hit", tabindex: "0", role: "img",
      "aria-label": `Week ${w}: ${studentName.toLowerCase()} ${student[i] === null ? "no score" : student[i] + "%"}, class average ${average[i]}%`,
    });
    const show = () => {
      crosshair.setAttribute("x1", x(w));
      crosshair.setAttribute("x2", x(w));
      crosshair.setAttribute("visibility", "visible");
      tip.innerHTML =
        `<strong>Week ${w}</strong>` +
        `<span class="row"><span class="key" style="border-color:var(--series-a)"></span>${studentName} ${student[i] === null ? "no score" : student[i] + "%"}</span>` +
        `<span class="row"><span class="key" style="border-top-style:dashed;border-color:var(--series-b)"></span>Average ${average[i]}%</span>`;
      tip.hidden = false;
      const box = svg.getBoundingClientRect();
      const scale = box.width / W;
      let left = x(w) * scale + 12;
      if (left + tip.offsetWidth > box.width) left = x(w) * scale - tip.offsetWidth - 12;
      tip.style.left = `${Math.max(0, left)}px`;
      tip.style.top = `${Math.max(0, y(student[i] ?? average[i]) * scale - tip.offsetHeight - 8)}px`;
    };
    const hide = () => { tip.hidden = true; crosshair.setAttribute("visibility", "hidden"); };
    hit.addEventListener("mouseenter", show);
    hit.addEventListener("focus", show);
    hit.addEventListener("mouseleave", hide);
    hit.addEventListener("blur", hide);
  });

  const tbody = document.getElementById("chart-table-body");
  tbody.innerHTML = "";
  weeks.forEach((w, i) => {
    const tr = tbody.insertRow();
    tr.innerHTML = `<td>Week ${w}</td><td>${student[i] === null ? "–" : student[i] + "%"}</td><td>${average[i]}%</td>`;
  });

  // Text that describes the chart for screen readers and the summary above it
  const fmt = (vals) => vals.map((v) => (v === null ? "no score" : `${v}`)).join(", ");
  document.getElementById("chart-desc").textContent =
    `Line chart of quiz scores from week 1 to week 8. ${studentName}: ${fmt(student)} percent. Class average: ${fmt(average)} percent.`;
  document.getElementById("legend-student").textContent = isExample ? "Example student" : "Your scores";
  document.getElementById("table-student-head").textContent = isExample ? "Example student" : "You";
  document.getElementById("chart-sample-note").hidden = !isExample;

  const entered = student.map((v, i) => ({ v, w: weeks[i] })).filter((p) => p.v !== null);
  const summary = document.getElementById("trend-summary");
  if (isExample) {
    summary.textContent = "In this example, the student's quiz score rises from 42% in week 1 to 78% in week 8, while the class average rises from 50% to 66%.";
  } else if (entered.length === 1) {
    summary.textContent = `Your week ${entered[0].w} score is ${entered[0].v}%. Add more weeks to see your trend.`;
  } else {
    const first = entered[0];
    const last = entered[entered.length - 1];
    const diff = last.v - first.v;
    const change = diff > 0 ? `up ${diff} points` : diff < 0 ? `down ${-diff} points` : "no change";
    summary.textContent = `Your score went from ${first.v}% in week ${first.w} to ${last.v}% in week ${last.w}, ${change}.`;
  }
}

// Score inputs, one per week
const scoreGrid = document.getElementById("score-grid");
const scoreError = document.getElementById("score-error");
WEEKS.forEach((w) => {
  const field = document.createElement("div");
  field.className = "score-field";
  field.innerHTML =
    `<label for="score-w${w}">Week ${w}</label>` +
    `<input id="score-w${w}" type="number" inputmode="numeric" min="0" max="100" step="1" placeholder="–">`;
  scoreGrid.appendChild(field);
});
const scoreInputs = WEEKS.map((w) => document.getElementById(`score-w${w}`));

function readScores() {
  let bad = null;
  const values = scoreInputs.map((input, i) => {
    const raw = input.value.trim();
    if (raw === "") { input.removeAttribute("aria-invalid"); return null; }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n > 100) {
      input.setAttribute("aria-invalid", "true");
      if (!bad) bad = `Week ${WEEKS[i]}: enter a score from 0 to 100.`;
      return null;
    }
    input.removeAttribute("aria-invalid");
    return Math.round(n);
  });
  scoreError.textContent = bad || "";
  scoreError.hidden = !bad;
  return values;
}

function saveScores(values) {
  try {
    if (values.every((v) => v === null)) localStorage.removeItem(SCORE_KEY);
    else localStorage.setItem(SCORE_KEY, JSON.stringify(values));
  } catch (err) { /* storage can be blocked, e.g. in private windows; the chart still works */ }
}

function loadScores() {
  try {
    const saved = JSON.parse(localStorage.getItem(SCORE_KEY) || "null");
    if (Array.isArray(saved) && saved.length === WEEKS.length) return saved.map((v) => (typeof v === "number" ? v : null));
  } catch (err) { /* ignore unreadable storage */ }
  return null;
}

function renderScores() {
  const values = readScores();
  const hasAny = values.some((v) => v !== null);
  drawChart(hasAny ? values : EXAMPLE_STUDENT, !hasAny);
  saveScores(values);
}

const savedScores = loadScores();
if (savedScores) savedScores.forEach((v, i) => { scoreInputs[i].value = v === null ? "" : v; });
renderScores();
scoreGrid.addEventListener("input", renderScores);
document.getElementById("score-form").addEventListener("submit", (e) => e.preventDefault());
document.getElementById("score-clear").addEventListener("click", () => {
  scoreInputs.forEach((input) => { input.value = ""; });
  renderScores();
  scoreInputs[0].focus();
});

/* ---------- Reviews: approved reviews from /api/reviews, plus the review form ---------- */
const REVIEWS_API = "/api/reviews";
const reviewsGrid = document.getElementById("reviews-grid");
const ratingSummary = document.getElementById("rating-summary");
const reviewSampleNote = document.getElementById("review-sample-note");

function starRow(rating) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 20");
  svg.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 5; i += 1) {
    const use = document.createElementNS(NS, "use");
    use.setAttribute("href", "#star");
    use.setAttribute("x", String(i * 20));
    use.setAttribute("class", i < rating ? "star-on" : "star-off");
    svg.appendChild(use);
  }
  const wrap = document.createElement("div");
  wrap.className = "stars";
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", `${rating} out of 5 stars`);
  wrap.appendChild(svg);
  return wrap;
}

function reviewCard(r) {
  const fig = document.createElement("figure");
  fig.className = "review-card";
  const quote = document.createElement("blockquote");
  quote.textContent = r.text; // textContent, never innerHTML: reviews are user input
  const cap = document.createElement("figcaption");
  cap.textContent = [r.name || "FKK student", r.year, r.course].filter(Boolean).join(", ");
  fig.append(starRow(r.rating), quote, cap);
  return fig;
}

async function loadReviews() {
  try {
    const res = await fetch(REVIEWS_API, { headers: { Accept: "application/json" } });
    if (!res.ok) return; // not connected yet: keep the sample reviews
    const data = await res.json();
    if (!Array.isArray(data.reviews) || data.reviews.length === 0) return;
    reviewsGrid.replaceChildren(...data.reviews.slice(0, 9).map(reviewCard));
    reviewSampleNote.hidden = true;
    ratingSummary.replaceChildren(starRow(Math.round(data.average)));
    const text = document.createElement("span");
    text.textContent = `${data.average.toFixed(1)} out of 5 from ${data.count} review${data.count === 1 ? "" : "s"}`;
    ratingSummary.appendChild(text);
    ratingSummary.hidden = false;
  } catch (err) {
    // Opened from a file or offline: keep the sample reviews
  }
}
loadReviews();

// Star rating input: radio buttons styled as stars, with hover preview
const starInput = document.getElementById("star-input");
const starText = document.getElementById("star-text");
const starWords = ["Pick 1 to 5 stars", "1 star: poor", "2 stars: fair", "3 stars: good", "4 stars: very good", "5 stars: excellent"];
starInput.querySelectorAll("label").forEach((label) => {
  label.innerHTML += '<svg viewBox="0 0 20 20" aria-hidden="true"><use href="#star"/></svg>';
});
const checkedRating = () => Number((starInput.querySelector("input:checked") || {}).value || 0);
const paintStars = (n) => {
  starInput.dataset.value = String(n);
  starText.textContent = starWords[n];
};
starInput.addEventListener("change", () => {
  paintStars(checkedRating());
  document.getElementById("rating-error").hidden = true;
});
starInput.querySelectorAll("label").forEach((label, i) => {
  label.addEventListener("mouseenter", () => paintStars(i + 1));
});
starInput.addEventListener("mouseleave", () => paintStars(checkedRating()));

const reviewForm = document.getElementById("review-form");
const reviewText = document.getElementById("rv-text");
const reviewCount = document.getElementById("rv-count");
const reviewStatus = document.getElementById("review-status");
const reviewSubmit = reviewForm.querySelector('button[type="submit"]');

reviewText.addEventListener("input", () => {
  reviewCount.textContent = `${reviewText.value.length} of 600 characters`;
  if (reviewText.value.trim().length >= 10) document.getElementById("rv-text-error").hidden = true;
});

function showReviewError(id, text) {
  const el = document.getElementById(id);
  el.textContent = text;
  el.hidden = !text;
}

reviewForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const rating = checkedRating();
  const text = reviewText.value.trim();
  const consent = document.getElementById("rv-consent").checked;

  showReviewError("rating-error", rating ? "" : "Pick a rating from 1 to 5 stars.");
  showReviewError("rv-text-error", text.length >= 10 ? "" : "Write at least 10 characters about your class.");
  showReviewError("rv-consent-error", consent ? "" : "Tick the box so we can show your review.");
  if (text.length < 10) reviewText.setAttribute("aria-invalid", "true"); else reviewText.removeAttribute("aria-invalid");
  if (!rating) { starInput.querySelector("input").focus(); return; }
  if (text.length < 10) { reviewText.focus(); return; }
  if (!consent) { document.getElementById("rv-consent").focus(); return; }

  const payload = {
    rating,
    text,
    name: document.getElementById("rv-name").value.trim(),
    year: document.getElementById("rv-year").value,
    course: document.getElementById("rv-course").value.trim(),
    consent: true,
    website: reviewForm.querySelector('[name="website"]').value,
  };

  reviewSubmit.disabled = true;
  reviewSubmit.textContent = "Sending...";
  reviewStatus.dataset.state = "";
  reviewStatus.textContent = "";
  try {
    const res = await fetch(REVIEWS_API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.status === 201 || res.status === 200) {
      reviewForm.reset();
      paintStars(0);
      reviewCount.textContent = "0 of 600 characters";
      reviewStatus.dataset.state = "ok";
      reviewStatus.textContent = "Thanks! Your review was sent. We'll check it before it appears on the site.";
    } else if (res.status === 429) {
      reviewStatus.dataset.state = "error";
      reviewStatus.textContent = "You've sent several reviews in the last hour. Try again later.";
    } else if (res.status === 400) {
      reviewStatus.dataset.state = "error";
      reviewStatus.textContent = "Check your rating and review, then try again.";
    } else {
      throw new Error(`Review service returned ${res.status}`);
    }
  } catch (err) {
    console.error(err);
    reviewStatus.dataset.state = "error";
    reviewStatus.textContent = "Reviews aren't connected to the database yet, so this review wasn't saved.";
  } finally {
    reviewSubmit.disabled = false;
    reviewSubmit.textContent = "Send review";
  }
});

/* ---------- Registration form ---------- */
const form = document.getElementById("register-form");
const statusEl = document.getElementById("form-status");
const submitBtn = form.querySelector('button[type="submit"]');
const freeTimesField = document.getElementById("free-times-field");
const availability = buildAvailability(form.querySelector("[data-availability]"));

const setStatus = (text, state) => {
  statusEl.textContent = text;
  statusEl.dataset.state = state;
};

const fieldMessages = {
  name: () => "Enter your full name.",
  phone: () => "Enter your WhatsApp number.",
  status: () => "Choose who you are.",
  year: () => "Choose your year of study.",
  plan: () => "Choose what you want.",
  course: () => "Enter your course, for example CHE463 Heat transfer.",
};

function setFieldError(input, text) {
  const err = document.getElementById(`${input.id}-error`);
  if (text) {
    input.setAttribute("aria-invalid", "true");
    if (err) { err.textContent = text; err.hidden = false; }
  } else {
    input.removeAttribute("aria-invalid");
    if (err) err.hidden = true;
  }
}

function validateEmail(input) {
  const value = input.value.trim();
  if (!value) return "Enter your email.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Enter an email like name@example.com.";
  if (mode === "fkk" && !value.toLowerCase().endsWith(`@${CONFIG.FKK_EMAIL_DOMAIN}`)) {
    return `The FKK free trial needs your UiTM student email, ending in @${CONFIG.FKK_EMAIL_DOMAIN}.`;
  }
  return "";
}

function validateForm() {
  let firstBad = null;
  Object.keys(fieldMessages).forEach((id) => {
    const input = document.getElementById(id);
    const bad = !input.value.trim();
    setFieldError(input, bad ? fieldMessages[id]() : "");
    if (bad && !firstBad) firstBad = input;
  });
  const email = document.getElementById("email");
  const emailMsg = validateEmail(email);
  setFieldError(email, emailMsg);
  if (emailMsg && !firstBad) firstBad = email;

  if (availability.values().length === 0) {
    availability.showError("Tick at least one time you're free.");
    if (!firstBad) firstBad = { focus: availability.focus };
  } else {
    availability.clearError();
  }
  return firstBad;
}

// Clear a field's error as soon as it is fixed
form.addEventListener("input", (e) => {
  const t = e.target;
  if (t.getAttribute("aria-invalid") === "true") {
    const msg = t.id === "email" ? validateEmail(t) : (t.value.trim() ? "" : fieldMessages[t.id]?.());
    setFieldError(t, msg);
  }
});
form.addEventListener("change", (e) => {
  const t = e.target;
  if (t.tagName === "SELECT" && t.getAttribute("aria-invalid") === "true" && t.value) setFieldError(t, "");
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const firstBad = validateForm();
  if (firstBad) {
    setStatus("Check the highlighted fields.", "error");
    firstBad.focus();
    return;
  }
  freeTimesField.value = availability.values().join(", ");

  // Our own API (/api/register, saved for the team at /admin) unless a Formspree endpoint is set
  const ownApi = !CONFIG.FORM_ENDPOINT;
  const endpoint = CONFIG.FORM_ENDPOINT || "/api/register";
  const formData = new FormData(form);

  submitBtn.disabled = true;
  submitBtn.textContent = "Sending...";
  setStatus("", "");
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      body: ownApi ? JSON.stringify(Object.fromEntries(formData)) : formData,
      headers: ownApi ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },
    });
    if (res.status === 429) {
      setStatus("You've sent several registrations in the last hour. Message us on WhatsApp instead.", "error");
      return;
    }
    if (!res.ok) throw new Error(`Registration service returned ${res.status}`);
    const keepStudent = studentNumberField.value;
    form.reset();
    availability.reset();
    studentNumberField.value = keepStudent;
    applyMode(mode);
    setStatus("Registration sent. We'll message you on WhatsApp within one day.", "ok");
  } catch (err) {
    console.error(err);
    setStatus("Your registration didn't send. Check your connection and try again, or message us on WhatsApp.", "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Send registration";
  }
});

/* ---------- Footer year ---------- */
document.getElementById("footer-year").textContent = new Date().getFullYear();
