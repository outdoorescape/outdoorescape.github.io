import { describe, expect, it } from "vitest";
import { findPoster, homography, project } from "./findPoster.js";
import { MARGIN, MARK, planCamGrille } from "../tools/camgrille/camgrille.js";

// A camera frame of the grille poster, seen through a perspective: the
// poster's four outer corners land on `at` (TL, TR, BL, BR), on a grey wall.
function frame(size, at, { width = 240, height = 320 } = {}) {
  const total = size + 2 * MARGIN;
  const H = homography(at, [{ x: 0, y: 0 }, { x: total, y: 0 }, { x: 0, y: total }, { x: total, y: total }]);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const p = project(H, x + 0.5, y + 0.5);
      let v = 120; // the wall
      // a dark window frame on the wall, not square
      if (x > 5 && x < 60 && y > 5 && y < 22) v = 30;
      if (p.x >= 0 && p.y >= 0 && p.x <= total && p.y <= total) {
        v = 225; // paper
        const inCorner = (p.x < MARK || p.x > total - MARK) && (p.y < MARK || p.y > total - MARK);
        const gx = p.x - MARGIN;
        const gy = p.y - MARGIN;
        const inGrid = gx >= 0 && gy >= 0 && gx <= size && gy <= size;
        const fx = gx - Math.floor(gx);
        const fy = gy - Math.floor(gy);
        const line = inGrid && (Math.min(fx, 1 - fx) < 0.025 || Math.min(fy, 1 - fy) < 0.025);
        // a bold letter: two upright strokes and a bar, like an H
        const letter = inGrid && fy > 0.22 && fy < 0.78 && ((fx > 0.25 && fx < 0.36) || (fx > 0.64 && fx < 0.75) || (fy > 0.46 && fy < 0.55 && fx > 0.25 && fx < 0.75));
        if (inCorner || line || letter) v = 25;
      }
      const i = (y * width + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
  return { data, width, height };
}

describe("finding the grille poster in a camera frame", () => {
  const cases = {
    "straight on": [{ x: 30, y: 60 }, { x: 210, y: 60 }, { x: 30, y: 240 }, { x: 210, y: 240 }],
    "at a slant, from the left": [{ x: 40, y: 70 }, { x: 205, y: 55 }, { x: 45, y: 230 }, { x: 200, y: 255 }],
    "small and off to a side": [{ x: 110, y: 150 }, { x: 215, y: 145 }, { x: 112, y: 255 }, { x: 220, y: 252 }],
  };
  for (const [name, at] of Object.entries(cases))
    it(`finds its corners, ${name}`, () => {
      const size = 6;
      const total = size + 2 * MARGIN;
      const found = findPoster(frame(size, at), { total, mark: MARK });
      expect(found).not.toBeNull();
      // Where the poster's cells land, as the phone will draw the windows.
      const truth = homography([{ x: 0, y: 0 }, { x: total, y: 0 }, { x: 0, y: total }, { x: total, y: total }], at);
      for (const [px, py] of [[MARGIN, MARGIN], [total - MARGIN, MARGIN], [total / 2, total / 2], [MARGIN + 2.5, MARGIN + 4.5]]) {
        const a = project(found.H, px, py);
        const b = project(truth, px, py);
        expect(Math.hypot(a.x - b.x, a.y - b.y), `${name} at ${px},${py}`).toBeLessThan(2.5);
      }
    });

  it("finds nothing in a frame without the poster", () => {
    const { data, width, height } = frame(6, [{ x: -500, y: -500 }, { x: -400, y: -500 }, { x: -500, y: -400 }, { x: -400, y: -400 }]);
    expect(findPoster({ data, width, height }, { total: 7.4, mark: MARK })).toBeNull();
  });

  it("maps points with a homography both ways", () => {
    const a = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }];
    const b = [{ x: 10, y: 20 }, { x: 110, y: 25 }, { x: 5, y: 130 }, { x: 120, y: 120 }];
    const H = homography(a, b);
    for (let i = 0; i < 4; i++) {
      const p = project(H, a[i].x, a[i].y);
      expect(p.x).toBeCloseTo(b[i].x, 6);
      expect(p.y).toBeCloseTo(b[i].y, 6);
    }
    expect(planCamGrille({ message: "AB" }).size).toBeGreaterThan(0);
  });
});
