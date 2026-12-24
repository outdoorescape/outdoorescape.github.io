import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CHALLENGES } from "../challenges.js";
import { pageOf } from "./stationPage.js";

const SRC = path.resolve(__dirname, "..");
// Each challenge's tool file, from its entry in challenges.js.
const files = new Map(
  [...fs.readFileSync(path.join(SRC, "challenges.js"), "utf8").matchAll(/id: "([^"]+)"[\s\S]*?import\("\.\/(tools\/[^"]+\.vue)"\)/g)].map((m) => [m[1], m[2]]),
);

describe("a station's printed page", () => {
  it("starts at the size its editor starts at, for every challenge", () => {
    for (const c of CHALLENGES) {
      const src = fs.readFileSync(path.join(SRC, files.get(c.id)), "utf8");
      const use = /usePageSize\(([^;]*)\);/.exec(src)[1];
      if (use.includes("geo.value")) {
        expect(c.page, c.id).toBeUndefined();
        continue;
      }
      const fixed = /^\(\) => "([A-Z0-9]+)"/.exec(use);
      // What the editor starts with, in its own file or in the tool's defaults.js.
      const own = path.join(SRC, path.dirname(files.get(c.id)), "defaults.js");
      const defaults = /from "\.\/defaults\.js"/.test(src) ? fs.readFileSync(own, "utf8") : src;
      const paper = fixed ? fixed[1] : /paper: "([A-Z0-9]+)"/.exec(defaults)[1];
      const turns = use.includes("s.landscape");
      const landscape = use.includes(", () => true") || (turns && /landscape: true/.test(defaults));
      expect(c.page, c.id).toEqual({ paper, ...(landscape ? { landscape } : {}), ...(turns ? { turns } : {}), ...(fixed ? { fixed: true } : {}) });
    }
  });

  it("follows the editor's settings where it has them", () => {
    expect(pageOf("bulls")).toEqual({ paper: "A6", landscape: true });
    expect(pageOf("bulls", { paper: "A5", landscape: false })).toEqual({ paper: "A5", landscape: false });
    expect(pageOf("word-search", { paper: "A5", landscape: true })).toEqual({ paper: "A5", landscape: false });
    expect(pageOf("slider")).toEqual({ paper: "A4", landscape: true });
    expect(pageOf("riddle-cards", { paper: "A4" })).toEqual({ paper: "A6", landscape: true });
    expect(pageOf("pagegrille")).toBeNull();
    expect(pageOf("no-such")).toBeNull();
  });
});
