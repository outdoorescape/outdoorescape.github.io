// Reading a photographed book page into text, in the browser (Tesseract.js).
// The photo stays on this computer; the recognition files for Hebrew and
// English (Spanish and English when the studio speaks Spanish) are downloaded
// the first time and then kept by the browser.

/** The recognition languages for the studio's language. */
export const ocrLanguages = (ui) => (ui === "es" ? ["spa", "eng"] : ["heb", "eng"]);

/** Text of the photo, line by line. onProgress(0..1) while recognizing. */
export async function readPhoto(file, onProgress, ui = "he") {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(ocrLanguages(ui), 1, {
    logger: (m) => {
      if (m.status === "recognizing text") onProgress?.(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(file);
    return data.text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .join("\n");
  } finally {
    await worker.terminate();
  }
}
