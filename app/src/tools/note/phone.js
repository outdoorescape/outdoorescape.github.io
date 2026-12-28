// A message card on the phone: its symbol, heading and paragraphs. Each line
// becomes a paragraph, since a paragraph block doesn't keep line breaks, and
// the **stars** are dropped (a block is bold whole or not at all: a paragraph
// that is all bold stays bold). See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";

export function noteCard(s, lang) {
  const l = ["en", "es"].includes(lang) ? lang : "he";
  // Missing fields fall back to the tool's defaults; empty ones stay empty.
  const heading = String(s.heading ?? tIn(l, "nt.defaultHeading")).trim();
  const text = String(s.text ?? tIn(l, "nt.defaultText"));
  const icon = String(s.icon ?? "🏆").trim();
  if (!heading && !text.trim()) return null;
  const rtl = /[\u0590-\u05FF]/.test(heading + text) || (!text && l === "he");
  const blocks = [];
  if (heading) blocks.push({ h: heading });
  if (icon) blocks.push({ p: icon });
  for (const para of text.split(/\n\s*\n/)) {
    for (const line of para.split("\n").map((x) => x.trim()).filter(Boolean)) {
      const allBold = /^\*\*.+\*\*$/s.test(line) && !line.slice(2, -2).includes("**");
      blocks.push({ p: line.replace(/\*\*(.+?)\*\*/gs, "$1"), ...(allBold ? { b: 1 } : {}) });
    }
  }
  return { d: rtl ? "rtl" : "ltr", b: blocks };
}
