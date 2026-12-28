import { addMessages } from "../../i18n.js";

const HE_COUNT = ["", "אחת", "שתי", "שלוש", "ארבע", "חמש"];
const EN_COUNT = ["no", "one", "two", "three", "four", "five"];

// One clue's feedback in words, as on Timna's safe: "one digit is right and in place".
function heFeedback({ bulls, cows }) {
  if (!bulls && !cows) return "אף ספרה אינה נכונה";
  const b = bulls === 1 ? "ספרה אחת נכונה ובמקום הנכון" : `${HE_COUNT[bulls]} ספרות נכונות ובמקום הנכון`;
  const c = cows === 1 ? "ספרה אחת נכונה, אך לא במקום הנכון" : cows === 2 ? "שתי ספרות נכונות, אך שתיהן לא במקום הנכון" : `${HE_COUNT[cows]} ספרות נכונות, אך אף אחת לא במקומה`;
  if (!cows) return b;
  if (!bulls) return c;
  return `${b}, ועוד ${cows === 1 ? "ספרה אחת נכונה שאינה" : `${HE_COUNT[cows]} נכונות שאינן`} במקום`;
}
function enFeedback({ bulls, cows }) {
  if (!bulls && !cows) return "No digit is right";
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const b = `${EN_COUNT[bulls]} ${bulls === 1 ? "digit is" : "digits are"} right and in place`;
  const c = `${EN_COUNT[cows]} ${cows === 1 ? "digit is" : "digits are"} right but in the wrong place`;
  if (!cows) return cap(b);
  if (!bulls) return cap(c);
  return `${cap(b)}; ${c}`;
}
const ES_COUNT = ["ninguna", "una", "dos", "tres", "cuatro", "cinco"];
function esFeedback({ bulls, cows }) {
  if (!bulls && !cows) return "Ninguna cifra es correcta";
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const b = `${ES_COUNT[bulls]} ${bulls === 1 ? "cifra es correcta y está" : "cifras son correctas y están"} en su sitio`;
  const c = `${ES_COUNT[cows]} ${cows === 1 ? "cifra es correcta pero está" : "cifras son correctas pero están"} en otro sitio`;
  if (!cows) return cap(b);
  if (!bulls) return cap(c);
  return `${cap(b)}; ${c}`;
}

addMessages({
  he: {
    "bc.title": "בול פגיעה (מנעול מספרים)",
    "bc.intro":
      "קוד של ספרות שונות, וניסיונות קודמים לפתוח אותו. ליד כל ניסיון כתוב כמה ספרות נכונות ובמקומן, וכמה נכונות אבל במקום אחר. השחקנים מצליבים את הרמזים עד שנשאר קוד אחד. הכלי בודק שבאמת נשאר רק אחד.",
    "bc.code": "הקוד",
    "bc.codeHint": "3 עד 5 ספרות, כולן שונות זו מזו. 0 בהתחלה מותר.",
    "bc.source": "הניסיונות",
    "bc.sourceMade": "הסטודיו בוחר",
    "bc.sourceOwn": "אני כותב/ת",
    "bc.level": "רמה",
    "bc.levelEasy": "קלה: יותר רמזים, כל אחד פשוט",
    "bc.levelMedium": "בינונית",
    "bc.levelHard": "קשה: מעט רמזים",
    "bc.own": "הניסיונות שלכם",
    "bc.ownHint": "ניסיון בכל שורה. הסטודיו כותב לידו את התשובה לפי הקוד, ובודק שנשאר קוד אחד.",
    "bc.ownFrom": "להתחיל מהניסיונות של הסטודיו",
    "bc.style": "איך כתובה התשובה",
    "bc.styleWords": "במילים",
    "bc.stylePegs": "בסימנים ● ○",
    "bc.cards": "כרטיסים",
    "bc.cardsOne": "הכול בכרטיס אחד",
    "bc.cardsN": ({ n }) => `לפצל ל־${n} כרטיסים`,
    "bc.paper": "גודל נייר",
    "bc.answerKey": "להוסיף דף פתרון למנחה",
    "bc.summary": ({ n, len }) => `✓ ${n} רמזים, ונשאר רק קוד אחד מבין כל הקודים של ${len} ספרות שונות.`,
    "bc.left": "כמה קודים נשארים אחרי כל רמז:",
    "bc.tip": "״סידור אחר״ בוחר ניסיונות אחרים. בפיצול לכרטיסים, הכרטיס האחרון הוא זה עם המשבצות לקוד.",
    "bc.pagePuzzle": "הכספת",
    "bc.pageCard": ({ n }) => `כרטיס ${n}`,
    "bc.pageKey": "פתרון למנחה",
    "bc.sheet.title": "הכספת",
    "bc.sheet.rules": ({ len }) => `הכספת נפתחת בקוד של ${len} ספרות, כולן שונות זו מזו. לפניכם ניסיונות קודמים לפתוח אותה:`,
    "bc.sheet.more": "הנה עוד ניסיונות:",
    "bc.sheet.keep": "שמרו את הכרטיס: שאר הניסיונות מחכים במקום אחר.",
    "bc.sheet.collect": "הצליבו את כל הניסיונות ופצחו את הקוד:",
    "bc.sheet.pegs": "● ספרה נכונה ובמקום הנכון   ○ ספרה נכונה במקום אחר",
    "bc.sheet.none": "אף ספרה אינה נכונה",
    "bc.sheet.feedback": heFeedback,
    "bc.sheet.cardKofN": ({ k, n }) => `כרטיס ${k} מתוך ${n}`,
    "bc.sheet.keyTitle": "הכספת – פתרון",
    "bc.sheet.keyCode": "הקוד:",
    "bc.sheet.keyLeft": ({ n }) => (n === 1 ? "נשאר קוד אחד" : `נשארים ${n} קודים`),
    "bc.sheet.keyHow": "דרך הפתרון: מתחילים מהרמזים שבהם אף ספרה אינה נכונה ופוסלים את הספרות שלהם. אחר כך משווים ניסיונות שחולקים ספרה באותו מקום.",
    "problem.bc-no-code": "צריך קוד.",
    "problem.bc-not-digits": "בקוד יכולות להיות רק ספרות.",
    "problem.bc-length": ({ min, max }) => `קוד של ${min} עד ${max} ספרות.`,
    "problem.bc-repeat": "כל הספרות בקוד צריכות להיות שונות זו מזו.",
    "problem.bc-no-guesses": "כתבו לפחות ניסיון אחד.",
    "problem.bc-bad-guess": ({ n, len }) => `ניסיון ${n}: צריך ${len} ספרות שונות.`,
    "problem.bc-gives-away": "אחד הניסיונות הוא הקוד עצמו.",
    "problem.bc-not-unique": ({ count, some }) =>
      count === 0 ? "אף קוד לא מתאים לרמזים." : `עוד ${count - 1} קודים מתאימים לרמזים (למשל ${some}). הוסיפו ניסיון.`,
    "problem.bc-spare": ({ n }) => `ניסיון ${n} לא נחוץ: לפניו כבר נשאר רק הקוד. אפשר להשאיר אותו לאישור.`,
  },
  en: {
    "bc.title": "Bulls and cows (number lock)",
    "bc.intro":
      "A code of different digits, and earlier tries at opening it. Beside each try it says how many digits are right and in place, and how many are right but elsewhere. Players cross the clues until one code is left. The tool checks that only one is.",
    "bc.code": "The code",
    "bc.codeHint": "3 to 5 digits, all different. A leading 0 is fine.",
    "bc.source": "The tries",
    "bc.sourceMade": "The studio chooses",
    "bc.sourceOwn": "I write them",
    "bc.level": "Level",
    "bc.levelEasy": "Easy: more clues, each simple",
    "bc.levelMedium": "Medium",
    "bc.levelHard": "Hard: few clues",
    "bc.own": "Your tries",
    "bc.ownHint": "One try per line. The studio writes the feedback from the code, and checks that one code is left.",
    "bc.ownFrom": "Start from the studio's tries",
    "bc.style": "How the feedback reads",
    "bc.styleWords": "In words",
    "bc.stylePegs": "As marks ● ○",
    "bc.cards": "Cards",
    "bc.cardsOne": "All on one card",
    "bc.cardsN": ({ n }) => `Split into ${n} cards`,
    "bc.paper": "Paper size",
    "bc.answerKey": "Add an answer key for the organiser",
    "bc.summary": ({ n, len }) => `✓ ${n} clues, and only one code of ${len} different digits fits them.`,
    "bc.left": "Codes left after each clue:",
    "bc.tip": "\"Reshuffle\" picks other tries. When split, the last card is the one with the boxes for the code.",
    "bc.pagePuzzle": "The safe",
    "bc.pageCard": ({ n }) => `Card ${n}`,
    "bc.pageKey": "Answer key",
    "bc.sheet.title": "The safe",
    "bc.sheet.rules": ({ len }) => `The safe opens with a code of ${len} digits, all different. Here are earlier tries at opening it:`,
    "bc.sheet.more": "Here are more tries:",
    "bc.sheet.keep": "Keep this card: the other tries wait somewhere else.",
    "bc.sheet.collect": "Cross all the tries and crack the code:",
    "bc.sheet.pegs": "● right digit, right place   ○ right digit, wrong place",
    "bc.sheet.none": "No digit is right",
    "bc.sheet.feedback": enFeedback,
    "bc.sheet.cardKofN": ({ k, n }) => `Card ${k} of ${n}`,
    "bc.sheet.keyTitle": "The safe – answer key",
    "bc.sheet.keyCode": "The code:",
    "bc.sheet.keyLeft": ({ n }) => (n === 1 ? "one code left" : `${n} codes left`),
    "bc.sheet.keyHow": "How to solve: start with the tries where no digit is right and strike out their digits. Then compare tries that share a digit in the same place.",
    "problem.bc-no-code": "A code is needed.",
    "problem.bc-not-digits": "The code can only have digits.",
    "problem.bc-length": ({ min, max }) => `A code of ${min} to ${max} digits.`,
    "problem.bc-repeat": "All the code's digits must be different.",
    "problem.bc-no-guesses": "Write at least one try.",
    "problem.bc-bad-guess": ({ n, len }) => `Try ${n}: needs ${len} different digits.`,
    "problem.bc-gives-away": "One of the tries is the code itself.",
    "problem.bc-not-unique": ({ count, some }) =>
      count === 0 ? "No code fits the clues." : `${count - 1} other codes fit the clues too (such as ${some}). Add a try.`,
    "problem.bc-spare": ({ n }) => `Try ${n} isn't needed: only the code was left before it. It can stay as a check.`,
  },
  es: {
    "bc.title": "Toros y vacas (candado de números)",
    "bc.intro":
      "Un código de cifras distintas y varios intentos anteriores de abrirlo. Junto a cada intento pone cuántas cifras son correctas y están en su sitio, y cuántas son correctas pero están en otro. Los jugadores cruzan las pistas hasta que queda un solo código. La herramienta comprueba que solo queda uno.",
    "bc.code": "El código",
    "bc.codeHint": "De 3 a 5 cifras, todas distintas. Puede empezar por 0.",
    "bc.source": "Los intentos",
    "bc.sourceMade": "Los elige el estudio",
    "bc.sourceOwn": "Los escribo yo",
    "bc.level": "Nivel",
    "bc.levelEasy": "Fácil: más pistas, cada una sencilla",
    "bc.levelMedium": "Medio",
    "bc.levelHard": "Difícil: pocas pistas",
    "bc.own": "Tus intentos",
    "bc.ownHint": "Un intento por línea. El estudio escribe las respuestas a partir del código y comprueba que queda un solo código.",
    "bc.ownFrom": "Partir de los intentos del estudio",
    "bc.style": "Cómo se dan las respuestas",
    "bc.styleWords": "Con palabras",
    "bc.stylePegs": "Con marcas ● ○",
    "bc.cards": "Tarjetas",
    "bc.cardsOne": "Todo en una tarjeta",
    "bc.cardsN": ({ n }) => `Repartido en ${n} tarjetas`,
    "bc.paper": "Tamaño de papel",
    "bc.answerKey": "Añadir una hoja de soluciones para el organizador",
    "bc.summary": ({ n, len }) => `✓ ${n} pistas, y solo un código de ${len} cifras distintas encaja con ellas.`,
    "bc.left": "Códigos que quedan tras cada pista:",
    "bc.tip": "\"Otra disposición\" elige otros intentos. Si lo repartes, la última tarjeta es la que lleva las casillas del código.",
    "bc.pagePuzzle": "La caja fuerte",
    "bc.pageCard": ({ n }) => `Tarjeta ${n}`,
    "bc.pageKey": "Soluciones",
    "bc.sheet.title": "La caja fuerte",
    "bc.sheet.rules": ({ len }) => `La caja fuerte se abre con un código de ${len} cifras, todas distintas. Estos son intentos anteriores de abrirla:`,
    "bc.sheet.more": "Aquí tenéis más intentos:",
    "bc.sheet.keep": "Guardad esta tarjeta: los demás intentos os esperan en otro sitio.",
    "bc.sheet.collect": "Cruzad todos los intentos y descifrad el código:",
    "bc.sheet.pegs": "● cifra correcta en su sitio   ○ cifra correcta en otro sitio",
    "bc.sheet.none": "Ninguna cifra es correcta",
    "bc.sheet.feedback": esFeedback,
    "bc.sheet.cardKofN": ({ k, n }) => `Tarjeta ${k} de ${n}`,
    "bc.sheet.keyTitle": "La caja fuerte – soluciones",
    "bc.sheet.keyCode": "El código:",
    "bc.sheet.keyLeft": ({ n }) => (n === 1 ? "queda un código" : `quedan ${n} códigos`),
    "bc.sheet.keyHow": "Cómo se resuelve: empezad por los intentos en los que ninguna cifra es correcta y tachad sus cifras. Después comparad intentos que comparten una cifra en el mismo sitio.",
    "problem.bc-no-code": "Hace falta un código.",
    "problem.bc-not-digits": "El código solo puede tener cifras.",
    "problem.bc-length": ({ min, max }) => `Un código de ${min} a ${max} cifras.`,
    "problem.bc-repeat": "Todas las cifras del código tienen que ser distintas.",
    "problem.bc-no-guesses": "Escribe al menos un intento.",
    "problem.bc-bad-guess": ({ n, len }) => `Intento ${n}: necesita ${len} cifras distintas.`,
    "problem.bc-gives-away": "Uno de los intentos es el propio código.",
    "problem.bc-not-unique": ({ count, some }) =>
      count === 0 ? "Ningún código encaja con las pistas." : `Otros ${count - 1} códigos también encajan con las pistas (como ${some}). Añade un intento.`,
    "problem.bc-spare": ({ n }) => `El intento ${n} no hace falta: antes de él ya solo quedaba el código. Puede quedarse como comprobación.`,
  },
});
