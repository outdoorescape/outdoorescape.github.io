import { computed, ref, watch } from "vue";
import { shrinkPhoto } from "../account/photos.js";

/**
 * A picture the user chooses from their computer, made smaller (a phone's
 * photo is many times what A4 needs) and kept in the browser (apart from the
 * settings) so it survives a reload. See account/photos.js for where else it goes.
 * sample: a picture to show until one is chosen (never saved), so a new
 * challenge shows what it does.
 * Returns { image (data URL), size ({ w, h } in pixels once loaded),
 *           notSaved (too large to keep), pick (file input change handler),
 *           isSample (the sample is showing) }.
 */
export function usePicture(storageKey, { sample = "" } = {}) {
  const image = ref(localStorage.getItem(storageKey) || sample);
  const isSample = computed(() => !!sample && image.value === sample);
  const size = ref(null);
  const notSaved = ref(false);

  watch(
    image,
    (src) => {
      size.value = null;
      if (!src) return;
      const img = new Image();
      img.onload = () => (size.value = { w: img.naturalWidth, h: img.naturalHeight });
      img.src = src;
    },
    { immediate: true },
  );

  async function pick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    let src;
    try {
      src = await shrinkPhoto(file);
    } catch {
      return; // not a picture the browser can read
    }
    image.value = src;
    try {
      localStorage.setItem(storageKey, src);
      notSaved.value = false;
    } catch {
      localStorage.removeItem(storageKey);
      notSaved.value = true;
    }
  }

  return { image, size, notSaved, pick, isSample };
}

/** The largest w × h box with the picture's proportions inside maxW × maxH. */
export function fitPicture(size, maxW, maxH) {
  if (!size) return { w: maxW, h: maxH };
  const k = Math.min(maxW / size.w, maxH / size.h);
  return { w: size.w * k, h: size.h * k };
}
