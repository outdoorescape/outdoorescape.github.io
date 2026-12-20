import { addMessages } from "../i18n.js";
import "./publishMessages.js";

addMessages({
  he: {
    "del.title": ({ name }) => `למחוק את "${name}"?`,
    "del.titleOff": ({ name }) => `להסיר את "${name}" מהאתר?`,
    "del.local": "האירוע וכל התחנות שלו יימחקו מהדפדפן הזה. אי אפשר לבטל את זה. כדאי לשמור קובץ שיתוף לפני כן.",
    "del.off": "הכתובת של המשחק, וכל קוד שהודפס או קישור שנשלח, יפסיקו לעבוד. האירוע נשאר בסטודיו ואפשר לפרסם אותו שוב.",
    "del.published": "המשחק הזה מפורסם באתר:",
    "del.alsoOff": "להסיר אותו גם מהאתר",
    "del.noToken": "אין בדפדפן הזה טוקן של גיטהאב, ולכן המשחק יישאר באתר. כדי להסיר אותו, התחברו לגיטהאב בדף ״פרסום באתר״ (מדף האירועים) לפני המחיקה.",
    "del.staysUp": "המשחק יישאר באתר, ואחרי המחיקה לא תהיה דרך להסיר אותו מהסטודיו.",
    "del.retype": "כדי לאשר, הקלידו:",
    "del.cancel": "ביטול",
    "del.do": "מחיקה",
    "del.doBoth": "מחיקה והסרה מהאתר",
    "del.doOff": "הסרה מהאתר",
  },
  en: {
    "del.title": ({ name }) => `Delete "${name}"?`,
    "del.titleOff": ({ name }) => `Take "${name}" off the site?`,
    "del.local": "The event and all its stations will be deleted from this browser. This can't be undone; save a share file first if in doubt.",
    "del.off": "The game's address, and every printed code or sent link, will stop working. The event stays in the studio and can be published again.",
    "del.published": "This game is published on the site:",
    "del.alsoOff": "Take it off the site too",
    "del.noToken": "There's no GitHub token in this browser, so the game will stay on the site. To take it down, connect to GitHub on the Publishing page (from the events list) before deleting.",
    "del.staysUp": "The game will stay on the site, and after deleting there's no way to take it down from the studio.",
    "del.retype": "To confirm, type:",
    "del.cancel": "Cancel",
    "del.do": "Delete",
    "del.doBoth": "Delete and take off the site",
    "del.doOff": "Take off the site",
  },
});
