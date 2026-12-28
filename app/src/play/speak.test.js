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
  it("finds a Spanish voice, Spain's first", () => {
    const list = [
      { lang: "es-MX", localService: true, name: "mx" },
      { lang: "es-ES", localService: false, name: "es" },
      { lang: "en-GB", localService: true },
    ];
    expect(voiceFor(list, "es").name).toBe("es");
    expect(voiceFor([{ lang: "es-US", name: "us" }, { lang: "es_ES", name: "es" }], "es").name).toBe("es");
    expect(voiceFor(list.slice(0, 1), "es").name).toBe("mx");
    expect(voiceFor(list.slice(2), "es")).toBeNull();
  });
  it("leaves out emoji and arrows", () => {
    expect(speakable("🔓 הקופסה נפתחה! ← לכו אל 📍 העץ")).toBe("הקופסה נפתחה! לכו אל העץ");
  });
});
