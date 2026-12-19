import { ref, watch } from "vue";

/**
 * A picture the user chooses from their computer, kept in the browser
 * (apart from the settings, as it can be large) so it survives a reload.
 * Returns { image (data URL), size ({ w, h } in pixels once loaded),
 *           notSaved (too large to keep), pick (file input change handler) }.
 */
export function usePicture(storageKey) {
  const image = ref(localStorage.getItem(storageKey) || "");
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

  function pick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      image.value = reader.result;
      try {
        localStorage.setItem(storageKey, reader.result);
        notSaved.value = false;
      } catch {
        localStorage.removeItem(storageKey);
        notSaved.value = true;
      }
    };
    reader.readAsDataURL(file);
  }

  return { image, size, notSaved, pick };
}

/** The largest w × h box with the picture's proportions inside maxW × maxH. */
export function fitPicture(size, maxW, maxH) {
  if (!size) return { w: maxW, h: maxH };
  const k = Math.min(maxW / size.w, maxH / size.h);
  return { w: size.w * k, h: size.h * k };
}
