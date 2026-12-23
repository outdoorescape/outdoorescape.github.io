import { describe, expect, it } from "vitest";
import { printsRule, ruleCardKey, ruleHolds } from "./codeRule.js";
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
  it("keeps the card's settings for the lock-code challenge: the rule and boxes, no answer key", () => {
    const store = new Map();
    const storage = { setItem: (k, v) => store.set(k, v) };
    const key = ruleCardKey({ id: "e1" }, st, storage);
    expect(key).toMatch(/\.rule$/);
    expect(JSON.parse(store.get(key))).toMatchObject({ answer: "מגדל", method: "keypad", card: true, blanks: true, answerKey: false });
    expect(ruleCardKey({ id: "e1" }, { ...st, code: "1" }, storage)).toBe(null);
  });
});
