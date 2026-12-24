// What a new acrostic letter starts with, until the organisers change it.
// The editor and the phone game both start from here, so a station nobody
// has opened yet is the same on paper and on the phone.

const SAMPLES = {
  he: {
    message: "מעיין",
    heading: "מכתב מהשומר",
    text: "מי שמגיע עד לכאן כבר עבר דרך ארוכה.\nעוד מעט תגלו למה כדאי היה.\nיש כאן סוד ששמור כבר שנים,\nילדים ומבוגרים חיפשו אותו.\nנסו לקרוא שוב, הפעם מההתחלה.",
  },
  en: {
    message: "SPRING",
    heading: "A letter from the ranger",
    text: "Someone who reached this far has walked a long way.\nPlease rest a moment in the shade.\nRemember what you saw on the trail,\nIt may matter more than you think.\nNot every secret hides in the sand;\nGo back to the start and read again.",
  },
};

export const acrosticDefaults = (lang) => ({
  ...(SAMPLES[lang] || SAMPLES.he),
  mode: "lines",
  n: 3,
  hint: "gentle",
  paper: "A5",
  answerKey: true,
  phone: false,
});
