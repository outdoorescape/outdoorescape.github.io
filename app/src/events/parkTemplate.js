// The studio's showcase: a small park game that uses what the studio can do.
// Guidebook questions, a league table split over cards hung in three places,
// chess boards each on its own card, a bulls and cows safe whose clues are
// split over two cards, and a finale opened with a real key found in the safe.
// Its game page uses every field: an opening line, a link on words, a
// checklist and a timeline. A made-up game: its answers may be public.

export function parkTemplate(lang) {
  const [he, es] = [lang === "he", lang === "es"];
  return {
    name: he ? "אחר צהריים בפארק: כל מה שהסטודיו יודע" : es ? "Una tarde en el parque: todo lo que sabe hacer el estudio" : "An afternoon in the park: all the studio can do",
    theme: "north",
    placeNotes: true,
    play: he
      ? { intro: "ארבע קופסאות נעולות ותיבת אוצר אחת. כל חידה שנפתרת נותנת את הקוד לקופסה הבאה.", finale: "פתחתם את כל הקופסאות! לכו לשולחן הפיקניק ופתחו את תיבת האוצר. 🏆" }
      : es
        ? { intro: "Cuatro cajas cerradas y un cofre del tesoro. Cada acertijo que resolváis da el código de la caja siguiente.", finale: "¡Habéis abierto todas las cajas! Id a la mesa de pícnic y abrid el cofre del tesoro. 🏆" }
        : { intro: "Four locked boxes and one treasure chest. Every puzzle you solve gives the code to the next box.", finale: "You opened every box! Go to the picnic table and open the treasure chest. 🏆" },
    page: he
      ? {
          where: "outdoor",
          title: "אחר צהריים בפארק",
          badge: "משחק הדגמה · פארק שכונתי",
          lead: "משחק בריחה קטן לפארק ליד הבית: חידות כדורגל, שחמט ולוגיקה שפותחות ארבע קופסאות נעולות, אחת אחרי השנייה.\n\nהמשחק נבנה כולו בסטודיו, כדי להראות מה אפשר לעשות בו.",
          facts: "4 קופסאות נעולות\nגילאי 8 ומעלה\nשעה וחצי עד שעתיים",
          howSub: "הכרטיסים תלויים בפארק רק בזמן המשחק, ויורדים איתכם בסוף.",
          cards: "🎒 | קופסאות בתיק | מבוגר מלווה נושא תיק ובו 4 קופסאות נעולות. כל חידה פותחת את הקופסה הבאה.\n🃏 | כרטיסים מפוצלים | חלק מהחידות מחולקות בין כמה כרטיסים, ורק ביחד הם נותנים את התשובה.\n🗝️ | מפתח אמיתי | בקופסה האחרונה מחכה מפתח, והוא פותח את תיבת האוצר.",
          bring: "טוש מחיק לכרטיסים\nמים וכובע\nטלפון לבודק הקודים",
          safety: "ילדים צעירים משחקים עם מבוגר בטווח ראייה. לא מטפסים על גדרות ולא נכנסים לכביש. מספרי חירום ועזרה ראשונה: [מגן דוד אדום](https://www.mdais.org/).",
          links: "🧩 הסטודיו | https://outdoorescape.github.io/studio.html",
          prep: "להדפיס את כל הכרטיסים, לגזור ולנלן.\nלהדפיס את תוויות הקופסאות ולהדביק כל אחת על הקופסה שלה.\nלתלות את הכרטיסים במקומות שבדף, חצי שעה לפני שמתחילים.\nלשים בתיבת האוצר הפתעה קטנה.",
          timeline: "16:00 | שאלות הפתיחה בשער, קופסה 1\n16:20 | ליגת הפארק במגרש, קופסה 2\n16:45 | שחמט בפינת השולחנות, קופסה 3\n17:10 | הכספת ליד הנדנדות, קופסה 4\n17:30 | פתיחת תיבת האוצר",
          notes: "בסוף המשחק אוספים את כל הכרטיסים מהפארק.",
        }
      : es
        ? {
          where: "outdoor",
          title: "Una tarde en el parque",
          badge: "Juego de demostración · un parque del barrio",
          lead: "Un pequeño juego de escape para el parque de al lado: acertijos de fútbol, ajedrez y lógica que abren cuatro cajas cerradas, una tras otra.\n\nTodo el juego se ha hecho en el estudio, para mostrar lo que sabe hacer.",
          facts: "4 cajas cerradas\nA partir de 8 años\nDe hora y media a dos horas",
          howSub: "Las tarjetas solo están colgadas en el parque mientras jugáis, y se van con vosotros al final.",
          cards: "🎒 | Cajas en una mochila | Un adulto lleva una mochila con 4 cajas cerradas. Cada acertijo abre la caja siguiente.\n🃏 | Tarjetas divididas | Algunos acertijos están repartidos en varias tarjetas, y solo juntas dan la respuesta.\n🗝️ | Una llave de verdad | En la última caja espera una llave, y abre el cofre del tesoro.",
          bring: "Un rotulador de pizarra blanca para las tarjetas\nAgua y gorra\nUn móvil para comprobar los códigos",
          safety: "Los niños pequeños juegan con un adulto a la vista. Nada de trepar vallas ni de salir a la calzada. En caso de emergencia, llamad al 112.",
          links: "🧩 El estudio | https://outdoorescape.github.io/studio.html",
          prep: "Imprimir todas las tarjetas, recortarlas y plastificarlas.\nImprimir las etiquetas de las cajas y pegar cada una en su caja.\nColgar las tarjetas en los sitios de esta página, media hora antes de empezar.\nMeter una pequeña sorpresa en el cofre del tesoro.",
          timeline: "16:00 | Preguntas de entrada en la puerta del parque, caja 1\n16:20 | La liga del parque en el campo, caja 2\n16:45 | Ajedrez en las mesas, caja 3\n17:10 | La caja fuerte junto a los columpios, caja 4\n17:30 | Abrir el cofre del tesoro",
          notes: "Al terminar el juego, recoged todas las tarjetas del parque.",
        }
      : {
          where: "outdoor",
          title: "An afternoon in the park",
          badge: "Demo game · a local park",
          lead: "A small escape game for the park round the corner: football, chess and logic puzzles that open four locked boxes, one after the other.\n\nThe whole game was built in the studio, to show what it can do.",
          facts: "4 locked boxes\nAges 8 and up\nAn hour and a half to two hours",
          howSub: "The cards hang in the park only while you play, and leave with you at the end.",
          cards: "🎒 | Boxes in a bag | A grown-up carries a bag with 4 locked boxes. Each puzzle opens the next box.\n🃏 | Split cards | Some puzzles are split over several cards, and only together do they give the answer.\n🗝️ | A real key | A key waits in the last box, and it opens the treasure chest.",
          bring: "A whiteboard pen for the cards\nWater and a hat\nA phone for the code tester",
          safety: "Young children play with a grown-up in sight. No climbing fences and no going into the road. For emergencies and first aid: [Magen David Adom](https://www.mdais.org/).",
          links: "🧩 The studio | https://outdoorescape.github.io/studio.html",
          prep: "Print every card, cut and laminate.\nPrint the box labels and stick each on its box.\nHang the cards at the places on this page, half an hour before you start.\nPut a small surprise in the treasure chest.",
          timeline: "16:00 | Opening questions at the gate, box 1\n16:20 | The park league at the pitch, box 2\n16:45 | Chess at the tables, box 3\n17:10 | The safe by the swings, box 4\n17:30 | Open the treasure chest",
          notes: "When the game ends, collect every card from the park.",
        },
    stations: [
      {
        type: "guidebook",
        settings: he
          ? { book: "", heading: "שאלות הפתיחה", mode: "first", questions: "יום המנוחה בשבוע | שבת\nמה שותים כשצמאים? | מים\nכמה ימים יש בשבוע? | שבע", word: "שמש", final: "כמה ימים לוקח לכדור הארץ להקיף את ה_____ פעם אחת?", message: "365", outro: "הזינו את שלוש הספרות במנעול של קופסה 1!", showBlanks: true, answerKey: true, paper: "A5", landscape: true }
          : es
            ? { book: "", heading: "Preguntas de entrada", mode: "first", questions: "El día después del viernes | Sábado\nEl número después del siete | Ocho\nLo que da la vaca para beber | Leche", word: "SOL", final: "¿Cuántos días tarda la Tierra en dar una vuelta alrededor del _____?", message: "365", outro: "¡Introducid las tres cifras en el candado de la caja 1!", showBlanks: true, answerKey: true, paper: "A5", landscape: true }
            : { book: "", heading: "Opening questions", mode: "first", questions: "The day after Saturday | Sunday\nThe opposite of down | Up\nThe number after eight | Nine", word: "SUN", final: "How many days does the Earth take to go once around the _____?", message: "365", outro: "Enter the three digits on box 1's lock!", showBlanks: true, answerKey: true, paper: "A5", landscape: true },
        fields: he
          ? { icon: "📖", title: "שאלות הפתיחה", location: "שער הפארק", teaser: "שלוש שאלות קלות מאייתות מילה, והמילה מובילה לשאלה האחרונה.", answer: "365", code: "365", lockType: "digits", lockDigits: "3", opens: "קופסה 1", hints: "האות הראשונה של כל תשובה, לפי הסדר\nהמילה היא משהו שזורח בבוקר", gmNotes: "התשובות: שבת, מים, שבע ← שמש. השאלה האחרונה: 365 ימים.", cardPlaces: "על השלט בשער הפארק" }
          : es
            ? { icon: "📖", title: "Preguntas de entrada", location: "La entrada del parque", teaser: "Tres preguntas fáciles forman una palabra, y la palabra lleva a la última pregunta.", answer: "365", code: "365", lockType: "digits", lockDigits: "3", opens: "Caja 1", hints: "La primera letra de cada respuesta, en orden\nLa palabra es algo que sale por la mañana", gmNotes: "Las respuestas: Sábado, Ocho, Leche → SOL. La última pregunta: 365 días.", cardPlaces: "En el cartel de la entrada del parque" }
            : { icon: "📖", title: "Opening questions", location: "The park gate", teaser: "Three easy questions spell a word, and the word leads to the last question.", answer: "365", code: "365", lockType: "digits", lockDigits: "3", opens: "Box 1", hints: "The first letter of each answer, in order\nThe word is something that rises in the morning", gmNotes: "The answers: Sunday, Up, Nine → SUN. The last question: 365 days.", cardPlaces: "On the sign at the park gate" },
      },
      {
        type: "football",
        settings: { message: "2130", teams: 3, names: he ? ["אריות", "נשרים", "דולפינים"] : es ? ["Leones", "Águilas", "Delfines"] : ["Lions", "Eagles", "Dolphins"], columns: "points", layout: "rows", answerKey: true, paper: "A6", landscape: true, seed: 1 },
        fields: he
          ? { icon: "⚽", title: "ליגת הפארק", location: "מגרש הכדורגל", teaser: "טבלת ליגה קטועה: כל שורה תלויה במקום אחר, ומהשורות משחזרים את התוצאות.", answer: "2130", code: "2130", lockType: "digits", lockDigits: "4", opens: "קופסה 2", hints: "התחילו מהקבוצה עם הכי מעט נקודות\nניצחון שווה 3 נקודות, תיקו נקודה אחת", gmNotes: "כל קבוצה מקבלת כרטיס משלה. אפשר לתלות אותם בשלוש פינות המגרש.", cardPlaces: "השער הצפוני\nהספסל של המאמנים\nהשער הדרומי" }
          : es
            ? { icon: "⚽", title: "La liga del parque", location: "El campo de fútbol", teaser: "Una clasificación rota: cada fila cuelga en un sitio distinto, y con las filas se reconstruyen los resultados.", answer: "2130", code: "2130", lockType: "digits", lockDigits: "4", opens: "Caja 2", hints: "Empezad por el equipo con menos puntos\nUna victoria vale 3 puntos y un empate, 1", gmNotes: "Cada equipo tiene su propia tarjeta. Cuélgalas en tres esquinas del campo.", cardPlaces: "La portería norte\nEl banquillo\nLa portería sur" }
            : { icon: "⚽", title: "The park league", location: "The football pitch", teaser: "A torn league table: each row hangs somewhere else, and the rows give back the results.", answer: "2130", code: "2130", lockType: "digits", lockDigits: "4", opens: "Box 2", hints: "Start with the team with the fewest points\nA win is worth 3 points, a draw 1", gmNotes: "Each team gets a card of its own. Hang them at three corners of the pitch.", cardPlaces: "The north goal\nThe coaches' bench\nThe south goal" },
      },
      {
        type: "chess",
        settings: { message: "435", by: "rank", level: "easy", layout: "pages", custom: {}, answerKey: true, paper: "A6", landscape: true, seed: 1 },
        fields: he
          ? { icon: "♟️", title: "שחמט בגן", location: "פינת השולחנות", teaser: "שלושה לוחות של מט במהלך אחד, כל אחד על שולחן אחר.", answer: "435", code: "435", lockType: "digits", lockDigits: "3", opens: "קופסה 3", hints: "חפשו מהלך שהמלך השחור לא יכול לברוח ממנו\nהספרה היא מספר השורה שאליה מגיע הכלי", cardPlaces: "שולחן 1, ליד הברזייה\nשולחן 2, בצל העץ\nשולחן 3, ליד הנדנדות" }
          : es
            ? { icon: "♟️", title: "Ajedrez en el parque", location: "Las mesas de pícnic", teaser: "Tres tableros de mate en uno, cada uno en una mesa distinta.", answer: "435", code: "435", lockType: "digits", lockDigits: "3", opens: "Caja 3", hints: "Buscad una jugada de la que el rey negro no pueda escapar\nLa cifra es la fila a la que llega la pieza", cardPlaces: "Mesa 1, junto a la fuente\nMesa 2, a la sombra del árbol\nMesa 3, junto a los columpios" }
            : { icon: "♟️", title: "Chess in the park", location: "The picnic tables", teaser: "Three mate-in-one boards, each on a different table.", answer: "435", code: "435", lockType: "digits", lockDigits: "3", opens: "Box 3", hints: "Look for a move the black king can't escape\nThe digit is the rank the piece lands on", cardPlaces: "Table 1, by the water fountain\nTable 2, in the tree's shade\nTable 3, by the swings" },
      },
      {
        type: "bulls",
        settings: { message: "5281", source: "made", own: "", level: "medium", style: "pegs", cards: 2, heading: he ? "הכספת" : es ? "La caja fuerte" : "The safe", answerKey: true, paper: "A6", landscape: true, seed: 1 },
        fields: he
          ? { icon: "🔐", title: "הכספת", location: "ליד הנדנדות", teaser: "חידת בול־פגיעה מפוצלת לשני כרטיסים: רק ביחד יודעים מה הקוד.", answer: "5281", code: "5281", lockType: "digits", lockDigits: "4", opens: "קופסה 4: המפתח והסיום", hints: "התחילו מהניסיון שבו אף ספרה אינה נכונה\nספרה שלא במקומה בשני ניסיונות: איפה עוד היא יכולה להיות?", gmNotes: "שני הכרטיסים צריכים להגיע לאותה קבוצה, אחרת אי אפשר לפתור.", cardPlaces: "מתחת לנדנדה הגבוהה\nעל הגדר שמאחורי הנדנדות" }
          : es
            ? { icon: "🔐", title: "La caja fuerte", location: "Junto a los columpios", teaser: "Un acertijo de muertos y heridos dividido en dos tarjetas: solo juntas dicen el código.", answer: "5281", code: "5281", lockType: "digits", lockDigits: "4", opens: "Caja 4: la llave y el final", hints: "Empezad por el intento en el que ninguna cifra es correcta\nUna cifra fuera de su sitio en dos intentos: ¿dónde más puede estar?", gmNotes: "Las dos tarjetas tienen que llegar al mismo equipo; si no, no se puede resolver.", cardPlaces: "Debajo del columpio alto\nEn la valla de detrás de los columpios" }
            : { icon: "🔐", title: "The safe", location: "By the swings", teaser: "A bulls and cows puzzle split over two cards: only together do they tell the code.", answer: "5281", code: "5281", lockType: "digits", lockDigits: "4", opens: "Box 4: the key and the finale", hints: "Start with the try in which no digit is right\nA digit in the wrong place in two tries: where else can it be?", gmNotes: "Both cards must reach the same team, or it can't be solved.", cardPlaces: "Under the tall swing\nOn the fence behind the swings" },
      },
      {
        type: "note",
        settings: he
          ? { icon: "🏆", heading: "מצאתם את האוצר!", text: "כל הכבוד! פתרתם את כל החידות של הפארק.\n\nקחו את **המפתח** מהקופסה, לכו אל **שולחן הפיקניק** ופתחו את תיבת האוצר.", message: "", paper: "A5", landscape: true }
          : es
            ? { icon: "🏆", heading: "¡Habéis encontrado el tesoro!", text: "¡Muy bien! Habéis resuelto todos los acertijos del parque.\n\nCoged **la llave** de la caja, id a **la mesa de pícnic** y abrid el cofre del tesoro.", message: "", paper: "A5", landscape: true }
            : { icon: "🏆", heading: "You found the treasure!", text: "Well done! You've solved every puzzle in the park.\n\nTake **the key** from the box, go to **the picnic table** and open the treasure chest.", message: "", paper: "A5", landscape: true },
        // The key waits in the safe (station 4).
        keyFrom: 3,
        fields: he
          ? { icon: "🏆", title: "האוצר", location: "שולחן הפיקניק", teaser: "המפתח מהקופסה האחרונה פותח את תיבת האוצר.", lockType: "key", opens: "תיבת האוצר", cardPlaces: "בתוך קופסה 4, עם המפתח" }
          : es
            ? { icon: "🏆", title: "El tesoro", location: "La mesa de pícnic", teaser: "La llave de la última caja abre el cofre del tesoro.", lockType: "key", opens: "El cofre del tesoro", cardPlaces: "Dentro de la caja 4, con la llave" }
            : { icon: "🏆", title: "The treasure", location: "The picnic table", teaser: "The key from the last box opens the treasure chest.", lockType: "key", opens: "The treasure chest", cardPlaces: "Inside box 4, with the key" },
      },
    ],
  };
}
