// A phrase to retype before deleting: three words joined by hyphens, picked
// at random so it can't be typed from memory.

const WORDS = {
  he: ["מדבר", "סלע", "מעיין", "שביל", "מפה", "צופן", "מנעול", "מפתח", "תיבה", "מצפן", "גבעה", "נחל", "ענן", "כוכב", "שקיעה", "חול", "אבן", "עץ", "ציפור", "פנס"],
  en: ["desert", "canyon", "spring", "trail", "map", "cipher", "lock", "key", "chest", "compass", "ridge", "river", "cloud", "star", "sunset", "sand", "stone", "acacia", "falcon", "lantern"],
  // No accents or ñ, so the phrase is easy to type on any keyboard.
  es: ["desierto", "barranco", "fuente", "sendero", "mapa", "cifra", "candado", "llave", "cofre", "roca", "colina", "arroyo", "nube", "estrella", "ocaso", "arena", "piedra", "acacia", "cuervo", "linterna"],
};

export function deletePhrase(lang = "en", random = Math.random) {
  const pool = [...(WORDS[lang] || WORDS.en)];
  const picked = [];
  for (let i = 0; i < 3; i++) picked.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return picked.join("-");
}

/** Typed right? Spaces around it and letter case don't matter. */
export const phraseMatches = (typed, phrase) => String(typed || "").trim().toLowerCase() === phrase.toLowerCase();
