import { addMessages } from "../../i18n.js";

addMessages({
  he: {
    "scytale.title": "סקיטלה (רצועה על מקל)",
    "scytale.intro":
      "רצועת נייר עם אותיות שנראות מבולבלות. כשכורכים אותה צמוד על מקל בעובי הנכון, המסר מופיע בשורות לאורך המקל.",
    "scytale.message": "המסר",
    "scytale.rodD": "קוטר המקל (מ\"מ)",
    "scytale.rodHint": "מודדים את המקל, הצינור או הבקבוק שישמש כמפתח",
    "scytale.stripW": "רוחב הרצועה (מ\"מ)",
    "scytale.font": "גודל אות (pt)",
    "scytale.perTurn": "אותיות בכל סיבוב",
    "scytale.auto": "אוטו",
    "scytale.filler": "השלמה לשורה מלאה",
    "scytale.fillerRandom": "אותיות אקראיות",
    "scytale.fillerDots": "נקודות",
    "scytale.keepSpaces": "להשאיר רווחים בין המילים",
    "scytale.markStart": "לסמן את תחילת הרצועה",
    "scytale.rodTemplate": "להוסיף תבנית לגליל נייר בקוטר הנכון",
    "scytale.answerKey": "להוסיף דף פתרון והוראות למנחה",
    "scytale.phone": "📱 במשחק בטלפון: רצועה על מקל במסך",
    "scytale.phoneHint": "בתחנה הזאת במשחק בטלפון מופיעים מקל ורצועה: בוחרים את עובי המקל ומסובבים אותו כדי לקרוא, במקום הדפים להדפסה. בלי הסימון, גם הטלפון מראה את הדפים ואת הרצועה גוזרים ומלפפים על מקל אמיתי.",
    "scytale.paper": "גודל נייר",
    "scytale.seed": "סידור #",
    "scytale.summary": ({ perTurn, turns, length, pieces }) =>
      `${perTurn} אותיות בכל סיבוב, ${turns} סיבובים. אורך הרצועה ${Math.round(length / 10)} ס"מ (${pieces} חלקים להדבקה).`,
    "scytale.tolerance": ({ min, max }) => `המסר ייקרא על מקל בקוטר ${min}–${max} מ"מ.`,
    "scytale.printTip":
      "גוזרים את החלקים לאורך הקווים ומדביקים אותם בסדר המספרים, קצה לקצה, בלי חפיפה. קנה מידה 100% בהדפסה.",
    "scytale.pageStrip": ({ n, total }) => `רצועה, דף ${n} מתוך ${total}`,
    "scytale.pageRod": "תבנית לגליל",
    "scytale.pageKey": "פתרון למנחה",

    "scytale.sheet.start": "התחלה",
    "scytale.sheet.piece": ({ n }) => `חלק ${n}`,
    "scytale.sheet.joinNext": ({ n }) => `להדביק לחלק ${n}`,
    "scytale.sheet.rodTitle": ({ d }) => `גליל בקוטר ${d} מ"מ`,
    "scytale.sheet.rodHow":
      "גוזרים, מגלגלים לגליל ומדביקים את הלשונית מתחת לקצה השני. כדאי להדפיס על בריסטול.",
    "scytale.sheet.glue": "הדבקה",
    "scytale.sheet.keyTitle": "סקיטלה – פתרון",
    "scytale.sheet.message": "המסר:",
    "scytale.sheet.specs": ({ d, min, max, w, perTurn, turns }) =>
      `מקל בקוטר ${d} מ"מ (עובד בין ${min} ל-${max} מ"מ). רצועה ברוחב ${w} מ"מ, ${perTurn} אותיות בכל סיבוב, ${turns} סיבובים.`,
    "scytale.sheet.how":
      "איך כורכים: מחזיקים את המקל לרוחב. מניחים את תחילת הרצועה על הקצה הימני של המקל, כשהאותיות זקופות מול העיניים. כורכים את הרצועה סביב המקל, כל סיבוב צמוד לקודם ומתקדם שמאלה, בלי רווחים ובלי חפיפה. אחר כך מסובבים את המקל וקוראים כל שורה מימין לשמאל.",
    "scytale.sheet.howLtr":
      "איך כורכים: מחזיקים את המקל לרוחב. מניחים את תחילת הרצועה על הקצה השמאלי של המקל, כשהאותיות זקופות מול העיניים. כורכים את הרצועה סביב המקל, כל סיבוב צמוד לקודם ומתקדם ימינה, בלי רווחים ובלי חפיפה. אחר כך מסובבים את המקל וקוראים כל שורה משמאל לימין.",
    "scytale.sheet.grid": "המסר על המקל (שורה = סיבוב של המקל, אותיות אפורות = השלמה):",

    "problem.bad-rod": "צריך קוטר מקל.",
    "problem.bad-strip": "צריך רוחב רצועה.",
    "problem.strip-too-wide": ({ maxW }) =>
      `הרצועה רחבה מדי למקל הזה. ברוחב כזה היא לא תיכרך כמו שצריך; כדאי עד ${maxW} מ"מ.`,
    "problem.font-wider-than-strip": "האותיות כמעט ברוחב הרצועה. כדאי רצועה רחבה יותר או אותיות קטנות יותר.",
    "problem.crowded": ({ maxPerTurn }) =>
      `יותר מדי אותיות בכל סיבוב, והן יעלו זו על זו. אפשר עד ${maxPerTurn} בגודל האות הזה.`,
    "problem.one-turn": "כל המסר נכנס בסיבוב אחד, אז הרצועה תיקרא גם בלי מקל. כדאי מסר ארוך יותר או פחות אותיות בסיבוב.",
    "problem.tight-tolerance": ({ tolerance }) =>
      `המקל חייב להיות מדויק מאוד (±${tolerance.toFixed(1)} מ"מ). כדאי מסר קצר יותר, יותר אותיות בסיבוב, או להדפיס את תבנית הגליל.`,
    "problem.many-fillers": ({ fillers }) => `נוספו ${fillers} אותיות השלמה. כדאי לשנות את מספר האותיות בסיבוב.`,
    "problem.rod-too-big": "הגליל לא נכנס בדף. צריך מקל אמיתי או דף גדול יותר.",
    "problem.rod-too-short": "הגליל קצר מהרצועה הכרוכה. כדאי להדביק שני גלילים או להשתמש במקל אמיתי.",
  },
  en: {
    "scytale.title": "Scytale strip",
    "scytale.intro":
      "A paper strip of letters that look jumbled. Wound tightly around a stick of the right thickness, the message appears in rows along the stick.",
    "scytale.message": "Message",
    "scytale.rodD": "Stick diameter (mm)",
    "scytale.rodHint": "Measure the stick, pipe or bottle that will be the key",
    "scytale.stripW": "Strip width (mm)",
    "scytale.font": "Letter size (pt)",
    "scytale.perTurn": "Letters per turn",
    "scytale.auto": "auto",
    "scytale.filler": "Filling the last row",
    "scytale.fillerRandom": "Random letters",
    "scytale.fillerDots": "Dots",
    "scytale.keepSpaces": "Keep spaces between words",
    "scytale.markStart": "Mark the start of the strip",
    "scytale.rodTemplate": "Add a template for a paper tube of the right diameter",
    "scytale.answerKey": "Add an answer key with instructions for the game master",
    "scytale.phone": "📱 In the phone game: a strip on a rod on the screen",
    "scytale.phoneHint": "This station in the phone game shows a rod and a strip: choose the rod's thickness and turn it to read, instead of the pages to print. Without it, the phone shows the pages too, and the strip is cut out and wound on a real rod.",
    "scytale.paper": "Paper size",
    "scytale.seed": "Arrangement #",
    "scytale.summary": ({ perTurn, turns, length, pieces }) =>
      `${perTurn} letters per turn, ${turns} turns. Strip length ${Math.round(length / 10)} cm (${pieces} pieces to join).`,
    "scytale.tolerance": ({ min, max }) => `The message reads on a stick ${min}–${max} mm across.`,
    "scytale.printTip":
      "Cut the pieces along the lines and tape them end to end in number order, without overlapping. Print at 100% scale.",
    "scytale.pageStrip": ({ n, total }) => `Strip, page ${n} of ${total}`,
    "scytale.pageRod": "Tube template",
    "scytale.pageKey": "Answer key",

    "scytale.sheet.start": "START",
    "scytale.sheet.piece": ({ n }) => `piece ${n}`,
    "scytale.sheet.joinNext": ({ n }) => `join to piece ${n}`,
    "scytale.sheet.rodTitle": ({ d }) => `Tube ${d} mm across`,
    "scytale.sheet.rodHow": "Cut out, roll into a tube and glue the tab under the other edge. Card stock works best.",
    "scytale.sheet.glue": "glue",
    "scytale.sheet.keyTitle": "Scytale – answer key",
    "scytale.sheet.message": "Message:",
    "scytale.sheet.specs": ({ d, min, max, w, perTurn, turns }) =>
      `Stick ${d} mm across (works from ${min} to ${max} mm). Strip ${w} mm wide, ${perTurn} letters per turn, ${turns} turns.`,
    "scytale.sheet.how":
      "How to wind: hold the stick level. Put the start of the strip on the stick's right end, letters upright and facing you. Wind the strip around the stick, each turn tight against the last and moving left, with no gaps or overlaps. Then turn the stick and read each row from right to left.",
    "scytale.sheet.howLtr":
      "How to wind: hold the stick level. Put the start of the strip on the stick's left end, letters upright and facing you. Wind the strip around the stick, each turn tight against the last and moving right, with no gaps or overlaps. Then turn the stick and read each row from left to right.",
    "scytale.sheet.grid": "The message on the stick (one line per row around the stick, grey = filler):",

    "problem.bad-rod": "Enter the stick's diameter.",
    "problem.bad-strip": "Enter the strip width.",
    "problem.strip-too-wide": ({ maxW }) =>
      `The strip is too wide for this stick and won't wind properly; use up to ${maxW} mm.`,
    "problem.font-wider-than-strip": "The letters are almost as wide as the strip. Use a wider strip or smaller letters.",
    "problem.crowded": ({ maxPerTurn }) =>
      `Too many letters per turn; they will overlap. At this letter size the most is ${maxPerTurn}.`,
    "problem.one-turn": "The whole message fits in one turn, so the strip reads without a stick. Use a longer message or fewer letters per turn.",
    "problem.tight-tolerance": ({ tolerance }) =>
      `The stick must be very exact (±${tolerance.toFixed(1)} mm). Use a shorter message, more letters per turn, or print the tube template.`,
    "problem.many-fillers": ({ fillers }) => `${fillers} filler letters were added. Try a different number of letters per turn.`,
    "problem.rod-too-big": "The tube doesn't fit on the page. Use a real stick or a larger page.",
    "problem.rod-too-short": "The tube is shorter than the wound strip. Join two tubes or use a real stick.",
  },
  es: {
    "scytale.title": "Tira de escítala",
    "scytale.intro":
      "Una tira de papel con letras que parecen revueltas. Enrollada bien ceñida en un palo del grosor justo, el mensaje aparece en filas a lo largo del palo.",
    "scytale.message": "Mensaje",
    "scytale.rodD": "Diámetro del palo (mm)",
    "scytale.rodHint": "Mide el palo, tubo o botella que será la clave",
    "scytale.stripW": "Ancho de la tira (mm)",
    "scytale.font": "Tamaño de letra (pt)",
    "scytale.perTurn": "Letras por vuelta",
    "scytale.auto": "auto",
    "scytale.filler": "Relleno de la última fila",
    "scytale.fillerRandom": "Letras al azar",
    "scytale.fillerDots": "Puntos",
    "scytale.keepSpaces": "Mantener los espacios entre palabras",
    "scytale.markStart": "Marcar el inicio de la tira",
    "scytale.rodTemplate": "Añadir una plantilla para un tubo de papel del diámetro justo",
    "scytale.answerKey": "Añadir una hoja de soluciones con instrucciones para quien dirige",
    "scytale.phone": "📱 En el juego del móvil: una tira en un palo en la pantalla",
    "scytale.phoneHint": "Esta estación del juego del móvil muestra un palo y una tira: se elige el grosor del palo y se gira para leer, en lugar de las hojas para imprimir. Sin esta opción, el móvil muestra también las hojas, y la tira se recorta y se enrolla en un palo de verdad.",
    "scytale.paper": "Tamaño de papel",
    "scytale.seed": "Disposición n.º",
    "scytale.summary": ({ perTurn, turns, length, pieces }) =>
      `${perTurn} ${perTurn === 1 ? "letra" : "letras"} por vuelta, ${turns} ${turns === 1 ? "vuelta" : "vueltas"}. Largo de la tira: ${Math.round(length / 10)} cm (${pieces} ${pieces === 1 ? "trozo" : "trozos"} para unir).`,
    "scytale.tolerance": ({ min, max }) => `El mensaje se lee en un palo de ${String(min).replace(".", ",")} a ${String(max).replace(".", ",")} mm de diámetro.`,
    "scytale.printTip":
      "Recorta los trozos por las líneas y pégalos con celo uno tras otro por orden de número, sin solaparlos. Imprime a escala 100 %.",
    "scytale.pageStrip": ({ n, total }) => `Tira, hoja ${n} de ${total}`,
    "scytale.pageRod": "Plantilla del tubo",
    "scytale.pageKey": "Soluciones",

    "scytale.sheet.start": "INICIO",
    "scytale.sheet.piece": ({ n }) => `trozo ${n}`,
    "scytale.sheet.joinNext": ({ n }) => `unir al trozo ${n}`,
    "scytale.sheet.rodTitle": ({ d }) => `Tubo de ${d} mm de diámetro`,
    "scytale.sheet.rodHow": "Recortad, enrollad en forma de tubo y pegad la pestaña bajo el otro borde. Mejor en cartulina.",
    "scytale.sheet.glue": "pegar",
    "scytale.sheet.keyTitle": "Escítala – soluciones",
    "scytale.sheet.message": "Mensaje:",
    "scytale.sheet.specs": ({ d, min, max, w, perTurn, turns }) =>
      `Palo de ${d} mm de diámetro (funciona de ${min} a ${max} mm). Tira de ${w} mm de ancho, ${perTurn} ${perTurn === 1 ? "letra" : "letras"} por vuelta, ${turns} ${turns === 1 ? "vuelta" : "vueltas"}.`,
    "scytale.sheet.how":
      "Cómo enrollar: sujetad el palo en horizontal. Poned el inicio de la tira en el extremo derecho del palo, con las letras derechas y hacia vosotros. Enrollad la tira alrededor del palo, cada vuelta pegada a la anterior y avanzando hacia la izquierda, sin huecos ni solapes. Luego girad el palo y leed cada fila de derecha a izquierda.",
    "scytale.sheet.howLtr":
      "Cómo enrollar: sujetad el palo en horizontal. Poned el inicio de la tira en el extremo izquierdo del palo, con las letras derechas y hacia vosotros. Enrollad la tira alrededor del palo, cada vuelta pegada a la anterior y avanzando hacia la derecha, sin huecos ni solapes. Luego girad el palo y leed cada fila de izquierda a derecha.",
    "scytale.sheet.grid": "El mensaje en el palo (una línea por cada fila alrededor del palo, en gris el relleno):",

    "problem.bad-rod": "Escribe el diámetro del palo.",
    "problem.bad-strip": "Escribe el ancho de la tira.",
    "problem.strip-too-wide": ({ maxW }) =>
      `La tira es demasiado ancha para este palo y no se enrollará bien; usa como mucho ${maxW} mm.`,
    "problem.font-wider-than-strip": "Las letras son casi tan anchas como la tira. Usa una tira más ancha o letras más pequeñas.",
    "problem.crowded": ({ maxPerTurn }) =>
      `Demasiadas letras por vuelta; se solaparán. Con este tamaño de letra el máximo es ${maxPerTurn}.`,
    "problem.one-turn": "Todo el mensaje cabe en una vuelta, así que la tira se lee sin palo. Usa un mensaje más largo o menos letras por vuelta.",
    "problem.tight-tolerance": ({ tolerance }) =>
      `El palo tiene que ser muy exacto (±${tolerance.toFixed(1).replace(".", ",")} mm). Usa un mensaje más corto, más letras por vuelta o imprime la plantilla del tubo.`,
    "problem.many-fillers": ({ fillers }) => `Se han añadido ${fillers} ${fillers === 1 ? "letra" : "letras"} de relleno. Prueba con otro número de letras por vuelta.`,
    "problem.rod-too-big": "El tubo no cabe en la hoja. Usa un palo de verdad o una hoja más grande.",
    "problem.rod-too-short": "El tubo es más corto que la tira enrollada. Une dos tubos o usa un palo de verdad.",
  },
});
