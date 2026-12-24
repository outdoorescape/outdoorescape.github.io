import { describe, expect, it } from "vitest";
import { answerReached, checkFlow } from "./flow.js";

const st = (id, f = {}) => ({ id, type: "x", answer: "a", code: "", opens: `box ${id}`, ...f });
const codes = (r) => r.issues.map((x) => x.code);

describe("game flow", () => {
  it("warns about a challenge still on its example content, unless it can't print at all", () => {
    const r = checkFlow([st("1"), st("2"), st("3", { opens: "" })], { untouched: new Set(["2", "3"]), empty: new Set(["3"]) });
    expect(codes(r[0])).toEqual([]);
    expect(r[1].issues).toEqual([{ level: "warn", code: "flow-example" }]);
    expect(codes(r[2])).toEqual(["flow-no-print"]);
  });

  it("passes a chain that holds together", () => {
    const r = checkFlow([st("1"), st("2", { code: "1234", lockDigits: "4" }), st("3", { opens: "" })]);
    expect(r.map((x) => x.status)).toEqual(["ok", "ok", "ok"]);
  });

  it("finds missing answers, wrong code lengths and dead ends", () => {
    const r = checkFlow([st("1", { answer: "", code: "" }), st("2", { code: "12 3", lockDigits: "4", opens: "" }), st("3")]);
    expect(codes(r[0])).toEqual(["flow-no-answer"]);
    expect(r[0].issues[0].message).toBeUndefined();
    expect(r[0].status).toBe("warn");
    expect(codes(r[1])).toEqual(["lock-length", "flow-no-opens"]);
    expect(r[1].issues[0]).toMatchObject({ got: 3, want: 4 });
    expect(r[1].status).toBe("error");
  });

  it("lets warm-ups and the last main station open nothing", () => {
    const r = checkFlow([st("1"), st("2", { opens: "", warmup: true }), st("3", { opens: "" }), st("4", { opens: "", warmup: true })]);
    expect(r.map((x) => x.status)).toEqual(["ok", "ok", "ok", "ok"]);
  });

  it("names stations by their labels when given", () => {
    const r = checkFlow([st("1", { opens: "Pouch" }), st("2", { opens: "pouch", warmup: true }), st("3")], { labels: ["1", "1a", "2"] });
    expect(r[0].issues[0]).toMatchObject({ code: "flow-same-opens", list: "1, 1a" });
  });

  it("finds two stations that open the same thing", () => {
    const r = checkFlow([st("1", { opens: "Pouch 1" }), st("2", { opens: " pouch  1 " }), st("3")]);
    expect(r[0].issues[0]).toMatchObject({ code: "flow-same-opens", list: "1, 2" });
    expect(codes(r[2])).toEqual([]);
  });

  it("checks codes against the station's lock", () => {
    const r = checkFlow([st("1", { lockType: "directions", code: "UDX" }), st("2", { lockType: "letters", code: "" }), st("3", { lockType: "key" })]);
    expect(codes(r[0])).toEqual(["lock-bad-directions"]);
    expect(codes(r[1])).toEqual(["flow-lock-no-code"]);
    expect(codes(r[2])).toEqual(["flow-key-where"]);
  });

  it("checks that a key lock's key waits in an earlier station", () => {
    const r = checkFlow([st("1"), st("2", { lockType: "key", keyAt: "1" }), st("3", { lockType: "key" }), st("4", { lockType: "key", keyAt: "4" })]);
    expect(codes(r[1])).toEqual([]);
    expect(codes(r[2])).toEqual(["flow-key-where"]);
    expect(r[3].issues[0]).toMatchObject({ code: "flow-key-later", n: 4 });
    expect(r[3].status).toBe("error");
  });

  it("asks a key lock for no answer", () => {
    const r = checkFlow([st("1"), st("2", { lockType: "key", keyAt: "1", answer: "" })]);
    expect(codes(r[1])).toEqual([]);
  });

  it("reports stations whose tool prints nothing", () => {
    expect(checkFlow([st("1")], { empty: new Set(["1"]) })[0].status).toBe("error");
  });

  it("warns when typing the decoded message can't reach the answer", () => {
    expect(answerReached("חפשו מתחת לשיטה", "מתחת לשיטה")).toBe(true);
    expect(answerReached("המילה היא מעיין", "מעיין")).toBe(true);
    expect(answerReached("לכו אל העץ הבודד", "העץ")).toBe(true);
    expect(answerReached("לכו אל העץ הבודד", "השיטה")).toBe(false);
    expect(answerReached("לכו אל העץ הבודד", "השיטה | לכו אל העץ הבודד")).toBe(true);
    expect(answerReached("anything", "")).toBe(true);
    const stations = [{ id: "1", answer: "SPRING", opens: "x" }];
    const [f] = checkFlow(stations, { messageOf: () => "the well is dry" });
    expect(f.issues.map((x) => x.code)).toContain("flow-answer-not-in-message");
    expect(checkFlow(stations, { messageOf: () => "the word is spring" })[0].issues).toEqual([]);
  });

  it("offers the puzzle's message where a station has no answer", () => {
    const messageOf = (x) => (x.id === "1" ? " THE KEY IS UNDER THE ROCK " : "");
    const r = checkFlow([st("1", { answer: "" }), st("2", { answer: "" })], { messageOf });
    expect(r[0].issues[0]).toMatchObject({ code: "flow-no-answer", message: "THE KEY IS UNDER THE ROCK" });
    expect(r[1].issues[0].message).toBeUndefined();
  });
});
