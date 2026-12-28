// Stories for the start of a game, told mostly in pictures: a card for the
// players to look at (or hear read) before the first puzzle. The same words
// open the phone game, so it can read them aloud.

export const STORIES = [
  {
    id: "parrot",
    icon: "🦜",
    he: {
      title: "התוכי של הפיראטים",
      panels: [
        ["🦜", "התוכי של הפיראטים מצא אוצר."],
        ["🙈", "הוא החביא אותו, ואז שכח איפה!"],
        ["🗺️", "למזלו, הוא השאיר לעצמו רמזים."],
        ["🔍", "עזרו לו: פתרו כל רמז ולכו למקום הבא!"],
      ],
    },
    en: {
      title: "The pirates' parrot",
      panels: [
        ["🦜", "The pirates' parrot found a treasure."],
        ["🙈", "It hid it, then forgot where!"],
        ["🗺️", "Luckily, it left itself some clues."],
        ["🔍", "Help it: solve each clue and go to the next place!"],
      ],
    },
    es: {
      title: "El loro de los piratas",
      panels: [
        ["🦜", "El loro de los piratas ha encontrado un tesoro."],
        ["🙈", "Lo ha escondido... ¡y luego ha olvidado dónde!"],
        ["🗺️", "Por suerte, se ha dejado algunas pistas."],
        ["🔍", "¡Ayudadle: resolved cada pista e id al siguiente sitio!"],
      ],
    },
  },
  {
    id: "dragon",
    icon: "🐉",
    he: {
      title: "הדרקון הקטן",
      panels: [
        ["🐉", "דרקון קטן גר אצלנו בבית."],
        ["🥚", "הוא החביא את הביצה שלו כדי לשמור עליה."],
        ["😴", "ועכשיו הוא נרדם ולא זוכר איפה!"],
        ["🔍", "פתרו את החידות ומצאו את הביצה של הדרקון!"],
      ],
    },
    en: {
      title: "The little dragon",
      panels: [
        ["🐉", "A little dragon lives in our house."],
        ["🥚", "It hid its egg to keep it safe."],
        ["😴", "Now it has fallen asleep and can't remember where!"],
        ["🔍", "Solve the puzzles and find the dragon's egg!"],
      ],
    },
    es: {
      title: "El pequeño dragón",
      panels: [
        ["🐉", "Un pequeño dragón vive en nuestra casa."],
        ["🥚", "Escondió su huevo para protegerlo."],
        ["😴", "¡Y ahora se ha quedado dormido y no recuerda dónde!"],
        ["🔍", "¡Resolved los acertijos y encontrad el huevo del dragón!"],
      ],
    },
  },
  {
    id: "bunny",
    icon: "🐰",
    he: {
      title: "הארנב והגזרים",
      panels: [
        ["🐰", "ארנב שובב קפץ לביקור."],
        ["🥕", "הוא לקח את כל הממתקים והחביא אותם."],
        ["🐾", "בכל מקום שעבר בו, הוא השאיר חידה."],
        ["🔍", "עקבו אחרי החידות ומצאו את המטמון!"],
      ],
    },
    en: {
      title: "The cheeky bunny",
      panels: [
        ["🐰", "A cheeky bunny hopped in for a visit."],
        ["🥕", "It took all the sweets and hid them."],
        ["🐾", "Everywhere it went, it left a puzzle."],
        ["🔍", "Follow the puzzles and find the treasure!"],
      ],
    },
    es: {
      title: "El conejo travieso",
      panels: [
        ["🐰", "Un conejo travieso ha venido de visita."],
        ["🥕", "Se ha llevado todas las chuches y las ha escondido."],
        ["🐾", "En cada sitio por el que ha pasado, ha dejado un acertijo."],
        ["🔍", "¡Seguid los acertijos y encontrad el tesoro!"],
      ],
    },
  },
  {
    id: "space",
    icon: "👽",
    he: {
      title: "החייזר שנחת",
      panels: [
        ["🚀", "חללית קטנה נחתה ליד הבית."],
        ["👽", "החייזר שבה איבד את מפתח החללית!"],
        ["📡", "המחשב שלה שלח רמזים בשפה סודית."],
        ["🔍", "פענחו את הרמזים ועזרו לחייזר לחזור הביתה!"],
      ],
    },
    en: {
      title: "The alien who landed",
      panels: [
        ["🚀", "A little spaceship landed by the house."],
        ["👽", "Its alien lost the spaceship's key!"],
        ["📡", "Its computer sent clues in a secret language."],
        ["🔍", "Crack the clues and help the alien get home!"],
      ],
    },
    es: {
      title: "El extraterrestre que aterrizó",
      panels: [
        ["🚀", "Una pequeña nave espacial ha aterrizado junto a la casa."],
        ["👽", "¡Su extraterrestre ha perdido la llave de la nave!"],
        ["📡", "Su ordenador ha enviado pistas en un idioma secreto."],
        ["🔍", "¡Descifrad las pistas y ayudad al extraterrestre a volver a casa!"],
      ],
    },
  },
];

export const storyById = (id) => STORIES.find((s) => s.id === id) || null;

/** A story in a language: { id, icon, title, panels: [[emoji, line]] }, or null. */
export function storyIn(id, lang = "he") {
  const s = storyById(id);
  if (!s) return null;
  const L = s[lang] ? lang : "en";
  return { id: s.id, icon: s.icon, ...s[L] };
}

/** The story as one text, for the phone game's opening (read aloud there). */
export function storyText(id, lang = "he") {
  const s = storyIn(id, lang);
  return s ? s.panels.map(([, line]) => line).join(" ") : "";
}
