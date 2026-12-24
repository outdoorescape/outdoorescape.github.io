// What a new set of riddle cards starts with, until the organisers change it.
// The editor and the phone game both start from here.

const DEFAULTS = {
  he: [
    { text: "איפה שפעם זרמו מים, פנו אל השמש העולה.", answer: "ערוץ הנחל היבש, ומשם מזרחה", icon: "e" },
    { text: "ספרו עשרים צעדים עד העץ היחיד שנותן צל.", answer: "עץ השיטה", icon: "🌳" },
    { text: "חפשו את הסלע שנראה כמו גמל יושב, והציצו מתחת לדבשת.", answer: "סלע הגמל", icon: "🐪" },
    { text: "בצהריים לכו לאן שהצל שלכם מצביע.", answer: "צפונה (בצהריים הצל מצביע צפונה)", icon: "n" },
    { text: "איפה שהאבנים נערמות לגל, הסתובבו כך שהרוח תנשוב בגב.", answer: "גל האבנים (רוג'ום)", icon: "🪨" },
    { text: "בסוף השביל, איפה שהאדמה נסדקת, מחכה התיבה.", answer: "התיבה, בבקעה הסדוקה", icon: "🏺" },
  ],
  en: [
    { text: "Where water once ran, turn to the rising sun.", answer: "The dry stream bed, then east", icon: "e" },
    { text: "Count twenty steps to the only tree that gives shade.", answer: "The acacia tree", icon: "🌳" },
    { text: "Find the rock that looks like a sitting camel, and look under its hump.", answer: "Camel Rock", icon: "🐪" },
    { text: "At noon, walk where your shadow points.", answer: "North (at noon shadows point north)", icon: "n" },
    { text: "Where the stones are piled high, turn so the wind is at your back.", answer: "The stone cairn", icon: "🪨" },
    { text: "At the trail's end, where the earth is cracked, the box is waiting.", answer: "The box, in the cracked mudflat", icon: "🏺" },
  ],
};

export const riddleCardsDefaults = (lang) => ({
  cards: (DEFAULTS[lang] || DEFAULTS.he).map((c) => ({ ...c })),
  title: "",
  border: "double",
  numbers: true,
  icons: true,
  landscape: true,
  answerKey: true,
  phone: false,
});
