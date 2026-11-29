/* Review moderation page. The admin key is kept in memory only, never saved. */
const API = "/api/admin-reviews";
let adminKey = "";

const statusEl = document.getElementById("admin-status");
const setStatus = (text, state) => { statusEl.textContent = text; statusEl.dataset.state = state || ""; };

const ERRORS = {
  401: "That admin key is wrong.",
  429: "Too many wrong keys from this connection. Wait an hour and try again.",
  503: "Reviews aren't connected yet. Add the Upstash Redis database and the ADMIN_KEY variable in Vercel (see README).",
};

async function api(method, body) {
  const res = await fetch(API, {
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

async function refresh() {
  const data = await api("GET");
  render(data);
}

async function act(action, id, button) {
  if (action === "delete" && !button.dataset.confirm) {
    // Two-step delete: the first click asks, the second click deletes
    button.dataset.confirm = "1";
    button.textContent = "Click again to delete";
    return;
  }
  button.disabled = true;
  try {
    await api("POST", { action, id });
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
