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

const ENGLISH_SAMPLE = {
  title: "Timna Valley",
  cover: [
    "Timna Valley is a wide desert basin in the southern Arava, about twenty-five kilometres north of Eilat. It covers some 61 square kilometres and is ringed by high sandstone cliffs in the shape of a horseshoe, with Mount Timna rising from its centre.",
    "The valley is one of the oldest copper mining sites in the world. Mining reached its peak in the 14th and 13th centuries BCE, under the New Kingdom of ancient Egypt, when thousands of shafts and tunnels were dug and smelting furnaces burned in the open desert.",
    "Today the valley is home to Timna Park, with famous natural and archaeological sites such as Solomon's Pillars, the Mushroom rock, the Arches and the shrine of the Egyptian goddess Hathor. Visitors can also hike, cycle, climb the sandstone walls and walk around an artificial lake.",
    "The climate is extreme: summer days are hot and dry, and winter nights are cool. Sparse plants grow along the dry stream beds, including acacia trees and white broom bushes, which shelter ibex, rock hyraxes, reptiles and birds of prey.",
  ].join("\n\n"),
  secret: "The key is under the mushroom",
};

/** Default settings, with sample text in the interface language. */
export function defaultsFor(lang) {
  return lang === "he" ? { ...DEFAULTS } : { ...DEFAULTS, ...ENGLISH_SAMPLE };
}
