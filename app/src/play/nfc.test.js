import { describe, expect, it } from "vitest";
import { canNfc, hashOf, linksOf } from "./nfc.js";
import { readRelease } from "./gamelink.js";

const rec = (recordType, text) => ({ recordType, data: new DataView(new TextEncoder().encode(text).buffer) });

describe("nfc", () => {
  it("reads the links in a tag, and not other records", () => {
    const msg = { records: [rec("url", "https://x.io/play.html#open=ab12.3.04567"), rec("text", "hello"), rec("mime", "https://no"), rec("text", " https://y.io/ ")] };
    expect(linksOf(msg)).toEqual(["https://x.io/play.html#open=ab12.3.04567", "https://y.io/"]);
    expect(linksOf({})).toEqual([]);
  });
  it("finds the station in the link", () => {
    const h = hashOf("https://x.io/play.html#open=ab12.3.04567");
    expect(h).toBe("#open=ab12.3.04567");
    expect(readRelease(h)).toEqual({ id: "ab12", i: 2, code: "04567" });
    expect(hashOf("https://x.io/")).toBe("");
  });
  it("knows when the browser has no NFC", () => {
    expect(canNfc()).toBe(false);
  });
});
