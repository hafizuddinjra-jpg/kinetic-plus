/* Admin page: registrations and review moderation. The admin key is kept in memory only, never saved. */
const API = "/api/admin-reviews";
const REG_API = "/api/admin-registrations";
const TUTOR_API = "/api/admin-tutors";
let adminKey = "";

const statusEl = document.getElementById("admin-status");
const setStatus = (text, state) => { statusEl.textContent = text; statusEl.dataset.state = state || ""; };

const ERRORS = {
  401: "That admin key is wrong.",
  429: "Too many wrong keys from this connection. Wait an hour and try again.",
  503: "Reviews aren't connected yet. Add the Upstash Redis database and the ADMIN_KEY variable in Vercel (see README).",
};

async function api(method, body, url = API) {
  const res = await fetch(url, {
    method,
    headers: { "x-admin-key": adminKey, "Content-Type": "application/json", Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return res.json();
}

function stars(rating) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 20");
  svg.setAttribute("class", "admin-stars");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `${rating} out of 5 stars`);
  for (let i = 0; i < 5; i += 1) {
    const use = document.createElementNS(NS, "use");
    use.setAttribute("href", "#star");
    use.setAttribute("x", String(i * 20));
    use.setAttribute("class", i < rating ? "star-on" : "star-off");
    svg.appendChild(use);
  }
  return svg;
}

function card(review, isPending) {
  const article = document.createElement("article");
  article.className = "admin-card";

  const quote = document.createElement("blockquote");
  quote.textContent = review.text; // user input: textContent only

  const meta = document.createElement("p");
  meta.className = "admin-meta";
  const when = new Date(review.createdAt).toLocaleString("en-MY", { dateStyle: "medium", timeStyle: "short" });
  meta.textContent = `${[review.name, review.year, review.course].filter(Boolean).join(", ")}. Sent ${when}.`;

  const actions = document.createElement("div");
  actions.className = "admin-actions";
  if (isPending) {
    const approve = document.createElement("button");
    approve.className = "btn btn-small";
    approve.type = "button";
    approve.textContent = "Approve";
    approve.addEventListener("click", () => act("approve", review.id, approve));
    actions.appendChild(approve);
  }
  const remove = document.createElement("button");
  remove.className = "btn btn-ghost btn-small";
  remove.type = "button";
  remove.textContent = isPending ? "Delete" : "Remove from site";
  remove.addEventListener("click", () => act("delete", review.id, remove));
  actions.appendChild(remove);

  article.append(stars(review.rating), quote, meta, actions);
  return article;
}

function render(data) {
  const fill = (listId, countId, sectionId, items, isPending) => {
    const list = document.getElementById(listId);
    list.replaceChildren(...items.map((r) => card(r, isPending)));
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "admin-empty";
      empty.textContent = isPending ? "No reviews are waiting. New ones appear here." : "No reviews are on the site yet. Approve one above.";
      list.appendChild(empty);
    }
    document.getElementById(countId).textContent = items.length;
    document.getElementById(sectionId).hidden = false;
  };
  fill("pending-list", "pending-count", "pending-section", data.pending, true);
  fill("approved-list", "approved-count", "approved-section", data.approved, false);
}

/* Registrations: one card per student, newest first */
function row(label, value) {
  const p = document.createElement("p");
  p.className = "admin-row";
  const b = document.createElement("strong");
  b.textContent = `${label}: `;
  p.append(b, document.createTextNode(value || "–"));
  return p;
}

function registrationCard(r) {
  const article = document.createElement("article");
  article.className = "admin-card";
  const title = document.createElement("h3");
  title.className = "admin-reg-name";
  title.textContent = r.name; // user input: textContent only

  const when = new Date(r.createdAt).toLocaleString("en-MY", { dateStyle: "medium", timeStyle: "short" });
  const contact = document.createElement("p");
  contact.className = "admin-row";
  const wa = document.createElement("a");
  const digits = String(r.phone).replace(/\D/g, "").replace(/^0/, "60"); // local 01x number -> 601x
  wa.href = `https://wa.me/${digits}`;
  wa.target = "_blank";
  wa.rel = "noopener";
  wa.textContent = `WhatsApp ${r.phone}`;
  const mail = document.createElement("a");
  mail.href = `mailto:${r.email}`;
  mail.textContent = r.email;
  contact.append(wa, document.createTextNode("  ·  "), mail);

  const actions = document.createElement("div");
  actions.className = "admin-actions";
  const remove = document.createElement("button");
  remove.className = "btn btn-ghost btn-small";
  remove.type = "button";
  remove.textContent = "Delete";
  remove.addEventListener("click", () => act("delete", r.id, remove, REG_API));
  actions.appendChild(remove);

  article.append(
    title, contact,
    row("Who", [r.status, r.year].filter(Boolean).join(", ")),
    row("Wants", r.plan),
    row("Course", r.course),
    row("Free times", r.free_times),
    row("Pricing", r.pricing),
    row("Student number", r.student_number),
    row("Message", r.message),
    row("Sent", when),
    actions,
  );
  return article;
}

function renderRegistrations(items) {
  const list = document.getElementById("registrations-list");
  list.replaceChildren(...items.map(registrationCard));
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty";
    empty.textContent = "No registrations yet. They appear here as soon as a student sends the form.";
    list.appendChild(empty);
  }
  document.getElementById("registrations-count").textContent = items.length;
  document.getElementById("registrations-section").hidden = false;
}

/* Tutor applications, with a download button for the private qualification file */
async function downloadFile(app, button) {
  button.disabled = true;
  const label = button.textContent;
  button.textContent = "Downloading...";
  try {
    const res = await fetch(`${TUTOR_API}?file=${encodeURIComponent(app.id)}`, { headers: { "x-admin-key": adminKey } });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = app.file.name || "qualification";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) {
    setStatus(ERRORS[err.status] || "Couldn't download the file. Try again.", "error");
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
}

function tutorCard(t) {
  const article = document.createElement("article");
  article.className = "admin-card";
  const title = document.createElement("h3");
  title.className = "admin-reg-name";
  title.textContent = `${t.name} (${t.position})`;

  const contact = document.createElement("p");
  contact.className = "admin-row";
  const wa = document.createElement("a");
  wa.href = `https://wa.me/${String(t.phone).replace(/\D/g, "").replace(/^0/, "60")}`;
  wa.target = "_blank";
  wa.rel = "noopener";
  wa.textContent = `WhatsApp ${t.phone}`;
  const mail = document.createElement("a");
  mail.href = `mailto:${t.email}`;
  mail.textContent = t.email;
  contact.append(wa, document.createTextNode("  ·  "), mail);

  const actions = document.createElement("div");
  actions.className = "admin-actions";
  if (t.file && t.file.name) {
    const dl = document.createElement("button");
    dl.className = "btn btn-small";
    dl.type = "button";
    const kb = t.file.size ? ` (${Math.max(1, Math.round(t.file.size / 1024))} KB)` : "";
    dl.textContent = `Download ${t.file.type === "application/pdf" ? "PDF" : "image"}${kb}`;
    dl.addEventListener("click", () => downloadFile(t, dl));
    actions.appendChild(dl);
  }
  const remove = document.createElement("button");
  remove.className = "btn btn-ghost btn-small";
  remove.type = "button";
  remove.textContent = "Delete";
  remove.addEventListener("click", () => act("delete", t.id, remove, TUTOR_API));
  actions.appendChild(remove);

  const when = new Date(t.createdAt).toLocaleString("en-MY", { dateStyle: "medium", timeStyle: "short" });
  article.append(
    title, contact,
    row("Qualification", t.qualification),
    row("Can teach", t.courses),
    row("Teaching style", t.teaching_style),
    row("Free times", t.free_times),
    row("File", t.file && t.file.name),
    row("Sent", when),
    actions,
  );
  return article;
}

function renderTutors(items) {
  const list = document.getElementById("tutors-list");
  list.replaceChildren(...items.map(tutorCard));
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "admin-empty";
    empty.textContent = "No tutor applications yet. They appear here when someone applies on the Become a tutor page.";
    list.appendChild(empty);
  }
  document.getElementById("tutors-count").textContent = items.length;
  document.getElementById("tutors-section").hidden = false;
}

async function refresh() {
  const [reviews, regs, tutors] = await Promise.all([api("GET"), api("GET", null, REG_API), api("GET", null, TUTOR_API)]);
  render(reviews);
  renderRegistrations(regs.registrations);
  renderTutors(tutors.applications);
}

async function act(action, id, button, url = API) {
  if (action === "delete" && !button.dataset.confirm) {
    // Two-step delete: the first click asks, the second click deletes
    button.dataset.confirm = "1";
    button.textContent = "Click again to delete";
    return;
  }
  button.disabled = true;
  try {
    await api("POST", { action, id }, url);
    setStatus(action === "approve" ? "Approved. It's on the home page now." : "Deleted.", "ok");
    await refresh();
  } catch (err) {
    setStatus(ERRORS[err.status] || "That didn't work. Check your connection and try again.", "error");
    button.disabled = false;
  }
}

document.getElementById("admin-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  adminKey = document.getElementById("admin-key").value;
  setStatus("Loading...");
  try {
    await refresh();
    setStatus("Signed in.", "ok");
  } catch (err) {
    setStatus(ERRORS[err.status] || "Couldn't load reviews. Check your connection and try again.", "error");
  }
});
