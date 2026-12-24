// What a new football league puzzle starts with, until the organisers change it.
// The editor and the phone game both start from here.
import { TEAM_NAMES } from "./football.js";

export const footballDefaults = (lang) => ({
  message: "2130", // the code: two digits per asked match
  teams: 3,
  names: [...(TEAM_NAMES[lang] || TEAM_NAMES.he)],
  columns: "auto", // auto | points | full
  layout: "one", // one: the whole table on one page | rows: each team's row on its own card
  answerKey: true,
  phone: false,
  paper: "A6",
  landscape: true, // a short card, like the Timna ones
  seed: 1,
});
