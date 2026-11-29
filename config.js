/* Kinetic Plus site settings, shared by every page. Edit these before you go live. */
const CONFIG = {
  // WhatsApp number in international format, digits only, for example "60123456789".
  WHATSAPP_NUMBER: "0000000000",
  WHATSAPP_MESSAGE: "Hi Kinetic Plus, I'd like to ask about tutoring.",

  // Student registration form. Paste a Formspree endpoint, for example "https://formspree.io/f/abcdwxyz".
  // While empty, the form runs in demo mode: it checks the answers and shows a message, but sends nothing.
  FORM_ENDPOINT: "",

  // Tutor application form (uploads a file). Needs a form service that accepts files,
  // such as a paid Formspree plan. While empty, it runs in demo mode.
  TUTOR_FORM_ENDPOINT: "",

  // Largest qualification file a tutor can upload, in MB.
  MAX_UPLOAD_MB: 5,

  // In FKK free trial mode, registration emails must end with this domain.
  FKK_EMAIL_DOMAIN: "student.uitm.edu.my",
};
