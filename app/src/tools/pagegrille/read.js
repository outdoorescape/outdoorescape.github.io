// Reading the straightened page letter by letter, with where each letter
// sits, in the browser (Tesseract.js, as the book cipher reads its pages).
// The photo stays on this computer.

/**
 * The page's symbols: [{ t, x, y, w, h (mm), line, c }], from a canvas of
 * the straightened page at pxPerMm pixels a millimetre. onProgress(0..1).
 * lang: the page's language ("he", "en" or "es"), for the letters to expect
 * (Spanish brings its accents and Ñ).
 */
export const OCR_LANGS = { he: ["heb", "eng"], en: ["heb", "eng"], es: ["spa", "eng"] };

export async function readSymbols(canvas, pxPerMm, onProgress, lang = "he") {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(OCR_LANGS[lang] || OCR_LANGS.he, 1, {
    logger: (m) => {
      if (m.status === "recognizing text") onProgress?.(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(canvas, {}, { blocks: true });
    const out = [];
    let line = 0;
    const r = (v) => Math.round((v / pxPerMm) * 10) / 10;
    for (const block of data.blocks || []) {
      for (const para of block.paragraphs || []) {
        for (const ln of para.lines || []) {
          for (const word of ln.words || []) {
            for (const sym of word.symbols || []) {
              const b = sym.bbox;
              out.push({ t: sym.text, x: r(b.x0), y: r(b.y0), w: r(b.x1 - b.x0), h: r(b.y1 - b.y0), line, c: Math.round(sym.confidence) });
            }
          }
          line++;
        }
      }
    }
    return out;
  } finally {
    await worker.terminate();
  }
}
