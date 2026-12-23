import { describe, expect, it } from "vitest";
import { keepsRule, printsRule, ruleCardKey, ruleHolds, ruleWorking, workingText } from "./codeRule.js";
import { convert } from "../tools/lockcode/lockcode.js";

describe("a lock code worked out from the answer", () => {
  const code = convert("מגדל", { method: "keypad" }).code;
  const st = { id: "s1", type: "crossword", answer: "מגדל|המגדל", code, codeRule: "keypad" };
  it("prints the rule card while the code still follows from the answer", () => {
    expect(ruleHolds(st)).toBe(true);
    expect(printsRule(st)).toBe(true);
    expect(printsRule({ ...st, ruleCard: false })).toBe(false);
    expect(ruleHolds({ ...st, code: "1234" })).toBe(false); // the organisers' own code
    expect(ruleHolds({ ...st, codeRule: undefined })).toBe(false);
    expect(printsRule({ ...st, type: "lock-code" })).toBe(false); // the challenge is the card already
  });
  it("keeps the card's settings for the lock-code challenge: the rule and boxes, its answer page for the organisers", () => {
    const store = new Map();
    const storage = { setItem: (k, v) => store.set(k, v) };
    const key = ruleCardKey({ id: "e1" }, st, storage);
    expect(key).toMatch(/\.rule$/);
    expect(JSON.parse(store.get(key))).toMatchObject({ answer: "מגדל", method: "keypad", card: true, blanks: true, answerKey: true });
    expect(ruleCardKey({ id: "e1" }, { ...st, code: "1" }, storage)).toBe(null);
  });
  it("gives the organisers the rule's answer page even when the players get no card", () => {
    const storage = { setItem: () => {} };
    const noCard = { ...st, ruleCard: false };
    expect(keepsRule(noCard)).toBe(true);
    expect(ruleCardKey({ id: "e1" }, noCard, storage)).toBe(null);
    expect(ruleCardKey({ id: "e1" }, noCard, storage, { key: true })).toMatch(/\.rule$/);
    expect(ruleCardKey({ id: "e1" }, { ...noCard, code: "1" }, storage, { key: true })).toBe(null);
    expect(keepsRule({ ...st, type: "lock-code" })).toBe(false);
  });
  it("shows the organisers how the answer becomes the code", () => {
    const gift = { id: "g", type: "symbols", answer: "מגנזיום", code: "156", codeRule: "gematria" };
    expect(workingText(ruleWorking(gift))).toBe("מ40 + ג3 + נ50 + ז7 + י10 + ו6 + מ40 = 156");
    expect(ruleWorking(gift).parts[0].terms[0]).toEqual(["מ", "40"]);
    expect(workingText(ruleWorking(st))).toMatch(/^מ\d ג\d ד\d ל\d$/);
    expect(ruleWorking({ ...gift, code: "1" })).toBe(null);
  });
});
