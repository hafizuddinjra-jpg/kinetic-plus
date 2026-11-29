/* Tutor application form (tutor.html). Settings live in config.js. */
const tutorForm = document.getElementById("tutor-form");
const tutorStatus = document.getElementById("tutor-status");
const tutorSubmit = tutorForm.querySelector('button[type="submit"]');
const fileInput = document.getElementById("qualification-file");
const fileInfo = document.getElementById("file-info");
const tutorFreeTimes = document.getElementById("t-free-times");
const tutorAvailability = buildAvailability(tutorForm.querySelector("[data-availability]"));

const MAX_BYTES = CONFIG.MAX_UPLOAD_MB * 1024 * 1024;
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const ALLOWED_EXT = /\.(pdf|jpe?g|png)$/i;

document.querySelectorAll("[data-max-mb]").forEach((el) => { el.textContent = CONFIG.MAX_UPLOAD_MB; });

const formatSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const setTutorStatus = (text, state) => {
  tutorStatus.textContent = text;
  tutorStatus.dataset.state = state;
};

// Check the file as soon as it's chosen, so a wrong file is caught before sending.
fileInput.addEventListener("change", () => {
  const file = fileInput.files[0];
  fileInput.setCustomValidity("");
  fileInfo.dataset.state = "";
  if (!file) { fileInfo.textContent = ""; return; }

  const typeOk = ALLOWED_TYPES.includes(file.type) || ALLOWED_EXT.test(file.name);
  const isImage = /^image\/(jpeg|png)$/.test(file.type) || /\.(jpe?g|png)$/i.test(file.name);
  if (!typeOk) {
    fileInput.setCustomValidity("Choose a PDF, JPG or PNG file.");
  } else if (file.size > MAX_BYTES && !isImage) {
    fileInput.setCustomValidity(`This PDF is ${formatSize(file.size)}. Choose a file up to ${CONFIG.MAX_UPLOAD_MB} MB, or send a photo of the certificate instead.`);
  }
  if (fileInput.validationMessage) {
    fileInfo.textContent = fileInput.validationMessage;
    fileInfo.dataset.state = "error";
  } else {
    const note = file.size > MAX_BYTES ? ". Large photo: we'll shrink it before sending." : "";
    fileInfo.textContent = `Selected: ${file.name} (${formatSize(file.size)})${note}`;
    fileInfo.dataset.state = "ok";
  }
});

/* Photos bigger than the limit are shrunk in the browser (canvas, JPEG) before upload */
async function shrinkImage(file, maxBytes) {
  const bitmap = await createImageBitmap(file);
  let scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  let quality = 0.86;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff"; // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= maxBytes) return blob;
    scale *= 0.8;
    quality = Math.max(0.6, quality - 0.06);
  }
  throw new Error("Image is still too large after shrinking");
}

const toBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(",")[1]);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

async function prepareFile(file) {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isPdf && (file.size > MAX_BYTES || !/^image\/(jpeg|png)$/.test(file.type))) {
    const jpeg = await shrinkImage(file, MAX_BYTES);
    return { name: file.name.replace(/\.[^.]+$/, "") + ".jpg", type: "image/jpeg", data: await toBase64(jpeg) };
  }
  return { name: file.name, type: isPdf ? "application/pdf" : file.type, data: await toBase64(file) };
}

tutorForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (tutorAvailability.values().length === 0) {
    tutorAvailability.showError("Tick at least one time you're free to teach.");
    tutorAvailability.focus();
    return;
  }
  tutorFreeTimes.value = tutorAvailability.values().join(", ");

  tutorSubmit.disabled = true;
  tutorSubmit.textContent = "Sending...";
  setTutorStatus("Uploading your application. Keep this page open.", "");
  try {
    let res;
    if (CONFIG.TUTOR_FORM_ENDPOINT) {
      // External form service: send FormData as-is (the browser adds the multipart boundary)
      res = await fetch(CONFIG.TUTOR_FORM_ENDPOINT, { method: "POST", body: new FormData(tutorForm), headers: { Accept: "application/json" } });
    } else {
      // Our own API: details to the database, the file to private storage
      const fd = new FormData(tutorForm);
      const payload = {
        name: fd.get("name"), email: fd.get("email"), phone: fd.get("phone"),
        position: fd.get("position"), qualification: fd.get("qualification"), courses: fd.get("courses"),
        teaching_style: fd.get("teaching_style"), free_times: fd.get("free_times"),
        consent: fd.get("consent") === "yes", _gotcha: fd.get("_gotcha"),
        file: await prepareFile(fileInput.files[0]),
      };
      res = await fetch("/api/tutor-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
    }
    if (res.status === 413) { setTutorStatus(`That file is too big. Choose one up to ${CONFIG.MAX_UPLOAD_MB} MB.`, "error"); return; }
    if (res.status === 429) { setTutorStatus("You've sent several applications in the last hour. Try again later.", "error"); return; }
    if (res.status === 400) { setTutorStatus("Check your details and that the file is a real PDF, JPG or PNG, then try again.", "error"); return; }
    if (!res.ok) throw new Error(`Application service returned ${res.status}`);
    tutorForm.reset();
    tutorAvailability.reset();
    fileInfo.textContent = "";
    fileInfo.dataset.state = "";
    setTutorStatus("Application sent. We'll reply by email within 3 working days.", "ok");
  } catch (err) {
    console.error(err);
    setTutorStatus("Your application didn't send. Check your connection and file size, then try again.", "error");
  } finally {
    tutorSubmit.disabled = false;
    tutorSubmit.textContent = "Send application";
  }
});

document.getElementById("footer-year").textContent = new Date().getFullYear();
