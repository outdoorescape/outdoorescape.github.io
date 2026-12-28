import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CHALLENGES } from "./challenges.js";

const THUMBS = path.resolve(__dirname, "../public/thumbs");

describe("challenge thumbnails", () => {
  it("has a picture of every challenge's page in both languages, unless it starts with none", () => {
    for (const c of CHALLENGES.filter((x) => x.component))
      for (const lang of ["he", "en", "es"]) {
        const there = fs.existsSync(path.join(THUMBS, lang, `${c.id}.webp`));
        expect(there, `${lang}/${c.id}.webp`).toBe(c.thumb !== false);
      }
  });
});
