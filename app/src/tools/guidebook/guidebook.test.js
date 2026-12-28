import { describe, expect, it } from "vitest";
import { blanks, checkGuide, readQuestions } from "./guidebook.js";
import { guidebookDefaults } from "./defaults.js";

const QUESTIONS = "4 | The bird on the cover | Owl\n7 | The river's name | Arnon\n | What grows by the gate | Kale";

describe("guidebook questions", () => {
  it("reads page, question and answer; the page is optional", () => {
    expect(readQuestions(QUESTIONS)).toEqual([
      { page: "4", question: "The bird on the cover", answer: "Owl" },
      { page: "7", question: "The river's name", answer: "Arnon" },
      { page: "", question: "What grows by the gate", answer: "Kale" },
    ]);
    expect(readQuestions("Who? | Dana")[0]).toEqual({ page: "", question: "Who?", answer: "Dana" });
  });

  it("counts blanks per word, letters and digits only", () => {
    expect(blanks("Dead Sea")).toEqual([4, 3]);
    expect(blanks("אבן חול")).toEqual([3, 3]);
    expect(blanks("24-72")).toEqual([4]);
  });

  it("spells the word from first letters, and the last question gives the code", () => {
    const r = checkGuide({ questions: QUESTIONS, word: "oak", final: "Page 9: how many steps?", message: "318" });
    expect(r.word).toBe("OAK");
    expect(r.ok).toBe(true);
    const wrong = checkGuide({ questions: QUESTIONS, word: "OAR", final: "x", message: "318" });
    expect(wrong.problems[0]).toMatchObject({ code: "gb-word-differs", word: "OAK" });
  });

  it("reads Hebrew final letters as their ordinary forms", () => {
    const q = "החיה | עז\nהצבע | ירוק\nמה זורם | נחל";
    const r = checkGuide({ questions: q, word: "עין", message: "עין" });
    expect(r.ok).toBe(true);
    expect(r.word).toBe("עין");
  });

  it("without a last question, the word must be the code", () => {
    expect(checkGuide({ questions: QUESTIONS, message: "oak" }).ok).toBe(true);
    expect(checkGuide({ questions: QUESTIONS, message: "elm" }).problems[0].code).toBe("gb-word-not-code");
  });

  it("in answers mode, the answers in order make the code", () => {
    const q = "12 | The route's number in the list | 5\n | Bridges on the map | 3";
    expect(checkGuide({ questions: q, mode: "answers", message: "53" }).ok).toBe(true);
    expect(checkGuide({ questions: q, mode: "answers", message: "35" }).problems[0].code).toBe("gb-answers-differ");
    expect(checkGuide({ questions: "Who? |", mode: "answers", message: "1" }).problems[0].code).toBe("gb-no-answer");
  });

  it("ignores Spanish accents in first letters, and the samples check out", () => {
    const q = "El ave | Águila\nLa flor | Ñame\nEl color | Índigo";
    expect(checkGuide({ questions: q, word: "AÑI", message: "AÑI" }).ok).toBe(true);
    for (const lang of ["he", "en", "es"]) {
      const d = guidebookDefaults(lang);
      expect(checkGuide(d).problems, lang).toEqual([]);
    }
  });
});
