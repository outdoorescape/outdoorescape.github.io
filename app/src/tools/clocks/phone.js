// The clock code as a phone card: the instruction, then each clock (drawn
// on the printed page, marked data-fig="clock-1"…) with boxes under it for
// its digits, as on paper; a whole time gets a gap where the colon goes.
// No time or digit of the code is in it. See play/PhoneCard.vue.
import "./messages.js";
import { tIn } from "../../i18n.js";
import { planClocks } from "./clocks.js";

export function clocksCard(s, lang) {
  const l = lang === "en" || lang === "es" ? lang : "he";
  const T = (key, params) => tIn(l, key, params);
  const read = s.read || "hour";
  const level = s.level || "medium";
  const plan = planClocks({
    code: s.code ?? "4709",
    read,
    level,
    lock: parseInt(s.lock ?? 4, 10) || 0,
    seed: Math.max(1, parseInt(s.seed, 10) || 1),
  });
  if (plan.problems.length || !plan.clocks.length) return null;

  // As ClocksTool.vue's instruction.
  let how = String(s.instructions || "").trim();
  if (!how) {
    if (read === "time") how = T("ck.sheet.how.clock", { pad: !!plan.clocks[0].pad });
    else if (read === "asis") how = T("ck.sheet.how.asis");
    else how = T(`ck.sheet.how.${level === "easy" ? "easy" : "time"}`);
  }

  const many = plan.clocks.length > 1;
  const blocks = [{ h: String(s.title || "").trim() || T("ck.sheet.title") }, { p: how }];
  plan.clocks.forEach((c, k) => {
    const n = c.text.length;
    blocks.push(
      { fig: `clock-${k + 1}` },
      { fill: many ? `${k + 1}.` : "", f: read === "time" ? [n - 2, 2] : [n], ltr: 1 },
    );
  });
  return { d: l === "he" ? "rtl" : "ltr", b: blocks };
}
