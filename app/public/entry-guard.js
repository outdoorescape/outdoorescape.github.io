// Right after a deploy, the site can serve a page whose main script isn't
// there yet (for a minute or two, while the caches catch up), and the page
// stays blank. Wait a moment and reload, once; if it's still missing, say so.
// A plain file with a fixed name, so it loads even then.
(function () {
  var KEY = "outdoorescape.entryRetry";
  function say() {
    // The page's language is set by its own script, which didn't load: the
    // language chosen in the studio, else a Spanish phone, else the page's.
    var lang = "";
    try {
      lang = localStorage.getItem("outdoorescape.lang") || "";
    } catch (_) {}
    if (!/^(he|en|es)$/.test(lang)) lang = /^es/i.test(navigator.language || "") ? "es" : document.documentElement.lang;
    var p = document.createElement("p");
    p.style.cssText = "font:18px/1.5 system-ui,sans-serif;max-width:32em;margin:15vh auto;padding:0 24px;text-align:center";
    p.textContent =
      lang === "he"
        ? "האתר מתעדכן ממש עכשיו. נסו לרענן את הדף בעוד דקה."
        : lang === "es"
          ? "La web se está actualizando ahora mismo. Prueba a recargar la página dentro de un minuto."
          : "The site is updating right now. Try reloading the page in a minute.";
    document.body.replaceChildren(p);
  }
  addEventListener(
    "error",
    function (e) {
      var el = e.target;
      if (!el || el.tagName !== "SCRIPT" || !/\/assets\//.test(el.src || "")) return;
      var last = 0;
      try {
        last = +sessionStorage.getItem(KEY) || 0;
      } catch (_) {}
      if (Date.now() - last > 120000) {
        try {
          sessionStorage.setItem(KEY, String(Date.now()));
        } catch (_) {}
        setTimeout(function () {
          location.reload();
        }, 4000);
      } else if (document.body) say();
      else addEventListener("DOMContentLoaded", say);
    },
    true,
  );
})();
