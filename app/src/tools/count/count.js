// Count and open: how many of each thing? Each count is one digit of the
// lock's code, in the order the strip at the top shows. For children who can
// count but not read. Digits 1 to 9: nobody counts to nothing.

export const SETS = {
  fruit: ["🍎", "🍌", "🍇", "🍓", "🍐", "🍊", "🍒"],
  animals: ["🐟", "🐞", "🐢", "🦋", "🐤", "🐌", "🐸"],
  toys: ["⚽", "🧸", "🎈", "🚗", "⭐", "🪁", "🎲"],
};
// easy: a box for each thing; medium: all of them mixed in one picture;
// hard: mixed, with other things that don't count.
export const LEVELS = ["easy", "medium", "hard"];
export const MAX_DIGITS = 6;

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Things scattered on a cols × rows grid, one to a cell, a little off centre.
function scatter(emojis, cols, rows, rng) {
  const cells = shuffle(Array.from({ length: cols * rows }, (_, i) => i), rng).slice(0, emojis.length);
  return emojis.map((emoji, k) => ({
    emoji,
    x: ((cells[k] % cols) + 0.5 + (rng() - 0.5) * 0.35) / cols,
    y: (Math.floor(cells[k] / cols) + 0.5 + (rng() - 0.5) * 0.35) / rows,
    size: 0.85 + rng() * 0.2,
    turn: Math.round((rng() - 0.5) * 30),
  }));
}

/**
 * The puzzle for a code ("374"). Returns { digits, items: [{ emoji, count }],
 * level, boxes: [[thing]] (easy) or scene: [thing] with cols, rows (medium,
 * hard), problems }. A thing: { emoji, x, y (0..1), size, turn }.
 */
export function planCount({ code = "", level = "easy", set = "fruit", seed = 1 }) {
  const digits = String(code).replace(/\s+/g, "");
  if (!digits) return { problems: [{ level: "error", code: "cn-no-code" }], items: [] };
  if (!/^\d+$/.test(digits)) return { problems: [{ level: "error", code: "cn-not-digits" }], items: [] };
  if (digits.includes("0")) return { problems: [{ level: "error", code: "cn-zero" }], items: [] };
  if (digits.length > MAX_DIGITS) return { problems: [{ level: "error", code: "cn-too-long", max: MAX_DIGITS }], items: [] };
  const rng = mulberry32(seed * 4801 + 13);
  const pool = shuffle(SETS[set] || SETS.fruit, rng);
  const items = [...digits].map((d, k) => ({ emoji: pool[k], count: Number(d) }));
  const lv = LEVELS.includes(level) ? level : "easy";
  if (lv === "easy") {
    const boxes = items.map((it) => scatter(Array(it.count).fill(it.emoji), 3, 3, rng));
    return { digits, items, level: lv, boxes, problems: [] };
  }
  const things = items.flatMap((it) => Array(it.count).fill(it.emoji));
  if (lv === "hard") {
    // Other things that aren't asked for, to look past.
    for (const emoji of pool.slice(items.length, items.length + 2)) things.push(...Array(2 + Math.floor(rng() * 4)).fill(emoji));
  }
  const cols = Math.max(4, Math.ceil(Math.sqrt(things.length * 1.6)));
  const rows = Math.ceil((things.length * 1.25) / cols);
  return { digits, items, level: lv, scene: scatter(shuffle(things, rng), cols, rows, rng), cols, rows, problems: [] };
}
