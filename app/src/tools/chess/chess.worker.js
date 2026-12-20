// Finding a puzzle can take a second or two; here it doesn't freeze the page.
import { generateMate } from "./chess.js";

self.onmessage = (e) => {
  const { key, opts } = e.data;
  self.postMessage({ key, result: generateMate(opts) });
};
