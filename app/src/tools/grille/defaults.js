export const DEFAULTS = {
  title: "בקעת תמנע",
  cover: [
    "בקעת תמנע היא בקעה רחבת ידיים באזור דרום הערבה, השוכנת כעשרים וחמישה קילומטרים מצפון לאילת ומשתרעת על פני כ-61 קילומטרים רבועים. הבקעה תחומה במצוקי סלע גבוהים בצורת פרסה, ובלבה מתנשא הר תמנע הבנוי סלעי יסוד מגמטיים ומטמורפיים.",
    "הבקעה נודעת כאחד מאתרי כריית הנחושת הקדומים בעולם, אשר פעילותו הגיעה לשיאה במאות ה-14 וה-13 לפנה״ס בימי הממלכה החדשה של מצרים העתיקה. למען הפקת המתכת נכרו באזור אלפי פירים ומכרות תת-קרקעיים.",
    "בשטח הבקעה שוכן פארק תמנע, הכולל אתרי טבע וארכאולוגיה מפורסמים ובהם עמודי שלמה, סלע הפטרייה, הקשתות ומקדש האלה המצרית חתחור. בנוסף מציע הפארק מסלולי הליכה, תצפיות נוף, אגם מלאכותי ואתרי טיפוס על קירות אבן החול.",
    "האקלים בבקעת תמנע הוא מדברי קיצוני, עם ימי קיץ חמים ויבשים ולילות קרירים בחורף. הצמחייה הדלילה מתרכזת לאורך ערוצי הנחלים וכוללת עצי שיטה ושיחי רותם, המהווים בית גידול ליעלים, שפני סלע וזוחלים.",
  ].join("\n\n"),
  secret: "המפתח מתחת לסלע הפטרייה",
  mode: "flow",
  paper: "A4",
  fontPt: "",
  windowStyle: "dashed",
  seed: 1,
  finals: true,
  caseFold: true,
  spread: true,
  answerKey: true,
  highlight: false,
  bold: false,
  source: null, // { title, lang }: the Wikipedia article the text is from
  credit: true, // print the source under the text
};

// The English and Spanish samples tell how the grille itself began: the
// page explains the very trick the players are about to use.
const ENGLISH_SAMPLE = {
  title: "The Cardan grille",
  cover: [
    "In 1550 the Italian mathematician Gerolamo Cardano described a simple way to hide a secret inside an ordinary letter. The writer took a sheet of stiff card and cut small windows in it, here and there, at places only the two friends knew.",
    "To send a message, the writer laid the card over a blank page and wrote the secret through the windows, one letter or one word in each. Then the card was lifted away, and the empty spaces between the letters were filled with an innocent text about the weather, the harvest or the family.",
    "Whoever opened the letter on the way saw only a dull page of news. But the friend who held the same card laid it over the page, corner to corner, and the hidden words appeared in the windows, in the right order, while the rest of the text vanished under the card.",
    "Diplomats and spies used the method for centuries. Its weakness is that the cover text often reads strangely around the windows, so a careful reader may guess that something is hidden. A good grille letter therefore needs a long, natural text, with the secret letters spread far apart.",
  ].join("\n\n"),
  secret: "The key is under the mushroom",
};

const SPANISH_SAMPLE = {
  title: "La rejilla de Cardano",
  cover: [
    "En 1550, el matemático italiano Gerolamo Cardano describió una forma sencilla de esconder un secreto dentro de una carta corriente. Quien escribía tomaba una cartulina rígida y recortaba en ella pequeñas ventanas, aquí y allá, en lugares que solo conocían los dos amigos.",
    "Para enviar un mensaje, colocaba la cartulina sobre una hoja en blanco y escribía el secreto a través de las ventanas, una letra o una palabra en cada una. Después retiraba la cartulina y llenaba los huecos entre las letras con un texto inocente sobre el tiempo, la cosecha o la familia.",
    "Quien abriera la carta por el camino solo veía una página aburrida de noticias. Pero el amigo que tenía una cartulina igual la colocaba sobre la hoja, esquina con esquina, y las palabras ocultas aparecían en las ventanas, en el orden correcto, mientras el resto del texto desaparecía bajo la cartulina.",
    "Diplomáticos y espías usaron el método durante siglos. Su punto débil es que el texto de cobertura suele sonar extraño alrededor de las ventanas, así que un lector atento puede sospechar que algo se esconde. Por eso, una buena carta con rejilla necesita un texto largo y natural, con las letras del secreto muy separadas.",
  ].join("\n\n"),
  secret: "La llave está bajo la seta",
};

const SAMPLES = { en: ENGLISH_SAMPLE, es: SPANISH_SAMPLE };

/** Default settings, with sample text in the interface language. */
export function defaultsFor(lang) {
  return lang === "he" ? { ...DEFAULTS } : { ...DEFAULTS, ...(SAMPLES[lang] || ENGLISH_SAMPLE) };
}
