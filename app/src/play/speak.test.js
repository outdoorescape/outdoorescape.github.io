import { describe, expect, it } from "vitest";
import { speakable, voiceFor } from "./speak.js";

describe("read-aloud", () => {
  it("finds a Hebrew voice under either name, the phone's own first", () => {
    const list = [
      { lang: "en-GB", localService: true },
      { lang: "iw-IL", localService: false, name: "net" },
      { lang: "he-IL", localService: true, name: "local" },
    ];
    expect(voiceFor(list, "he").name).toBe("local");
    expect(voiceFor([{ lang: "iw-IL" }], "he")).toEqual({ lang: "iw-IL" });
    expect(voiceFor(list.slice(0, 1), "he")).toBeNull();
  });
  it("leaves out emoji and arrows", () => {
    expect(speakable("🔓 הקופסה נפתחה! ← לכו אל 📍 העץ")).toBe("הקופסה נפתחה! לכו אל העץ");
  });
});
