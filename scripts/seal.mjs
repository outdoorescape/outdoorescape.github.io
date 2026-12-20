// Seal an organisers' page: encrypt it with a passphrase so the public site
// (and its public repository) only ever hold the encrypted copy.
//
//   SEAL_PASS='the passphrase' node scripts/seal.mjs private/timna-parents.src.html app/public/games/timna-parents.html "Title"
//
// The page opens in the browser after the passphrase is typed (AES-GCM, key
// from PBKDF2-SHA256). Keep the source file outside the repository (private/).
// The studio's game-page builder seals pages the same way (app/src/events/seal.js).
import { readFileSync, writeFileSync } from "node:fs";
import { sealedPage } from "../app/src/events/seal.js";

const [, , src, out, title = "Organisers"] = process.argv;
const pass = process.env.SEAL_PASS;
if (!src || !out || !pass) {
  console.error("usage: SEAL_PASS=... node scripts/seal.mjs <source.html> <out.html> [title]");
  process.exit(1);
}

writeFileSync(out, await sealedPage(readFileSync(src, "utf8"), pass, title));
console.log(`sealed ${src} → ${out}`);
