// The studio keeps everything in the browser's storage, which holds only a
// few megabytes. Once it's full, every save fails, and nothing on the screen
// says so: the next visit opens without the latest changes. Say it when it
// happens, at most once a minute, and still let the save fail as before.
import { addMessages, t } from "./i18n.js";
import { toast } from "./composables/toast.js";

addMessages({
  he: {
    "storage.full":
      "הזיכרון של הדפדפן מלא, ולכן השינוי האחרון לא נשמר. בדף האירועים רואים מה תופס הכי הרבה מקום ואפשר לפנות.",
  },
  en: {
    "storage.full":
      "The browser's storage is full, so the latest change wasn't saved. The events page shows what takes the most room, and how to make some.",
  },
  es: {
    "storage.full":
      "El almacenamiento del navegador está lleno, así que el último cambio no se guardó. La página de eventos muestra qué ocupa más espacio y cómo liberar un poco.",
  },
});

/** Is this error the storage being full (each browser names it differently)? */
export function isFull(err) {
  if (!err) return false;
  return (
    err.name === "QuotaExceededError" ||
    err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    err.code === 22 ||
    err.code === 1014
  );
}

/** Wrap a storage's setItem so a full storage calls onFull (no more than once per `quiet` ms). */
export function watchFull(storage, onFull, { quiet = 60_000, now = () => Date.now() } = {}) {
  const set = storage.setItem;
  let last = -Infinity;
  storage.setItem = function (key, value) {
    try {
      return set.call(this, key, value);
    } catch (err) {
      if (isFull(err) && now() - last > quiet) {
        last = now();
        onFull(err);
      }
      throw err;
    }
  };
}

export function installStorageFull() {
  if (typeof Storage === "undefined") return;
  watchFull(Storage.prototype, () => toast(t("storage.full"), { kind: "err", ms: 15000 }));
}
