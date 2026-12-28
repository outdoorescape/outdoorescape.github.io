// What a new symbol cipher starts with, until the organisers change it.
// The editor and the phone game both start from here.

const SAMPLES = {
  he: { message: "המפתח מתחת לסלע הפטרייה", title: "" },
  en: { message: "The key is under the mushroom rock", title: "" },
  es: { message: "La llave está bajo la roca de la seta", title: "" },
};

export const symbolsDefaults = (lang) => ({
  ...(SAMPLES[lang] || SAMPLES.he),
  set: "pigpen",
  shuffle: false,
  size: 12,
  paper: "A4",
  landscape: false,
  answerKey: true,
  phone: false,
  seed: 1,
});
