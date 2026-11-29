/* Free-time picker used by the student and tutor forms.
   Builds a day-by-slot grid of checkboxes inside any <fieldset data-availability>. */
const AVAILABILITY_DAYS = [
  ["Mon", "Monday"], ["Tue", "Tuesday"], ["Wed", "Wednesday"], ["Thu", "Thursday"],
  ["Fri", "Friday"], ["Sat", "Saturday"], ["Sun", "Sunday"],
];
const AVAILABILITY_SLOTS = [
  ["Morning", "8am to 12pm"],
  ["Afternoon", "12pm to 5pm"],
  ["Evening", "5pm to 8pm"],
  ["Night", "8pm to 11pm"],
];

function buildAvailability(fieldset) {
  const table = document.createElement("table");
  table.className = "slot-table";

  const head = table.createTHead().insertRow();
  const corner = document.createElement("th");
  corner.innerHTML = '<span class="sr-only">Day</span>';
  head.appendChild(corner);
  AVAILABILITY_SLOTS.forEach(([name, hours]) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.innerHTML = `${name}<small>${hours}</small>`;
    head.appendChild(th);
  });

  const body = table.createTBody();
  AVAILABILITY_DAYS.forEach(([short, long]) => {
    const row = body.insertRow();
    const th = document.createElement("th");
    th.scope = "row";
    th.innerHTML = `<abbr title="${long}">${short}</abbr>`;
    row.appendChild(th);
    AVAILABILITY_SLOTS.forEach(([name]) => {
      const cell = row.insertCell();
      const label = document.createElement("label");
      label.className = "slot";
      label.innerHTML =
        `<input type="checkbox" value="${long} ${name.toLowerCase()}">` +
        `<span class="sr-only">${long} ${name.toLowerCase()}</span>` +
        '<svg class="tick" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5 L8.5 15 L16 5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      cell.appendChild(label);
    });
  });

  const count = document.createElement("p");
  count.className = "availability-count";
  count.setAttribute("aria-live", "polite");

  const error = document.createElement("p");
  error.className = "field-error";
  error.hidden = true;

  fieldset.append(table, count, error);

  const boxes = () => Array.from(fieldset.querySelectorAll('input[type="checkbox"]'));
  const update = () => {
    const n = boxes().filter((b) => b.checked).length;
    count.textContent = n === 0 ? "No times picked yet." : `${n} time${n === 1 ? "" : "s"} picked.`;
    if (n > 0) error.hidden = true;
  };
  fieldset.addEventListener("change", update);
  update();

  return {
    values: () => boxes().filter((b) => b.checked).map((b) => b.value),
    showError: (text) => { error.textContent = text; error.hidden = false; },
    clearError: () => { error.hidden = true; },
    reset: () => { boxes().forEach((b) => { b.checked = false; }); update(); },
    focus: () => { const first = boxes()[0]; if (first) first.focus(); },
  };
}
