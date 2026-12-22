// Web map arithmetic: a place's position in pixels on the whole world map at
// zoom z (256 px tiles, the usual web projection), and back.

const SIZE = 256;

/** { lat, lon } → { x, y } in pixels at zoom z. */
export function toWorld({ lat, lon }, z) {
  const n = SIZE * 2 ** z;
  const s = Math.sin((Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180);
  return {
    x: ((lon + 180) / 360) * n,
    y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n,
  };
}

/** { x, y } in pixels at zoom z → { lat, lon } (longitude wrapped to ±180). */
export function fromWorld({ x, y }, z) {
  const n = SIZE * 2 ** z;
  const lon = ((((x / n) * 360) % 360) + 360) % 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  return { lat: Math.max(-85.0511, Math.min(85.0511, lat)), lon };
}

/** How many metres one pixel covers at this latitude and zoom. */
export const metresPerPixel = (lat, z) => (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z;
