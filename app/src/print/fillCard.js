// Text that fills its card: a sheet's body has a fixed box (top and bottom
// set), and its font grows until the content would no longer fit, within
// limits. Cards of one station share one size (the smallest that fits all of
// them), so a set of cards looks like a set. Bodies opt in with a selector;
// a data-fit-group attribute keeps groups apart (such as an answer key), and
// data-fit-max lowers one body's ceiling.
import { nextTick, onBeforeUnmount, onMounted, watch } from "vue";

const fits = (el, pt) => {
  el.style.fontSize = `${pt}pt`;
  return el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1;
};

/** The largest size, in quarter points between min and max, at which el's content fits. */
export function bestSize(el, min, max) {
  if (fits(el, max)) return max;
  if (!fits(el, min)) return min;
  let lo = min;
  let hi = max;
  for (let i = 0; i < 9; i++) {
    const mid = (lo + hi) / 2;
    if (fits(el, mid)) lo = mid;
    else hi = mid;
  }
  return Math.floor(lo * 4) / 4;
}

/**
 * root: a ref to the tool's element. limits(): { min, max } in points, read
 * each time. deps: a getter whose change means the text changed.
 */
export function useFillCard(root, limits, deps, { selector = ".fit" } = {}) {
  let alive = true;
  async function run() {
    await nextTick();
    if (!alive || !root.value) return;
    const { min, max } = limits();
    const groups = new Map();
    for (const el of root.value.querySelectorAll(selector)) {
      const g = el.dataset.fitGroup || "cards";
      groups.set(g, [...(groups.get(g) || []), el]);
    }
    for (const els of groups.values()) {
      // data-fit-max: a lower ceiling for that body (an answer key needn't be large).
      const size = Math.min(...els.map((el) => bestSize(el, min, Math.min(max, Number(el.dataset.fitMax) || max))));
      // A little air: text that just fits looks crowded against the edges.
      const eased = Math.max(min, Math.floor(size * 0.94 * 4) / 4);
      for (const el of els) el.style.fontSize = `${eased}pt`;
    }
  }
  watch(deps, run, { deep: true, flush: "post" });
  onMounted(() => {
    run();
    // Measured again once the fonts arrive: they change every line's width.
    document.fonts?.ready.then(run);
  });
  onBeforeUnmount(() => (alive = false));
  return run;
}
