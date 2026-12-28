// Riddle cards as a phone card: each printed card in turn, with its number,
// the title, its arrow or symbol and the riddle, a line between cards. The
// answers (for the game master) stay out. See play/PhoneCard.vue.
import "./messages.js";
import { planCards } from "./riddlecards.js";

// The printed arrows are drawn; on the phone an arrow character points the same way.
const ARROW_CHARS = { 0: "↑", 45: "↗", 90: "→", 135: "↘", 180: "↓", 225: "↙", 270: "←", 315: "↖" };

export function riddleCardsCard(s, lang) {
  const plan = planCards(JSON.parse(JSON.stringify(s.cards || [])));
  if (plan.problems.some((p) => p.level === "error")) return null;
  const title = String(s.title || "").trim();
  const all = plan.cards.map((c) => c.text).join(" ") + title;
  const rtl = all.trim() ? /[\u0590-\u05FF]/.test(all) : !["en", "es"].includes(lang);
  const numbers = s.numbers !== false;
  const icons = s.icons !== false;
  const blocks = [];
  plan.cards.forEach((c, i) => {
    if (i) blocks.push({ hr: 1 });
    const head = [numbers ? c.label : "", title].filter(Boolean).join(" · ");
    if (head) blocks.push({ h: head });
    if (icons && c.icon) blocks.push({ p: c.icon.kind === "arrow" ? ARROW_CHARS[c.icon.angle] : c.icon.char });
    blocks.push({ p: c.text, b: 1 });
  });
  return { d: rtl ? "rtl" : "ltr", b: blocks };
}
