// A mixed game: some stations on paper, some on the phone's screen (chosen in
// each challenge, or on the event page). The players' pages of a phone
// station aren't printed, unless the organisers want them as a spare
// (event.phonePages); its answer key always is.
import { phoneChoice } from "../tools/phoneCards.js";
import { settingsOf } from "./events.js";

/** Is this station played on the phone's screen? */
export const onPhone = (event, st) => phoneChoice(st, settingsOf(event)(st), event.page?.lang || "he") === "phone";

/** Print this station's players' pages? */
export const printsPuzzle = (event, st) => event.phonePages === true || !onPhone(event, st);
