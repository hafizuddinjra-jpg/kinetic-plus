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
let mode = new URLSearchParams(location.search).has("fkk") ? "fkk" : "std";

function applyMode(next) {
  mode = next;
  const fkk = mode === "fkk";
  document.documentElement.dataset.mode = mode;
  document.querySelectorAll("[data-show]").forEach((el) => { el.hidden = el.dataset.show !== mode; });
  document.querySelectorAll(".site-nav [data-fkk-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(fkk)));
  pricingField.value = fkk ? "FKK free trial" : "Standard";
  if (fkk && !statusSelect.value) statusSelect.value = "FKK student, UiTM";

  const url = new URL(location.href);
  if (fkk) url.searchParams.set("fkk", "1"); else url.searchParams.delete("fkk");
  history.replaceState(null, "", url);
}

document.querySelectorAll("[data-fkk-toggle]").forEach((btn) => {
  btn.addEventListener("click", () => {
    applyMode(mode === "fkk" ? "std" : "fkk");
    setMenu(false);
    if (mode === "fkk") window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
});
applyMode(mode);

/* ---------- Course search ---------- */
const searchInput = document.getElementById("course-search");
const courses = Array.from(document.querySelectorAll("#course-list li"));
const courseGroups = Array.from(document.querySelectorAll("#course-list .course-group"));
const emptyState = document.getElementById("course-empty");
const emptyTerm = document.getElementById("course-empty-term");

searchInput.addEventListener("input", () => {
  const term = searchInput.value.trim().toLowerCase();
  let shown = 0;
  courses.forEach((li) => {
    const haystack = `${li.textContent} ${li.dataset.keywords || ""}`.toLowerCase();
    const match = term === "" || haystack.includes(term);
    li.hidden = !match;
    if (match) shown += 1;
  });
  courseGroups.forEach((group) => { group.hidden = !group.querySelector("li:not([hidden])"); });
  emptyTerm.textContent = searchInput.value.trim();
  emptyState.hidden = shown > 0;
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

/* ---------- Progress chart (inline SVG, no library) ---------- */
(function drawChart() {
  const weeks = [1, 2, 3, 4, 5, 6, 7, 8];
  const student = [42, 48, 55, 58, 64, 69, 73, 78];
  const average = [50, 52, 55, 57, 60, 62, 64, 66];

  const svg = document.getElementById("progress-chart");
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

  const path = (vals) => vals.map((v, i) => `${i ? "L" : "M"}${x(weeks[i]).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  el("path", { d: path(average), class: "series series-b" });
  el("path", { d: path(student), class: "series series-a" });

  const crosshair = el("line", { x1: 0, x2: 0, y1: m.top, y2: m.top + ph, class: "crosshair", visibility: "hidden" });

  average.forEach((v, i) => el("circle", { cx: x(weeks[i]), cy: y(v), r: 4, class: "dot dot-b" }));
  student.forEach((v, i) => el("circle", { cx: x(weeks[i]), cy: y(v), r: 4.5, class: "dot dot-a" }));

  // Direct labels at the line ends
  const last = weeks.length - 1;
  el("text", { x: x(weeks[last]) + 10, y: y(student[last]) + 4, class: "end-label" }, `Student ${student[last]}%`);
  el("text", { x: x(weeks[last]) + 10, y: y(average[last]) + 4, class: "end-label" }, `Average ${average[last]}%`);

  // Hover and keyboard targets, one column per week, wider than the marks
  const colW = pw / (weeks.length - 1);
  weeks.forEach((w, i) => {
    const hit = el("rect", {
      x: Math.max(m.left - colW / 2, x(w) - colW / 2), y: m.top, width: colW, height: ph,
      class: "hit", tabindex: "0", role: "img",
      "aria-label": `Week ${w}: example student ${student[i]}%, class average ${average[i]}%`,
    });
    const show = () => {
      crosshair.setAttribute("x1", x(w));
      crosshair.setAttribute("x2", x(w));
      crosshair.setAttribute("visibility", "visible");
      tip.innerHTML =
        `<strong>Week ${w}</strong>` +
        `<span class="row"><span class="key" style="border-color:var(--series-a)"></span>Student ${student[i]}%</span>` +
        `<span class="row"><span class="key" style="border-top-style:dashed;border-color:var(--series-b)"></span>Average ${average[i]}%</span>`;
      tip.hidden = false;
      const box = svg.getBoundingClientRect();
      const scale = box.width / W;
      let left = x(w) * scale + 12;
      if (left + tip.offsetWidth > box.width) left = x(w) * scale - tip.offsetWidth - 12;
      tip.style.left = `${Math.max(0, left)}px`;
      tip.style.top = `${Math.max(0, y(student[i]) * scale - tip.offsetHeight - 8)}px`;
    };
    const hide = () => { tip.hidden = true; crosshair.setAttribute("visibility", "hidden"); };
    hit.addEventListener("mouseenter", show);
    hit.addEventListener("focus", show);
    hit.addEventListener("mouseleave", hide);
    hit.addEventListener("blur", hide);
  });

  const tbody = document.getElementById("chart-table-body");
  weeks.forEach((w, i) => {
    const tr = tbody.insertRow();
    tr.innerHTML = `<td>Week ${w}</td><td>${student[i]}%</td><td>${average[i]}%</td>`;
  });
})();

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

  if (!CONFIG.FORM_ENDPOINT) {
    setStatus("Registration complete (demo). Nothing was sent, because this form isn't connected to an inbox yet.", "ok");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Sending...";
  setStatus("", "");
  try {
    const res = await fetch(CONFIG.FORM_ENDPOINT, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`Form service returned ${res.status}`);
    form.reset();
    availability.reset();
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
document.getElementById("year").textContent = new Date().getFullYear();
