// The letters of each language the studio writes in, for ciphers, mazes and
// puzzles that need a fixed alphabet. Spanish has its Ñ between N and O.
export const ALPHABETS = {
  he: "אבגדהוזחטיכלמנסעפצקרשת",
  en: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  es: "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ",
};

/** A language's letters, as a string (English for an unknown language). */
export const alphabetOf = (lang) => ALPHABETS[lang] || ALPHABETS.en;

/**
 * Latin text with its accents taken off, Ñ kept (it's a letter of its own in
 * Spanish): "Canción ÑANDÚ" → "Cancion ÑANDU". Hebrew and the rest pass as they are.
 */
export function foldAccents(text) {
  return String(text ?? "")
    .replace(/ñ/g, "\u0001")
    .replace(/Ñ/g, "\u0002")
    .normalize("NFD")
    .replace(/(\p{Script=Latin})[\u0300-\u036f]+/gu, "$1")
    .normalize("NFC")
    .replace(/\u0001/g, "ñ")
    .replace(/\u0002/g, "Ñ");
}
