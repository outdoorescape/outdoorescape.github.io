// What a new photo clue starts with, until the organisers change it.
// The editor and the phone game both start from here.

const DEFAULTS = {
  he: { question: "איפה זה?", caption: "מצאו את המקום שבתמונה. שם מחכה לכם הרמז הבא." },
  en: { question: "Where is this?", caption: "Find the place in the picture. Your next clue is waiting there." },
  es: { question: "¿Dónde está esto?", caption: "Encontrad el lugar de la foto. Allí os espera la siguiente pista." },
};

export const photoClueDefaults = (lang) => ({
  ...(DEFAULTS[lang] || DEFAULTS.he),
  location: "",
  hints: 2,
  shape: "rect",
  gray: false,
  paper: "A5",
  landscape: false,
  answerKey: true,
  phone: false,
  cropX: 0.4,
  cropY: 0.4,
  cropW: 0.15,
  cropH: 0.15,
});
