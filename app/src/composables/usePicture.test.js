import { describe, expect, it, vi } from "vitest";

const store = new Map();
vi.stubGlobal("localStorage", {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
});
// No pictures to load here: sizes are never needed.
vi.stubGlobal("Image", class { set src(v) {} });
const { usePicture } = await import("./usePicture.js");
const { SAMPLE_PHOTO } = await import("../tools/photoclue/sample.js");
const { SAMPLE_MAP, SAMPLE_POINTS } = await import("../tools/routemap/sample.js");

describe("a challenge's picture", () => {
  it("shows the sample until one is chosen, and never saves it", () => {
    const p = usePicture("k.image", { sample: "data:image/svg+xml,s" });
    expect(p.image.value).toBe("data:image/svg+xml,s");
    expect(p.isSample.value).toBe(true);
    expect(store.has("k.image")).toBe(false);
  });

  it("shows the organisers' own picture once there is one", () => {
    store.set("k2.image", "data:image/jpeg;base64,abc");
    const p = usePicture("k2.image", { sample: "data:image/svg+xml,s" });
    expect(p.image.value).toBe("data:image/jpeg;base64,abc");
    expect(p.isSample.value).toBe(false);
  });

  it("has nothing without a sample", () => {
    const p = usePicture("k3.image");
    expect(p.image.value).toBe("");
    expect(p.isSample.value).toBe(false);
  });

  it("brings drawn samples small enough to stay inside a published page", () => {
    for (const s of [SAMPLE_PHOTO, SAMPLE_MAP]) {
      expect(s.startsWith("data:image/svg+xml")).toBe(true);
      expect(s.length).toBeLessThan(20000);
    }
    expect(SAMPLE_POINTS.length).toBeGreaterThanOrEqual(2);
    for (const p of SAMPLE_POINTS) expect(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1).toBe(true);
  });
});
