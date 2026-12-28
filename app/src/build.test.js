import { describe, expect, it } from "vitest";
import { buildInfo } from "./build.js";

describe("the deploy line", () => {
  const build = { sha: "1148F18AABBCCDDEEFF00112233445566778899", time: "2026-12-20T16:40:00Z" };
  it("gives the date, the short commit and its link", () => {
    const en = buildInfo("en", build);
    expect(en.label).toMatch(/^Last deployed .*2026/);
    expect(en.sha).toBe("1148f18");
    expect(en.url).toBe("https://github.com/outdoorescape/outdoorescape.github.io/commit/1148f18aabbccddeeff00112233445566778899");
    expect(buildInfo("he", build).label).toMatch(/^עודכן לאחרונה/);
    expect(buildInfo("es", build).label).toMatch(/^Última actualización: .*dic.*2026/);
  });
  it("leaves out what it doesn't know", () => {
    expect(buildInfo("en", { sha: "not a sha", time: "" })).toEqual({ label: "", sha: "", url: "" });
  });
});
