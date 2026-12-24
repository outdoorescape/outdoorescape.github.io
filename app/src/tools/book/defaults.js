// Sample texts and messages for the book cipher. Every word of each sample
// message appears in its text, so the default works in "whole words" mode.

export const SAMPLES = {
  he: {
    message: "מפתח מתחת לעץ השיטה",
    text: `השיירה הגיעה לבאר הישנה רגע לפני השקיעה. איש לא שאב ממנה מים כבר שנים, והחבל נעלם מזמן. מירה כרעה ליד שפת האבן והביטה אל החושך.

סבא שלה סיפר לה על המקום הזה. הוא אמר שהמדבר שומר את הסודות שלו היטב, אבל אף פעם לא משקר. מי שיודע לקרוא את החול, את הכוכבים ואת הרוח, תמיד ימצא את הדרך הביתה.

הם הקימו מחנה מתחת לעץ השיטה. הגמלים נחו, האש פצפצה, והכוכבים יצאו אחד אחד. מאוחר יותר באותו לילה מצאה מירה קופסה קטנה קבורה למחצה בחול. בתוכה היה מפתח, עטוף בפיסת בד ישנה, ופתק ובו מילה אחת בלבד.

בבוקר הרוח השתנתה. העקבות נעלמו, הדיונות זזו, ורק הבאר עמדה במקום שבו עמדה תמיד.`,
  },
  en: {
    message: "the well keeps the key",
    text: `The caravan reached the old well just before sunset. Nobody had drawn water from it for years, and the rope was long gone. Mira knelt by the stone rim and looked down into the dark.

Her grandfather had told her about this place. He said the desert keeps its secrets well, but it never lies. If you know how to read the sand, the stars and the wind, you will always find your way home.

They made camp under the acacia tree. The camels rested, the fire crackled, and the stars came out one by one. Later that night Mira found a small box half buried in the sand. Inside was a key, wrapped in a piece of old cloth, and a note with a single word.

In the morning the wind had changed. The tracks were gone, the dunes had moved, and only the well stood where it had always been.`,
  },
};

// What a new book cipher starts with. The editor and the phone game both
// start from here.
export const bookDefaults = (lang) => ({
  ...(SAMPLES[lang] || SAMPLES.he),
  source: "print",
  bookEntries: [{ number: "", text: "" }],
  unit: "words",
  refBy: "line",
  lineNumbers: "five",
  bookTitle: "",
  fontPt: "",
  writeLines: true,
  paper: "A5",
  answerKey: true,
  phone: false,
  seed: 1,
});
