// Minimal interface translations. t("key", params) returns the string for the
// current language; entries can be functions of params.
import { computed, ref, watchEffect } from "vue";

const STORAGE_KEY = "outdoorescape.lang";

export const LANGS = { he: { name: "עברית", dir: "rtl" }, en: { name: "English", dir: "ltr" } };

// Outside a browser (tests, building a game's texts) there is nothing to
// remember the language in, and no page to set it on.
const inBrowser = typeof window !== "undefined" && typeof localStorage !== "undefined";

function initialLang() {
  const saved = inBrowser ? localStorage.getItem(STORAGE_KEY) : null;
  if (saved && LANGS[saved]) return saved;
  return (globalThis.navigator?.language || "").startsWith("he") ? "he" : "en";
}

export const lang = ref(initialLang());
export const dir = computed(() => LANGS[lang.value].dir);

const messages = {
  he: {
    "app.title": "סטודיו לחדרי בריחה",
    "tool.grille": "צופן סורג",
    "common.print": "הדפסה",
    "common.reshuffle": "סידור אחר",
    "common.reset": "ברירת מחדל",
    "common.undo": "ביטול",
    "common.redo": "חזרה",
    "common.undoHint": "ביטול השינוי האחרון (Ctrl+Z)",
    "common.redoHint": "החזרת מה שבוטל (Ctrl+Shift+Z)",
    "common.resetHint": "חזרה להגדרות ההתחלתיות. אפשר לבטל.",
    "common.resetDone": "חזרנו להגדרות ההתחלתיות. „ביטול” מחזיר את מה שהיה.",
    "common.close": "סגירה",
    "common.cropKeys": "מסגרת הפרט: החיצים מזיזים אותה, Shift עם החיצים משנה את גודלה",
    "common.group.content": "תוכן",
    "common.group.page": "דף והדפסה",
    "pages.bar": "תצוגת הדפים",
    "pages.what": "כך זה יודפס",
    "pages.smaller": "להקטין",
    "pages.larger": "להגדיל",
    "pages.fit": "לרוחב",
    "pages.fitHint": "שהדף הרחב ביותר ייכנס לרוחב החלון",
    "common.landscape": "כרטיס לרוחב",
    "problem.no-message": "צריך מסר.",
    "hub.start.heading": "בונים משחק בריחה",
    "hub.start.lead": "אתגרים מודפסים, מנעולים ומשחק בטלפון, לבית ולשטח. שלוש דרכים להתחיל:",
    "hub.start.quick": "משחק מהיר",
    "hub.start.quick.text": "בוחרים גיל, מקום ומספר תחנות, והסטודיו בונה משחק שלם שמוכן להדפסה, תוך שתי דקות.",
    "hub.start.quick.go": "לבנות משחק מהיר",
    "hub.start.example": "להתחיל מדוגמה",
    "hub.start.example.text": "משחק מוכן, למשל יום הולדת בבית או מסלול בפארק, שאפשר לשנות בו כל דבר.",
    "hub.start.example.go": "לבחור דוגמה",
    "hub.start.own": "משחק משלכם",
    "hub.start.own.text": "אירוע ריק: מוסיפים תחנות, בוחרים לכל אחת אתגר מהרשימה למטה, ומדפיסים הכול יחד.",
    "hub.start.own.go": "לאירוע חדש",
    "hub.f.remove": ({ name }) => `להסיר את הסינון ${name}`,
    "hub.heading": "כל האתגרים",
    "hub.lead": "כלים ליצירת אתגרים מודפסים לחדרי בריחה, בבית ובשטח. בוחרים אתגר, ממלאים את התוכן ומדפיסים.",
    "hub.planned": "בקרוב",
    "hub.soon": "עוד לא זמין",
    "hub.f.kind": "סוג",
    "hub.f.kind.cipher": "צפנים וקודים",
    "hub.f.kind.words": "משחקי מילים",
    "hub.f.kind.logic": "היגיון ומספרים",
    "hub.f.kind.hands": "גוזרים, מקפלים, מסתכלים דרך",
    "hub.f.kind.way": "מוצאים את הדרך",
    "hub.f.search": "חיפוש: מפה, מורס, מספריים…",
    "hub.f.sort": "סדר",
    "hub.f.sort.studio": "כמו בסטודיו",
    "hub.f.sort.easy": "מהקל לקשה",
    "hub.f.sort.name": "לפי השם",
    "hub.f.several": "אפשר לבחור כמה בכל שורה",
    "hub.f.level": "קושי",
    "hub.f.gives": "מה התשובה",
    "hub.f.prep": "מה צריך",
    "hub.f.any": "הכול",
    "hub.f.level.1": "קל",
    "hub.f.level.2": "בינוני",
    "hub.f.level.3": "קשה",
    "hub.f.gives.number": "מספר",
    "hub.f.gives.word": "מילה",
    "hub.f.gives.sentence": "משפט",
    "hub.f.gives.place": "מקום או כיוון",
    "hub.f.prep.print": "רק הדפסה",
    "hub.f.prep.cut": "גם מספריים",
    "hub.f.prep.extra": "חומרים נוספים",
    "hub.f.count": ({ n, of }) => `${n} מתוך ${of} אתגרים`,
    "hub.f.clear": "לנקות סינון",
    "hub.f.none": "אין אתגרים שמתאימים לכל הבחירות.",
    "nav.all": "כל האתגרים",
    "nav.menu": "תפריט",
    "nav.home": "לדף הבית של האתר",
    "nav.gallery": "גלריית המשחקים",
    "nav.theme": "ערכת צבעים",
    "nav.print": "הדפסה",
    "nav.impose": "A5/A6 על דף A4",
    "nav.brand": "לוגו בתחתית הדף",
    "nav.cards": "כרטיסים צבעוניים",
    "nav.bw": "תצוגה בשחור־לבן",
    "nav.bwHint": "מציג את הדפים באפור, כמו שמדפסת שחור־לבן תדפיס אותם. רק על המסך: ההדפסה לא משתנה.",
    "nav.bwOk": "בצבעים של ערכת הנושא הזאת הכרטיסים נקראים טוב גם במדפסת שחור־לבן.",
    "nav.bwBad": "במדפסת שחור־לבן:",
    "nav.bwFaint.accent": "הכותרות והקווים ייצאו בהירים מדי",
    "nav.bwFaint.muted": "הטקסט האפור הקטן ייצא חיוור",
    "nav.bwFaint.pill": "המילים הלבנות על תגית המקום כמעט ייעלמו",
    "nav.bwFaint.board": "משבצות לוח השחמט ייראו כמעט באותו צבע",
    "nav.bwTip": "אפשר לבחור ערכת צבעים אחרת, או לכבות את הכרטיסים הצבעוניים.",
    "nav.cardsHint": "דפים בסגנון משחק תמנע, בצבעים של ערכת הצבעים שבחרתם: קו גזירה מקווקו ומעוגל, כותרות צבעוניות, מסגרות ותגית של המקום. בלי הסימון: שחור על לבן, חוסך דיו.",
    "nav.brandHint": "הלוגו של Outdoor Escape והכתובת outdoorescape.github.io בשוליים התחתונים של כל דף מודפס (ובקובץ PDF הם קישור).",
    "impose.title": "✂ כך זה יודפס על A4",
    "impose.summary": ({ sheets, pages }) => `${sheets} דפים ← ${pages === 1 ? "דף A4 אחד" : `${pages} דפי A4`}`,
    "impose.saved": ({ n }) => (n === 1 ? "חוסך דף" : `חוסך ${n} דפים`),
    "impose.view": "תצוגת דפים",
    "impose.fold": "מזעור",
    "impose.pill": ({ pages }) => (pages === 1 ? "דף A4 אחד" : `${pages} דפי A4`),
    "impose.viewTitle": ({ pages }) => `${pages === 1 ? "דף A4 אחד" : `${pages} דפי A4`}, לפי סדר ההדפסה`,
    "impose.viewHint": "גוזרים לאורך הקווים המקווקווים (✂).",
    "impose.close": "סגירה",
    "impose.capImposed": ({ n }) => `${n} דפים קטנים, לגזור`,
    "impose.capSingle": "דף רגיל",
    "nav.imposeHint": "בהדפסה, דפים בגודל A5 או A6 מסודרים יחד על דפי A4 (2 או 4 בדף) עם קווי גזירה, כדי לחסוך בנייר.",

    "grille.intro":
      "כותבים טקסט כיסוי ומסר סודי, ומקבלים דף טקסט ודף סורג לגזירה. מניחים את הסורג על הטקסט, והחלונות חושפים את המסר לפי סדר הקריאה.",
    "grille.title": "כותרת הדף",
    "grille.optional": "(לא חובה)",
    "grille.cover": "טקסט כיסוי",
    "grille.coverHint": "(שורה ריקה = פסקה חדשה)",
    "grille.secret": "המסר הסודי",
    "grille.secretHint": "(רווחים לא נספרים)",
    "grille.mode": "פריסת הטקסט",
    "grille.modeFlow": "טקסט רגיל (נראה כמו מאמר)",
    "grille.modeGrid": "משבצות (כמו מכונת כתיבה, חלונות אחידים)",
    "grille.paper": "גודל נייר",
    "grille.font": "גופן (pt)",
    "grille.fontHint": "ריק = אוטומטי",
    "grille.auto": "אוטו",
    "grille.windows": "חלונות בסורג",
    "grille.windowsDashed": "מסגרת מקווקוות",
    "grille.windowsSolid": "מילוי אפור",
    "grille.seed": "סידור #",
    "grille.finals": "אותיות סופיות שוות לרגילות (ם=מ, ן=נ ...)",
    "grille.caseFold": "בלי הבדל בין אותיות גדולות לקטנות (לועזית)",
    "grille.bold": "טקסט מודגש",
    "grille.spread": "לפזר את החלונות על פני כל הטקסט",
    "grille.answerKey": "להוסיף דף פתרון למנחה",
    "grille.highlight": "לסמן את האותיות הנבחרות על המסך",
    "grille.print": "הדפסה",
    "grille.reshuffle": "סידור אחר",
    "grille.wiki": "טקסט מוויקיפדיה",
    "grille.wikiHint": "נושא, והכלי ימצא קטע שמתאים למסר. רק הנושא נשלח לוויקיפדיה, המסר נשאר כאן.",
    "grille.wikiPlaceholder": "למשל: מכתש רמון",
    "grille.wikiFind": "למצוא טקסט",
    "grille.wikiSearching": ({ done, total }) => (total ? `בודקים ערכים (${done} מתוך ${total})…` : "מחפשים בוויקיפדיה…"),
    "grille.wikiNone": ({ n }) =>
      n ? `לא נמצא קטע מתאים ב-${n} הערכים שנבדקו. אפשר לנסות נושא אחר, או מסר קצר יותר.` : "לא נמצאו ערכים בנושא הזה. אפשר לנסות מילה אחרת.",
    "grille.wikiFailed": "לא הצלחנו להגיע לוויקיפדיה. צריך חיבור לאינטרנט.",
    "grille.wikiUse": "להשתמש בטקסט",
    "grille.wikiOption": ({ title, letters }) => `${title}: ${letters} אותיות`,
    "grille.wikiReplace": "הטקסט הנוכחי יוחלף. להמשיך?",
    "grille.credit": ({ title }) => `הטקסט מתוך ויקיפדיה, הערך "${title}"`,
    "grille.creditPrint": "להדפיס את המקור מתחת לטקסט",
    "grille.sourceRemove": "להסיר את המקור",
    "grille.reset": "ברירת מחדל",
    "grille.computing": "מחשב…",
    "grille.printTip":
      'בהדפסה: לבחור את אותו גודל נייר, קנה מידה 100% ("גודל בפועל"), ולבטל כותרות עליונות ותחתונות. את הסורג אפשר להדפיס על שקף או על נייר עבה ולגזור את החלונות בסכין יפנית. מיישרים את סימני ה-+ בפינות של שני הדפים.',
    "grille.colChar": "תו",
    "grille.colNeed": "צריך",
    "grille.colHave": "יש בטקסט",
    "grille.page1": ({ paper }) => `דף 1: טקסט (${paper})`,
    "grille.page2": "דף 2: סורג לגזירה",
    "grille.page3": "דף 3: פתרון למנחה",
    "grille.summary": ({ windows, rows, fontPt, cols, lines }) =>
      `${windows} חלונות על פני ${rows} שורות. גופן ${fontPt}pt, ${cols ? `${cols} תווים בשורה, ` : ""}${lines} שורות.`,

    "problem.no-cover": "צריך טקסט כיסוי.",
    "problem.no-secret": "צריך מסר סודי.",
    "problem.too-long": ({ fixedPt, paper, minPt }) =>
      fixedPt
        ? `הטקסט לא נכנס בדף ${paper} בגופן ${fixedPt}pt. אפשר להקטין את הגופן, לבחור דף גדול יותר או לקצר את הטקסט.`
        : `הטקסט ארוך מדי ל-${paper} גם בגופן ${minPt}pt. צריך לקצר אותו או לבחור דף גדול יותר.`,
    "problem.missing-chars": "הטקסט לא מתאים למסר: חסרות בו אותיות.",
    "problem.wrong-order": ({ char, at }) =>
      `הטקסט לא מתאים למסר: כל האותיות קיימות, אבל לא בסדר הנכון. התו "${char}" (מספר ${at + 1} במסר) לא מופיע מוקדם מספיק בטקסט. צריך טקסט ארוך יותר או מסר קצר יותר.`,
    "problem.no-arrangement": "לא נמצא סידור חלונות. אפשר לנסות סידור אחר, טקסט ארוך יותר או מסר קצר יותר.",
    "problem.diagonal-touch": ({ count, need, have }) =>
      `${count} חלונות נוגעים זה בזה באלכסון, כי לא היה מקום לרווח מלא (הם מסומנים באדום בעמוד 1). ` +
      (have < need
        ? `כדי שיהיה, כדאי טקסט של בערך ${need} אותיות (עכשיו ${have}).`
        : "הטקסט ארוך מספיק, אבל במקומות מסוימים אותיות המסר מופיעות רק צמודות. אפשר לנסות סידור אחר, או לנסח מחדש את המקום שבו החלונות נוגעים."),
    "problem.adjacent": ({ count, need, have }) =>
      `${count} חלונות צמודים זה לזה (הם מסומנים באדום בעמוד 1). ` +
      (have < need
        ? `כדי להרחיק אותם צריך טקסט של בערך ${need} אותיות (עכשיו ${have}), או מסר קצר יותר.`
        : "הטקסט ארוך מספיק, אבל במקומות מסוימים אותיות המסר מופיעות רק צמודות. אפשר לנסות סידור אחר, או לנסח מחדש את המקום שבו החלונות צמודים."),
    "problem.cover-has-secret":
      "המסר מופיע בטקסט כמו שהוא, אז אפשר לקרוא אותו גם בלי הסורג, והאותיות שלו צמודות בדיוק בסדר שהחלונות צריכים. במקום להעתיק את המסר, כדאי להוסיף טקסט אחר.",
    "problem.dense": ({ ratio }) =>
      `הטקסט קצר יחסית למסר (בערך ${ratio.toFixed(1)} אותיות לכל חלון), אז יהיה קל לנחש את המסר גם בלי הסורג. כדאי טקסט ארוך יותר.`,
    "problem.small-windows": ({ windowMm }) =>
      `החלונות צרים (${windowMm.toFixed(1)} מ"מ), ויהיה קשה לגזור אותם. כדאי דף גדול יותר או טקסט קצר יותר.`,
  },

  en: {
    "app.title": "Escape Room Studio",
    "tool.grille": "Grille cipher",
    "common.print": "Print",
    "common.reshuffle": "Another arrangement",
    "common.reset": "Defaults",
    "common.undo": "Undo",
    "common.redo": "Redo",
    "common.undoHint": "Take back the last change (Ctrl+Z)",
    "common.redoHint": "Bring back what was undone (Ctrl+Shift+Z)",
    "common.resetHint": "Back to the starting settings. You can undo it.",
    "common.resetDone": "Back to the starting settings. Undo brings yours back.",
    "common.close": "Close",
    "common.cropKeys": "The detail's frame: arrow keys move it, Shift with the arrows resizes it",
    "common.group.content": "Content",
    "common.group.page": "Page and printing",
    "pages.bar": "Page preview",
    "pages.what": "This is what prints",
    "pages.smaller": "Smaller",
    "pages.larger": "Larger",
    "pages.fit": "Fit",
    "pages.fitHint": "Fit the widest page to the window",
    "common.landscape": "Landscape card",
    "problem.no-message": "Enter a message.",
    "hub.start.heading": "Make an escape game",
    "hub.start.lead": "Printed challenges, locks and a phone game, for home and outdoors. Three ways to start:",
    "hub.start.quick": "Quick game",
    "hub.start.quick.text": "Choose the age, the place and how many stations, and the studio builds a whole game ready to print, in two minutes.",
    "hub.start.quick.go": "Build a quick game",
    "hub.start.example": "Start from an example",
    "hub.start.example.text": "A ready game, such as a birthday at home or a park trail, that you can change in every way.",
    "hub.start.example.go": "Pick an example",
    "hub.start.own": "Your own game",
    "hub.start.own.text": "An empty event: add stations, give each a challenge from the list below, and print it all together.",
    "hub.start.own.go": "New event",
    "hub.f.remove": ({ name }) => `Remove the filter ${name}`,
    "hub.heading": "All challenges",
    "hub.lead": "Tools for making printed escape-room challenges, indoors and out. Pick a challenge, fill in your content and print.",
    "hub.planned": "Coming soon",
    "hub.soon": "Not available yet",
    "hub.f.kind": "Kind",
    "hub.f.kind.cipher": "Codes and ciphers",
    "hub.f.kind.words": "Word games",
    "hub.f.kind.logic": "Logic and numbers",
    "hub.f.kind.hands": "Cut, fold, see through",
    "hub.f.kind.way": "Finding the way",
    "hub.f.search": "Search: map, Morse, scissors…",
    "hub.f.sort": "Order",
    "hub.f.sort.studio": "Studio order",
    "hub.f.sort.easy": "Easiest first",
    "hub.f.sort.name": "By name",
    "hub.f.several": "you can pick several in each row",
    "hub.f.level": "Difficulty",
    "hub.f.gives": "The answer",
    "hub.f.prep": "What it needs",
    "hub.f.any": "Any",
    "hub.f.level.1": "Easy",
    "hub.f.level.2": "Medium",
    "hub.f.level.3": "Hard",
    "hub.f.gives.number": "Number",
    "hub.f.gives.word": "Word",
    "hub.f.gives.sentence": "Sentence",
    "hub.f.gives.place": "Place or direction",
    "hub.f.prep.print": "Printing only",
    "hub.f.prep.cut": "Scissors too",
    "hub.f.prep.extra": "Extra materials",
    "hub.f.count": ({ n, of }) => `${n} of ${of} challenges`,
    "hub.f.clear": "Clear filters",
    "hub.f.none": "No challenge matches all of these.",
    "nav.all": "All challenges",
    "nav.menu": "Menu",
    "nav.home": "To the site's home page",
    "nav.gallery": "The games gallery",
    "nav.theme": "Colour theme",
    "nav.print": "Printing",
    "nav.impose": "A5/A6 on A4",
    "nav.brand": "Logo on pages",
    "nav.cards": "Coloured cards",
    "nav.bw": "Black-and-white view",
    "nav.bwHint": "Shows the pages in grey, as a black-and-white printer prints them. On screen only: printing doesn't change.",
    "nav.bwOk": "In this theme's colours the cards read well on a black-and-white printer too.",
    "nav.bwBad": "On a black-and-white printer:",
    "nav.bwFaint.accent": "headings and lines come out too light",
    "nav.bwFaint.muted": "the small grey text comes out faint",
    "nav.bwFaint.pill": "the white words on the place tag nearly vanish",
    "nav.bwFaint.board": "the chess board's squares look almost the same",
    "nav.bwTip": "Choose another colour theme, or turn off coloured cards.",
    "nav.cardsHint": "Pages in the style of the Timna game, in the colours of your colour theme: a rounded dashed cut line, coloured headings, panels and a place tag. Unticked: black on white, easy on ink.",
    "nav.brandHint": "The Outdoor Escape logo and outdoorescape.github.io in the bottom margin of every printed page (a link in a PDF).",
    "impose.title": "✂ How this prints on A4",
    "impose.summary": ({ sheets, pages }) => `${sheets} sheets → ${pages} A4 page${pages === 1 ? "" : "s"}`,
    "impose.saved": ({ n }) => (n === 1 ? "saves 1 page" : `saves ${n} pages`),
    "impose.view": "Preview pages",
    "impose.fold": "Minimise",
    "impose.pill": ({ pages }) => `${pages} A4 page${pages === 1 ? "" : "s"}`,
    "impose.viewTitle": ({ pages }) => `${pages} A4 page${pages === 1 ? "" : "s"}, in print order`,
    "impose.viewHint": "Cut along the dashed lines (✂).",
    "impose.close": "Close",
    "impose.capImposed": ({ n }) => `${n} small sheets, to cut`,
    "impose.capSingle": "Full page",
    "nav.imposeHint": "When printing, A5 and A6 sheets are put together on A4 paper (2 or 4 a page) with lines where to cut, to save paper.",

    "grille.intro":
      "Write a cover text and a secret message to get a text page and a grille to cut out. Lay the grille over the text and its windows reveal the message in reading order.",
    "grille.title": "Page title",
    "grille.optional": "(optional)",
    "grille.cover": "Cover text",
    "grille.coverHint": "(blank line = new paragraph)",
    "grille.secret": "Secret message",
    "grille.secretHint": "(spaces are ignored)",
    "grille.mode": "Text layout",
    "grille.modeFlow": "Normal text (looks like an article)",
    "grille.modeGrid": "Grid (typewriter style, equal windows)",
    "grille.paper": "Paper size",
    "grille.font": "Font (pt)",
    "grille.fontHint": "empty = automatic",
    "grille.auto": "auto",
    "grille.windows": "Grille windows",
    "grille.windowsDashed": "Dashed outline",
    "grille.windowsSolid": "Grey fill",
    "grille.seed": "Arrangement #",
    "grille.finals": "Hebrew final letters match regular ones (ם=מ, ן=נ ...)",
    "grille.caseFold": "Ignore upper/lower case",
    "grille.bold": "Bold text",
    "grille.spread": "Spread the windows over the whole text",
    "grille.answerKey": "Add an answer key page for the game master",
    "grille.highlight": "Highlight the chosen letters on screen",
    "grille.print": "Print",
    "grille.reshuffle": "Another arrangement",
    "grille.wiki": "Text from Wikipedia",
    "grille.wikiHint": "A topic, and the tool finds a passage that suits the message. Only the topic is sent to Wikipedia; the message stays here.",
    "grille.wikiPlaceholder": "e.g. Ramon Crater",
    "grille.wikiFind": "Find a text",
    "grille.wikiSearching": ({ done, total }) => (total ? `Checking articles (${done} of ${total})…` : "Searching Wikipedia…"),
    "grille.wikiNone": ({ n }) =>
      n ? `No suitable passage in the ${n} articles checked. Try another topic, or a shorter message.` : "No articles on this topic. Try another word.",
    "grille.wikiFailed": "Couldn't reach Wikipedia. This needs an internet connection.",
    "grille.wikiUse": "Use this text",
    "grille.wikiOption": ({ title, letters }) => `${title}: ${letters} letters`,
    "grille.wikiReplace": "The current text will be replaced. Go on?",
    "grille.credit": ({ title }) => `Text from the Wikipedia article "${title}"`,
    "grille.creditPrint": "Print the source under the text",
    "grille.sourceRemove": "Remove the source",
    "grille.reset": "Defaults",
    "grille.computing": "Working…",
    "grille.printTip":
      'When printing: choose the same paper size, scale 100% ("actual size"), and turn off headers and footers. Print the grille on a transparency or heavy paper and cut the windows with a craft knife. Line up the + marks in the corners of both pages.',
    "grille.colChar": "Char",
    "grille.colNeed": "Needed",
    "grille.colHave": "In text",
    "grille.page1": ({ paper }) => `Page 1: text (${paper})`,
    "grille.page2": "Page 2: grille to cut",
    "grille.page3": "Page 3: answer key",
    "grille.summary": ({ windows, rows, fontPt, cols, lines }) =>
      `${windows} windows over ${rows} lines. Font ${fontPt}pt, ${cols ? `${cols} characters per line, ` : ""}${lines} lines.`,

    "problem.no-cover": "Enter a cover text.",
    "problem.no-secret": "Enter a secret message.",
    "problem.too-long": ({ fixedPt, paper, minPt }) =>
      fixedPt
        ? `The text doesn't fit on ${paper} at ${fixedPt}pt. Use a smaller font, a larger page, or a shorter text.`
        : `The text is too long for ${paper} even at ${minPt}pt. Shorten it or choose a larger page.`,
    "problem.missing-chars": "The text doesn't suit the message: some letters are missing.",
    "problem.wrong-order": ({ char, at }) =>
      `The text doesn't suit the message: all the letters are there, but not in the right order. "${char}" (character ${at + 1} of the message) doesn't appear early enough in the text. Use a longer text or a shorter message.`,
    "problem.no-arrangement": "No window arrangement found. Try another arrangement, a longer text or a shorter message.",
    "problem.diagonal-touch": ({ count, need, have }) =>
      `${count} windows touch diagonally, as there wasn't room to space them fully (they're marked in red on page 1). ` +
      (have < need
        ? `For room, use a text of about ${need} letters (now ${have}).`
        : "The text is long enough, but in places the message's letters only come right next to each other. Try another arrangement, or reword the text where the windows touch."),
    "problem.adjacent": ({ count, need, have }) =>
      `${count} windows are right next to each other (marked in red on page 1). ` +
      (have < need
        ? `To space them out, use a text of about ${need} letters (now ${have}), or a shorter message.`
        : "The text is long enough, but in places the message's letters only come right next to each other. Try another arrangement, or reword the text where the windows touch."),
    "problem.cover-has-secret":
      "The message appears in the text as it is, so it can be read without the grille, and its letters sit side by side in exactly the order the windows need. Add other text instead of copying the message.",
    "problem.dense": ({ ratio }) =>
      `The text is short for this message (about ${ratio.toFixed(1)} letters per window), so the message is easy to guess without the grille. Use a longer text.`,
    "problem.small-windows": ({ windowMm }) =>
      `The windows are narrow (${windowMm.toFixed(1)} mm) and will be hard to cut. Use a larger page or a shorter text.`,
  },
};

// Labels printed on the pages follow the language of the cover text.
export const printed = {
  he: { answerKey: "פתרון", message: "המסר:", fromWiki: "מתוך ויקיפדיה:" },
  en: { answerKey: "Answer key", message: "Message:", fromWiki: "From Wikipedia:" },
};

/** Let a tool bring its own strings: addMessages({ he: {...}, en: {...} }). */
export function addMessages(byLang) {
  for (const [code, entries] of Object.entries(byLang)) Object.assign(messages[code], entries);
}

/** Translate into a given language, e.g. for labels printed in the content's language. */
export function tIn(code, key, params = {}) {
  const m = messages[code]?.[key] ?? messages.en[key] ?? key;
  return typeof m === "function" ? m(params) : m;
}

export function t(key, params = {}) {
  return tIn(lang.value, key, params);
}

// After `messages`, since it runs immediately.
watchEffect(() => {
  if (!inBrowser) return;
  localStorage.setItem(STORAGE_KEY, lang.value);
  document.documentElement.lang = lang.value;
  document.documentElement.dir = dir.value;
  document.title = t("app.title");
});
