/* Kinetic Plus site settings, shared by every page. Edit these before you go live. */
const CONFIG = {
  // WhatsApp number in international format, digits only, for example "60123456789".
  WHATSAPP_NUMBER: "0000000000",
  WHATSAPP_MESSAGE: "Hi Kinetic Plus, I'd like to ask about tutoring.",

  // Student registration form. Leave empty to save registrations in the site's own database
  // (/api/register, read them at /admin). Or paste a Formspree endpoint to send them there instead.
  FORM_ENDPOINT: "",

  // Tutor application form. Leave empty to save applications in the site's own database and
  // the qualification file in private Vercel Blob storage (read them at /admin).
  TUTOR_FORM_ENDPOINT: "",

  // Largest qualification file, in MB. Kept at 3 so uploads fit Vercel's 4.5 MB request limit.
  // Bigger photos are shrunk automatically before sending; PDFs must already be under this size.
  MAX_UPLOAD_MB: 3,

  // In FKK free trial mode, registration emails must end with this domain.
  FKK_EMAIL_DOMAIN: "student.uitm.edu.my",
};
