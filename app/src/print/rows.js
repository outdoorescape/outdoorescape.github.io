// A message typed on several lines (Enter) keeps its rows when it is coded:
// each word knows whether a new row starts at it, and the page leaves a
// little extra space there.

/** The message's words, each { text, br }: br when an Enter comes before it. */
export function messageWords(text) {
  const out = [];
  for (const line of String(text ?? "").trim().split(/\r?\n/)) {
    line
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w, i) => out.push({ text: w, br: i === 0 && out.length > 0 }));
  }
  return out;
}

/** Mark a coded word (an array) as starting a new row. Not enumerable: the word stays a plain list. */
export function markRow(word, br) {
  if (br) Object.defineProperty(word, "br", { value: true, enumerable: false, configurable: true });
  return word;
}

/** How many words start a new row: each adds one gap between rows. */
export const rowBreaks = (words) => words.filter((w) => w.br).length;

/** The words as text: a space between words, a new line where a row starts. */
export const joinRows = (words, textOf) => words.map((w, i) => (i && w.br ? "\n" : i ? " " : "") + textOf(w)).join("");
