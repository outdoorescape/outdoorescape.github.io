// Every challenge the studio offers. The hub (studio.html) lists these, and
// each one with a component opens at studio.html#/<id>.
// To add a challenge: build its component under src/tools/<id>/ and set
// `component` here. storageKey (and imageKey) name where the tool keeps its
// settings (and picture) when used on its own; a new event station starts
// from them.
import { defineAsyncComponent } from "vue";

export const CHALLENGES = [
  {
    id: "grille",
    storageKey: "outdoorescape.grille.v1",
    icon: "▦",
    name: { he: "צופן סורג", en: "Grille cipher" },
    desc: {
      he: "דף טקסט ודף עם חלונות לגזירה. מניחים אחד על השני והמסר הסודי נחשף.",
      en: "A text page and a sheet with windows to cut. Lay one over the other to reveal the secret.",
    },
    component: defineAsyncComponent(() => import("./tools/grille/GrilleTool.vue")),
  },
  {
    id: "scytale",
    storageKey: "outdoorescape.scytale.v1",
    icon: "⟟",
    name: { he: "סקיטלה (רצועה על מקל)", en: "Scytale strip" },
    desc: {
      he: "רצועת נייר עם אותיות מבולבלות. כורכים אותה על מקל בעובי הנכון והמסר מסתדר בשורה.",
      en: "A paper strip of jumbled letters. Wind it round a stick of the right thickness and the message lines up.",
    },
    component: defineAsyncComponent(() => import("./tools/scytale/ScytaleTool.vue")),
  },
  {
    id: "wheel",
    storageKey: "outdoorescape.wheel.v1",
    icon: "◎",
    name: { he: "גלגל צופן", en: "Cipher wheel" },
    desc: {
      he: "שני עיגולים לגזירה ולחיבור בסיכה, עם מסר מוצפן בהזזה (צופן קיסר) ורמז להיסט.",
      en: "Two discs to cut out and pin together, with a shifted (Caesar) message and a clue to the shift.",
    },
    component: defineAsyncComponent(() => import("./tools/wheel/WheelTool.vue")),
  },
  {
    id: "symbols",
    storageKey: "outdoorescape.symbols.v1",
    icon: "⌗",
    name: { he: "צופן סמלים", en: "Symbol cipher" },
    desc: {
      he: "כל אות מוחלפת בסמל (צופן החזיר או צורות). דף מסר ודף מפתח שמסתירים בנפרד.",
      en: "Each letter becomes a symbol (pigpen or shapes). A message page and a key page to hide separately.",
    },
    component: defineAsyncComponent(() => import("./tools/symbols/SymbolsTool.vue")),
  },
  {
    id: "red-filter",
    storageKey: "outdoorescape.redfilter.v1",
    icon: "◐",
    name: { he: "מסר מתחת למסנן אדום", en: "Red filter message" },
    desc: {
      he: "מסר שמוסתר ברעש צבעוני ונקרא רק דרך צלופן אדום.",
      en: "A message hidden in coloured noise that can only be read through red cellophane.",
    },
    component: defineAsyncComponent(() => import("./tools/redfilter/RedFilterTool.vue")),
  },
  {
    id: "overlay",
    storageKey: "outdoorescape.overlay.v1",
    icon: "◫",
    name: { he: "שני שקפים", en: "Two transparencies" },
    desc: {
      he: "שני שקפים שנראים כמו רעש. רק כשמניחים אותם אחד על השני מופיע המסר.",
      en: "Two transparencies that look like noise. Only stacked together do they show the message.",
    },
    component: defineAsyncComponent(() => import("./tools/overlay/OverlayTool.vue")),
  },
  {
    id: "slider",
    storageKey: "outdoorescape.slider.v1",
    icon: "⇔",
    name: { he: "מחוון חלונות", en: "Slider decoder" },
    desc: {
      he: "אותיות שמודפס רק חלק מהקווים שלהן. מזיזים רצועה בחלון או שקף מעל הכרטיס, ורק במקום הנכון הן נשלמות למילה או לקוד.",
      en: "Letters printed with only some of their strokes. Slide a strip in a window, or a transparency over the card, and only at the right spot do they complete a word or code.",
    },
    component: defineAsyncComponent(() => import("./tools/slider/SliderTool.vue")),
  },
  {
    id: "jigsaw",
    storageKey: "outdoorescape.jigsaw.v1",
    imageKey: "outdoorescape.jigsaw.image",
    icon: "✂",
    name: { he: "פאזל מסר", en: "Message jigsaw" },
    desc: {
      he: "מסר או מפה שנחתכים לחלקים ממוספרים, לפיזור בין תחנות.",
      en: "A message or map cut into numbered pieces, to spread across stations.",
    },
    component: defineAsyncComponent(() => import("./tools/jigsaw/JigsawTool.vue")),
  },
  {
    id: "word-search",
    storageKey: "outdoorescape.wordsearch.v1",
    icon: "⌕",
    name: { he: "תפזורת עם מסר", en: "Word search with a message" },
    desc: {
      he: "מוצאים את המילים ברשימה, והאותיות שנשארות יוצרות את המסר.",
      en: "Find the listed words; the leftover letters spell the message.",
    },
    component: defineAsyncComponent(() => import("./tools/wordsearch/WordSearchTool.vue")),
  },
  {
    id: "crossword",
    storageKey: "outdoorescape.crossword.v1",
    icon: "▤",
    name: { he: "תשבץ עם משבצות מסומנות", en: "Crossword with marked squares" },
    desc: {
      he: "תשבץ שהאותיות במשבצות המסומנות בו נותנות קוד או מילה.",
      en: "A crossword whose marked squares give a code or a word.",
    },
    component: defineAsyncComponent(() => import("./tools/crossword/CrosswordTool.vue")),
  },
  {
    id: "codes",
    storageKey: "outdoorescape.codes.v1",
    icon: "⋯",
    name: { he: "קודים: מורס, ברייל, דגלים ועוד", en: "Codes: Morse, Braille, flags and more" },
    desc: {
      he: "מסר במורס, ברייל, קוד הקשה, דגלי איתות, דגלי ים, בינארי או צופן הדיר, עם דף מפתח לפי הצורך.",
      en: "A message in Morse, Braille, tap code, semaphore, signal flags, binary or pigpen, with a key sheet if wanted.",
    },
    component: defineAsyncComponent(() => import("./tools/codes/CodesTool.vue")),
  },
  {
    id: "map",
    storageKey: "outdoorescape.map.v1",
    imageKey: "outdoorescape.map.image",
    icon: "⌖",
    name: { he: "מפה עם קואורדינטות", en: "Coordinate map" },
    desc: {
      he: "מפת רשת שבה רמזים כמו C4 מובילים למקומות או לאותיות.",
      en: "A grid map where clues like C4 lead to places or letters.",
    },
    component: defineAsyncComponent(() => import("./tools/map/MapTool.vue")),
  },
  {
    id: "book-cipher",
    storageKey: "outdoorescape.book.v1",
    icon: "❡",
    name: { he: "צופן ספר", en: "Book cipher" },
    desc: {
      he: "קבוצות מספרים (עמוד, שורה, מילה) שמצביעות על מילים או אותיות בטקסט מודפס.",
      en: "Number groups (page, line, word) that point to words or letters in a printed text.",
    },
    component: defineAsyncComponent(() => import("./tools/book/BookTool.vue")),
  },
  {
    id: "lock-code",
    storageKey: "outdoorescape.lockcode.v1",
    icon: "⚿",
    name: { he: "מתשובה לקוד מנעול", en: "Answer to lock code" },
    desc: {
      he: "הופך תשובה של תחנה לקוד של מנעול (מקשי טלפון, גימטריה, מקום באלף־בית) עם כרטיס פענוח לשחקנים.",
      en: "Turns a station's answer into a lock code (phone keys, letter places, word lengths) with a decoder card for the players.",
    },
    component: defineAsyncComponent(() => import("./tools/lockcode/LockCodeTool.vue")),
  },
  {
    id: "photo-clue",
    storageKey: "outdoorescape.photo-clue.v1",
    imageKey: "outdoorescape.photo-clue.image",
    icon: "◳",
    name: { he: "איפה זה? (תמונה חתוכה)", en: "Where is this? (photo detail)" },
    desc: {
      he: "פרט קטן מתמונה של המקום הבא, עם כרטיסי רמז שמראים כל פעם יותר מהתמונה.",
      en: "A small detail of a photo of the next place, with hint cards that each show more of it.",
    },
    component: defineAsyncComponent(() => import("./tools/photoclue/PhotoClueTool.vue")),
  },
  {
    id: "route-map",
    storageKey: "outdoorescape.route-map.v1",
    imageKey: "outdoorescape.route-map.image",
    icon: "⤳",
    name: { he: "מפה עם מסלול", en: "Map with a route" },
    desc: {
      he: "מפה או צילום לוויין עם מסלול מסומן עד ה־✗, ואפשר לחתוך אותה לחלקים שצריך להרכיב לפני היציאה.",
      en: "A map or satellite picture with a marked route to the ✗, optionally cut into pieces to assemble before setting out.",
    },
    component: defineAsyncComponent(() => import("./tools/routemap/RouteMapTool.vue")),
  },
  {
    id: "riddle-cards",
    storageKey: "outdoorescape.riddle-cards.v1",
    icon: "☰",
    name: { he: "כרטיסי חידות ניווט", en: "Riddle cards" },
    desc: {
      he: "חידה קצרה לכל פנייה בדרך, על כרטיסים קטנים וממוספרים עם חץ או סמל.",
      en: "A short riddle for each turn on the way, on small numbered cards with an arrow or a symbol.",
    },
    component: defineAsyncComponent(() => import("./tools/riddlecards/RiddleCardsTool.vue")),
  },
  {
    id: "classic-ciphers",
    storageKey: "outdoorescape.classic-ciphers.v1",
    icon: "א",
    name: { he: "את״בש, אלב״ם וגימטריה", en: "Atbash, Caesar and gematria" },
    desc: {
      he: "מסר בצופן אותיות קלאסי (את״בש, אלב״ם, הזזה, מספרי אותיות או גימטריה), עם מקום לכתוב את הפתרון וטבלת מפתח לפי הרמה.",
      en: "A message in a classic letter cipher (Atbash, Albam, Caesar, letter numbers or gematria), with space to write the answer and a key table if wanted.",
    },
    component: defineAsyncComponent(() => import("./tools/classic-ciphers/ClassicCiphersTool.vue")),
  },
  {
    id: "fold-in",
    storageKey: "outdoorescape.fold-in.v1",
    icon: "⇹",
    name: { he: "קיפול שחושף מסר", en: "Fold-in message" },
    desc: {
      he: "דף טקסט שנראה רגיל. מקפלים אותו כך שקו א פוגש את קו ב, והקצוות מתחברים למסר הסודי.",
      en: "A page of ordinary-looking text. Fold it so that line A meets line B and the edges join into the secret.",
    },
    component: defineAsyncComponent(() => import("./tools/fold-in/FoldInTool.vue")),
  },
  {
    id: "route",
    storageKey: "outdoorescape.route.v1",
    icon: "➶",
    name: { he: "כרטיסי ניווט בין תחנות", en: "Route cards" },
    desc: {
      he: "כרטיס לכל מקטע: אזימוט על שושנת רוח, מרחק במטרים ובצעדים, ואפשר להסתיר ספרות מהקואורדינטות של התחנה הבאה.",
      en: "A card for each leg: a bearing on a compass rose, distance in metres and steps, and optionally hidden digits in the next station's coordinates.",
    },
    component: defineAsyncComponent(() => import("./tools/route/RouteTool.vue")),
  },
  {
    id: "sun",
    storageKey: "outdoorescape.sun.v1",
    icon: "☀",
    name: { he: "כיוונים לפי השמש והצל", en: "Sun and shadow directions" },
    desc: {
      he: "רמזי כיוון בלי מצפן, כמו \"בשעה 10:00 הולכים לכיוון הצל 80 צעדים\", מחושבים לפי מיקום השמש במקום ובתאריך של המשחק.",
      en: "Direction clues without a compass, like \"At 10:00 walk toward your shadow for 80 steps\", worked out from the sun's position at your place and date.",
    },
    component: defineAsyncComponent(() => import("./tools/sun/SunTool.vue")),
  },
  {
    id: "logic-grid",
    storageKey: "outdoorescape.logic-grid.v1",
    icon: "🦓",
    name: { he: "חידת זברה", en: "Zebra puzzle" },
    desc: {
      he: "רמזים כמו \"נועה לא טיפסה בקיר השקיעה\" וטבלת סימון. לחידה פתרון אחד בלבד, ומהפתרון אפשר לגזור קוד למנעול.",
      en: "Clues like \"Noa didn't climb Sunset Wall\" and a grid to mark. The puzzle has exactly one solution, and it can give a code for a lock.",
    },
    component: defineAsyncComponent(() => import("./tools/logicgrid/LogicGridTool.vue")),
  },
  {
    id: "number-puzzle",
    storageKey: "outdoorescape.number-puzzle.v1",
    icon: "#",
    name: { he: "סודוקו עם קוד למנעול", en: "Sudoku with a lock code" },
    desc: {
      he: "סודוקו 4×4, 6×6 או 9×9 עם פתרון אחד, ומשבצות מסומנות באותיות שהספרות בהן הן הקוד.",
      en: "A 4×4, 6×6 or 9×9 sudoku with one solution, and lettered squares whose digits are the code.",
    },
    component: defineAsyncComponent(() => import("./tools/numberpuzzle/NumberPuzzleTool.vue")),
  },
  {
    id: "letter-maze",
    storageKey: "outdoorescape.letter-maze.v1",
    icon: "⌘",
    name: { he: "מבוך אותיות", en: "Letter maze" },
    desc: {
      he: "מבוך עם דרך אחת בלבד, ואותיות המסר מפוזרות לאורכה לפי הסדר בין אותיות מטעות.",
      en: "A maze with only one way through; the message's letters lie along it in order, among decoy letters.",
    },
    component: defineAsyncComponent(() => import("./tools/lettermaze/LetterMazeTool.vue")),
  },
  {
    id: "acrostic",
    storageKey: "outdoorescape.acrostic.v1",
    icon: "✒",
    name: { he: "מסר נסתר בטקסט", en: "Hidden message in a text" },
    desc: {
      he: "מכתב או שיר רגילים לכאורה, והמסר באות הראשונה של כל שורה או מילה, או בכל אות n. הכלי בודק שהטקסט מאיית אותו.",
      en: "An ordinary-looking letter or poem with the message in the first letter of each line or word, or every nth letter. The tool checks it spells it.",
    },
    component: defineAsyncComponent(() => import("./tools/acrostic/AcrosticTool.vue")),
  },
  {
    id: "knight",
    storageKey: "outdoorescape.knight.v1",
    icon: "♞",
    name: { he: "מסלול הפרש", en: "Knight's path" },
    desc: {
      he: "אותיות על לוח שחמט, שנקראות בקפיצות של פרש מהמשבצת המסומנת. בכל צעד רק קפיצה אחת אפשרית.",
      en: "Letters on a chessboard, read by jumping like a knight from the marked square. Each step has only one possible jump.",
    },
    component: defineAsyncComponent(() => import("./tools/knight/KnightTool.vue")),
  },
  {
    id: "nonogram",
    storageKey: "outdoorescape.nonogram.v1",
    icon: "▩",
    name: { he: "תשבץ ציור (נונוגרם)", en: "Picture puzzle (nonogram)" },
    desc: {
      he: "מספרים לכל שורה ועמודה, ומילוי נכון מצייר את הקוד. נבדק שאפשר לפתור בלי לנחש.",
      en: "Number clues for each row and column; filling them in draws the code. Checked to be solvable without guessing.",
    },
    component: defineAsyncComponent(() => import("./tools/nonogram/NonogramTool.vue")),
  },
];
