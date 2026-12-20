// The hub's challenge filters: by difficulty, by what the answer is, and by
// what's needed besides printing. An empty value means "any".

export const FILTERS = {
  level: ["1", "2", "3"],
  gives: ["number", "word", "sentence", "place"],
  prep: ["print", "cut", "extra"],
};

export function matches(c, { level = "", gives = "", prep = "" } = {}) {
  if (level && String(c.level) !== level) return false;
  if (gives && !(c.gives || []).includes(gives)) return false;
  if (prep === "print" && c.prep !== "print") return false;
  // "cut" means scissors are fine: print-only challenges stay in.
  if (prep === "cut" && c.prep === "extra") return false;
  return true;
}

export const filterList = (list, f) => list.filter((c) => matches(c, f));
