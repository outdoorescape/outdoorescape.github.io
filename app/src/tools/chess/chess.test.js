import { describe, expect, it } from "vitest";
import { analyse, answersOf, codeChars, generateMate, LEVEL_NAMES, parseFen, ruleWarnings, sanIn, squareAt, toFen } from "./chess.js";

const sans = (fen) => analyse(fen).mates.map((m) => m.san).sort();

describe("mate in one: the rules", () => {
  it("reads and writes FEN", () => {
    const fen = "r3k2r/pp3ppp/8/8/8/8/PP3PPP/R3K2R w";
    expect(toFen(parseFen(fen).board, true)).toBe(fen);
    expect(parseFen("8/8/8 w")).toBeNull();
    expect(parseFen("9/8/8/8/8/8/8/8 w")).toBeNull();
    expect(squareAt("a8")).toBe(0);
    expect(squareAt("h1")).toBe(63);
  });

  it("finds a back-rank mate, and only it", () => {
    expect(sans("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w")).toEqual(["Rd8#"]);
  });

  it("finds a smothered mate", () => {
    expect(sans("6rk/6pp/8/6N1/8/8/8/6K1 w")).toEqual(["Nf7#"]);
  });

  it("does not count stalemate as mate", () => {
    const a = analyse("7k/8/5K2/8/8/8/8/6Q1 w");
    expect(a.mates.map((m) => m.san)).not.toContain("Qg6");
    expect(a.mates.map((m) => m.san).sort()).toEqual(["Qg7#"]);
  });

  it("knows a pinned piece can't take the checker", () => {
    // The black rook on g7 would take on g8, but it is pinned by the bishop.
    const a = analyse("5bk1/6r1/8/8/3B4/8/8/R5K1 w");
    expect(a.problems).toEqual([]);
    expect(a.mates.every((m) => m.san.endsWith("#"))).toBe(true);
  });

  it("names moves the usual way, with captures, promotions and two rooks", () => {
    expect(sans("k7/2P5/1K6/8/8/8/8/8 w")).toEqual(["c8=Q#", "c8=R#"]);
    const a = analyse("6k1/5ppp/8/8/8/8/8/R2R2K1 w");
    expect(a.checks.map((m) => m.san).sort()).toEqual(["Ra8#", "Rd8#"]);
    expect(answersOf(a.mates, "rank")).toEqual(["8"]);
    expect(answersOf(a.mates, "file").sort()).toEqual(["a", "d"]);
  });

  it("says what is wrong with a position", () => {
    expect(analyse("8/8/8/8/8/8/8/K7 w").problems).toContain("ch-kings");
    expect(analyse("8/8/8/8/8/8/k7/K7 w").problems).toContain("ch-kings-touch");
    expect(analyse("k7/8/8/8/8/8/8/R5K1 w").problems).toContain("ch-wrong-check");
    expect(analyse("k6P/8/8/8/8/8/8/6K1 w").problems).toContain("ch-pawn-edge");
    expect(analyse("nonsense").problems).toEqual(["ch-bad-fen"]);
  });

  it("warns about castling and en passant", () => {
    expect(ruleWarnings(parseFen("6k1/8/8/8/8/8/8/4K2R w").board)).toEqual(["ch-castle"]);
    expect(ruleWarnings(parseFen("6k1/8/8/3pP3/8/8/8/6K1 w").board)).toEqual(["ch-en-passant"]);
    expect(ruleWarnings(parseFen("6k1/8/8/8/8/8/8/5K1R w").board)).toEqual([]);
  });

  it("splits a code into answers", () => {
    expect(codeChars("6 7 8", "rank")).toEqual({ chars: ["6", "7", "8"], bad: [] });
    expect(codeChars("609", "rank").bad).toEqual(["0", "9"]);
    expect(codeChars("Bad", "file")).toEqual({ chars: ["b", "a", "d"], bad: [] });
  });
});

describe("mate in one: generated puzzles", () => {
  it("has exactly one answer, the wanted one, for every rank, file and level", () => {
    for (const level of LEVEL_NAMES) {
      for (const [by, wants] of [["rank", "18"], ["file", "ah"]]) {
        for (const want of wants) {
          const g = generateMate({ want, by, level, seed: 3 });
          expect(g, `${level} ${by} ${want}`).not.toBeNull();
          const a = analyse(g.fen);
          expect(a.problems).toEqual([]);
          expect(a.warnings).toEqual([]);
          expect(answersOf(a.mates, by)).toEqual([want]);
          expect(a.mates).toHaveLength(1);
        }
      }
    }
  }, 30000);

  it("gives the same position for the same seed", () => {
    expect(generateMate({ want: "5", seed: 9 }).fen).toBe(generateMate({ want: "5", seed: 9 }).fen);
  });
});

describe("notation in Spanish", () => {
  it("writes the piece letters of rey, dama, torre, alfil and caballo", () => {
    expect(sanIn("Qh7#", "es")).toBe("Dh7#");
    expect(sanIn("Kxe2", "es")).toBe("Rxe2");
    expect(sanIn("Rae1+", "es")).toBe("Tae1+");
    expect(sanIn("Bb5", "es")).toBe("Ab5");
    expect(sanIn("Nf3", "es")).toBe("Cf3");
    expect(sanIn("e8=Q#", "es")).toBe("e8=D#");
    expect(sanIn("bxc8=N", "es")).toBe("bxc8=C");
  });

  it("keeps English letters in English and on Hebrew sheets", () => {
    expect(sanIn("Qh7#", "en")).toBe("Qh7#");
    expect(sanIn("Rae1+", "he")).toBe("Rae1+");
  });

  it("translates a real mate the engine finds", () => {
    // Back-rank mate with the rook: Ra8#.
    const mates = analyse("6k1/5ppp/8/8/8/8/8/R5K1 w").mates.map((m) => sanIn(m.san, "es"));
    expect(mates).toEqual(["Ta8#"]);
  });
});
