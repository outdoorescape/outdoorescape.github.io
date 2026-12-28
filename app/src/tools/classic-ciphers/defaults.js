// What a new classic cipher sheet starts with, until the organisers change it.
// The editor and the phone game both start from here.

const SAMPLES = {
  he: { message: "המפתח מתחת לאבן הגדולה" },
  en: { message: "The key is under the big stone" },
  es: { message: "La llave está bajo la piedra grande" },
};

export const classicCiphersDefaults = (lang) => ({
  ...(SAMPLES[lang] || SAMPLES.he),
  method: "atbash",
  shift: 3,
  help: "table",
  sums: false,
  title: "",
  paper: "A4",
  landscape: false,
  answerKey: true,
  phone: false,
});
