// The phone as red cellophane: keep only the red part of each pixel, as a
// grey. Red noise and white paper both turn light; the blue message (little
// red in it) stays dark. Then stretch: the darkest few percent go black and
// everything from a chosen brightness up goes white, so the faint noise left
// fades into the paper. contrast (0..100) sets that brightness: higher wipes
// out more of the noise, and at the top also the lightest message shades.

/** Filters RGBA pixels in place. */
export function redFilter(data, contrast = 50) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 4) hist[data[i]]++;
  const total = data.length / 4;
  const at = (share) => {
    let seen = 0;
    for (let v = 0; v < 256; v++) {
      seen += hist[v];
      if (seen >= total * share) return v;
    }
    return 255;
  };
  const lo = at(0.02);
  const hi = Math.max(lo + 8, at(0.15 + (Math.min(100, Math.max(0, contrast)) / 100) * 0.7));
  const k = 255 / (hi - lo);
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.max(0, Math.min(255, (data[i] - lo) * k));
    data[i] = data[i + 1] = data[i + 2] = v;
  }
  return data;
}
