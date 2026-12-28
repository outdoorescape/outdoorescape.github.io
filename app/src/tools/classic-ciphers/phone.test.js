import { describe, expect, it } from "vitest";
import { classicCiphersCard } from "./phone.js";

describe("classic ciphers phone card", () => {
  it("gives each word its codes and a box a letter, with the key table, never the message", () => {
    const card = classicCiphersCard({ message: "The key is under the big stone", method: "atbash", help: "table" }, "en");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Atbash cipher");
    const words = card.b.find((b) => b.q).q;
    expect(words[0]).toEqual({ n: 1, x: "G S V", f: [3] });
    expect(words.map((w) => w.f[0])).toEqual([3, 3, 2, 5, 3, 3, 5]);
    const tables = card.b.filter((b) => b.t);
    expect(tables.flatMap((b) => b.t.h.slice(1)).join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    expect(tables[0].t.r[0].slice(0, 2)).toEqual(["Code", "Z"]);
    expect(JSON.stringify(card)).not.toMatch(/THE|KEY|UNDER|STONE|under|stone/);
  });

  it("gives Hebrew gematria with each word's sum and only the cipher's name", () => {
    const card = classicCiphersCard({ message: "האוצר בבאר הישנה", method: "gematria", help: "name", sums: true, title: "" }, "he");
    expect(card.d).toBe("rtl");
    const words = card.b.find((b) => b.q).q;
    expect(words[0].x).toBe("5 1 6 90 200  = 302");
    expect(words[0].f).toEqual([5]);
    expect(card.b.some((b) => b.t)).toBe(false);
    expect(card.b.at(-1).p).toBe("רמז: גימטריה.");
    expect(JSON.stringify(card)).not.toMatch(/האוצר|בבאר|הישנה/);
  });

  it("names the Caesar shift in the hint", () => {
    const card = classicCiphersCard({ message: "go north", method: "caesar", shift: 29, help: "name" }, "en");
    expect(card.b.at(-1).p).toContain("3 places");
    expect(card.b.find((b) => b.q).q[0].x).toBe("J R");
  });

  it("makes no card without letters to encode", () => {
    expect(classicCiphersCard({ message: "  " }, "he")).toBeNull();
    expect(classicCiphersCard({ message: "123 !" }, "en")).toBeNull();
  });
});

describe("Spanish phone card", () => {
  it("encodes the Spanish sample with Spanish labels and the Ñ in the key", async () => {
    const { classicCiphersDefaults } = await import("./defaults.js");
    const card = classicCiphersCard({ ...classicCiphersDefaults("es") }, "es");
    expect(card.d).toBe("ltr");
    expect(card.b[0].h).toBe("Cifrado Atbash");
    const tables = card.b.filter((b) => b.t);
    expect(tables.flatMap((b) => b.t.h.slice(1)).join("")).toBe("ABCDEFGHIJKLMNÑOPQRSTUVWXYZ");
    expect(tables[0].t.r[0][0]).toBe("Código");
    expect(JSON.stringify(card)).not.toMatch(/LLAVE|PIEDRA|llave|piedra/);
  });
});
