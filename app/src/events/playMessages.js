import { addMessages } from "../i18n.js";

addMessages({
  he: {
    "play.heading": "משחק בטלפונים",
    "play.lead":
      "השחקנים משחקים בטלפון: כל תחנה נפתחת רק בתשובה או בקוד של התחנה שלפניה, והטלפון בודק את התשובות בעצמו. אין שרת, אין הרשמה, והתשובות לא מופיעות בקישור.",
    "play.intro": "פתיחה (מה רואים בהתחלה)",
    "play.introPh": "סיפור קצר שמכניס לעניין",
    "play.stationText": "מה כתוב בטלפון בתחנה",
    "play.stationTextPh": "למשל: פתחו את הפאוץ' ופתרו את התפזורת שבתוכו",
    "play.finale": "סיום (אחרי התחנה האחרונה)",
    "play.finalePh": "המטמון מחכה לכם…",
    "play.startCode": "קוד התחלה",
    "play.startCodeHint": "אם יש, המשחק נפתח רק כשהמנחה אומר אותו. ריק = נפתח מיד.",
    "play.oneLink": "קישור אחד",
    "play.oneLinkHint": ({ kb }) => `כל המשחק בקישור אחד (${kb} אלף תווים), לשלוח בוואטסאפ. התמונות לא נכנסות.`,
    "play.copyLink": "העתקת הקישור",
    "play.copied": "✓ הועתק",
    "play.tryIt": "לנסות",
    "play.qr": "קודים לסריקה בתחנות",
    "play.qrHint": "כל תחנה בקוד משלה, שמדביקים במקום שלה. צריך להגיע לתחנה כדי לסרוק אותה, והקישור להתחלה קצר.",
    "play.printQr": "הדפסת הקודים",
    "play.copyStart": "העתקת קישור ההתחלה",
    "play.safety": "הטלפון בודק את התשובות בלי לחשוף אותן, וזה מספיק כדי שלא יציצו. מי שמתעקש לפרוץ קוד יוכל, אז לא שמים כאן סודות אמיתיים.",
    "play.qrPageHint": ({ n }) => `כרטיס A6 לכל קוד (4 בדף A4). הקוד הגדול ביותר ${n}×${n} משבצות: כדאי לבדוק סריקה אחת בטלפון לפני שמדביקים.`,
    "play.cardStart": "התחלה",
  },
  en: {
    "play.heading": "A game on the phones",
    "play.lead":
      "The players play on a phone: each station opens only with the answer or code of the one before, and the phone checks the answers itself. No server, no sign-up, and the answers aren't in the link.",
    "play.intro": "Opening (what they see first)",
    "play.introPh": "A short story to get them going",
    "play.stationText": "what the phone says at the station",
    "play.stationTextPh": "e.g. Open the pouch and solve the word search inside",
    "play.finale": "Finale (after the last station)",
    "play.finalePh": "The treasure is waiting…",
    "play.startCode": "Start code",
    "play.startCodeHint": "If set, the game opens only when the game master says it. Empty = opens straight away.",
    "play.oneLink": "One link",
    "play.oneLinkHint": ({ kb }) => `The whole game in one link (${kb} thousand characters), to send on WhatsApp. Pictures aren't included.`,
    "play.copyLink": "Copy the link",
    "play.copied": "✓ Copied",
    "play.tryIt": "Try it",
    "play.qr": "QR codes at the stations",
    "play.qrHint": "Each station in its own code, stuck where the station is. They must get there to scan it, and the start link is short.",
    "play.printQr": "Print the codes",
    "play.copyStart": "Copy the start link",
    "play.safety": "The phone checks answers without revealing them, which is enough to stop peeking. A determined code-breaker could get in, so keep real secrets out.",
    "play.qrPageHint": ({ n }) => `An A6 card per code (4 to an A4 page). The largest code is ${n}×${n} squares: test one scan on a phone before sticking them up.`,
    "play.cardStart": "Start",
  },
});

// Printed on the cards, in the game's language.
addMessages({
  he: {
    "play.sheet.start": "מתחילים כאן",
    "play.sheet.scanStart": "סרקו במצלמה של הטלפון כדי להתחיל את המשחק",
    "play.sheet.scanStation": "סרקו במצלמה של הטלפון כדי לפתוח את התחנה",
  },
  en: {
    "play.sheet.start": "Start here",
    "play.sheet.scanStart": "Scan with your phone's camera to start the game",
    "play.sheet.scanStation": "Scan with your phone's camera to open this station",
  },
});
