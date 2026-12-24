import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { CHALLENGES } from "../challenges.js";
import { PHONE_CARDS, hasPhoneVersion, phoneCardOf } from "./phoneCards.js";
import { TOOL_DEFAULTS, withDefaults } from "./toolDefaults.js";
import { scytaleOf } from "../play/phonePuzzles.js";
import { wheelOf } from "../play/gamelink.js";

// Cards that stay on paper with what they start with, and why.
const PAPER_AT_FIRST = {
  "book-cipher": "it counts by printed line",
  "route-map": "the route has no points yet",
  nonogram: "its picture is drawn with the browser's fonts",
};

describe("what each phone challenge starts with", () => {
  it("is known for every challenge the phone can play", () => {
    for (const c of CHALLENGES) if (hasPhoneVersion(c.id)) expect(TOOL_DEFAULTS[c.id], c.id).toBeTypeOf("function");
  });

  it("is what the challenge's editor starts with", () => {
    const here = new URL("./", import.meta.url);
    const reg = readFileSync(new URL("toolDefaults.js", here), "utf8");
    for (const make of Object.values(TOOL_DEFAULTS)) {
      const dir = reg.match(new RegExp(`import \\{ ${make.name} \\} from "\\./(.+?)/defaults\\.js"`))[1];
      const vue = readdirSync(new URL(`${dir}/`, here)).find((f) => f.endsWith("Tool.vue"));
      const src = readFileSync(new URL(`${dir}/${vue}`, here), "utf8");
      expect(src, dir).toMatch(new RegExp(`useToolSettings\\([^\\n]+,\\s*\\(\\)\\s*=>\\s*${make.name}\\(lang\\.value\\)\\)`));
    }
  });

  it("gives a phone card when only the phone was chosen", () => {
    for (const id of Object.keys(PHONE_CARDS)) {
      if (PAPER_AT_FIRST[id]) continue;
      for (const lang of ["he", "en"]) expect(phoneCardOf({ type: id }, withDefaults(id, { phone: true }, lang), lang), `${id} ${lang}`).not.toBeNull();
    }
  });

  it("lets the scytale and the wheel play on the phone when only chosen", () => {
    const of = (type) => (st) => withDefaults(type, { phone: true }, "he");
    expect(scytaleOf({ type: "scytale" }, of("scytale"))).not.toBeNull();
    expect(wheelOf({ type: "wheel" }, of("wheel"))).not.toBeNull();
  });

  it("stays under what was saved", () => {
    expect(withDefaults("note", { heading: "Mine", phone: true }, "en")).toMatchObject({ heading: "Mine", phone: true });
    expect(withDefaults("grille", { a: 1 })).toEqual({ a: 1 });
    expect(withDefaults("note", null, "he").phone).toBe(false);
  });
});
