// The picture a game's link shows when it is shared (WhatsApp, Telegram,
// Facebook and the like read it from the page's og:image): 1200 × 630, in
// the game's colours, with its title, badge, challenge icons and the logo.
// Drawn in the browser when the game is published, and uploaded beside it.

export const SHARE_W = 1200;
export const SHARE_H = 630;
export const SHARE_FILE = "share.jpg";

/**
 * Words broken into lines no wider than `max`, measured by `measure(text)`;
 * at most `lines` lines, the last ending in "…" if the text runs on.
 */
export function wrapText(text, max, measure, lines = 3) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const out = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (!line || measure(next) <= max) line = next;
    else {
      out.push(line);
      line = w;
    }
  }
  if (line) out.push(line);
  if (out.length <= lines) return out;
  const kept = out.slice(0, lines);
  let last = kept[lines - 1];
  while (last && measure(`${last}…`) > max) last = last.split(" ").slice(0, -1).join(" ");
  kept[lines - 1] = `${last || kept[lines - 1]}…`;
  return kept;
}

/**
 * The largest size, from `big` down to `small`, at which a title fits in
 * `lines` lines and `height` pixels (a line takes 1.12 of its size).
 */
export function fitTitle(text, max, measureAt, { big = 84, small = 44, lines = 3, height = Infinity } = {}) {
  for (let size = big; size > small; size -= 4) {
    const n = Math.min(lines, Math.max(1, Math.floor(height / (size * 1.12))));
    const got = wrapText(text, max, (s) => measureAt(s, size), n);
    if (!got.at(-1)?.endsWith("…")) return { size, lines: got };
  }
  const n = Math.min(lines, Math.max(1, Math.floor(height / (small * 1.12))));
  return { size: small, lines: wrapText(text, max, (s) => measureAt(s, small), n) };
}

// The Outdoor Escape mark (as in BrandMark.vue), drawn at (x, y) with side s.
function mark(ctx, x, y, s, light, ink, accent, gold) {
  const k = s / 44;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.roundRect(0, 0, 44, 44, 12);
  ctx.fill();
  ctx.translate(8, 8);
  ctx.scale(0.7778, 0.7778);
  ctx.lineCap = "round";
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 2]);
  ctx.beginPath();
  ctx.arc(18, 18, 14.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.8;
  ctx.stroke(new Path2D("M18 3.5V6.5M18 29.5V32.5M3.5 18H6.5M29.5 18H32.5"));
  const mountain = new Path2D("M8.5 24.5L15 13.5L19.2 19.8L22.5 15.2L27.5 24.5H8.5Z");
  ctx.fillStyle = accent;
  ctx.fill(mountain);
  ctx.lineWidth = 1.4;
  ctx.lineJoin = "round";
  ctx.stroke(mountain);
  ctx.fillStyle = gold;
  ctx.fill(new Path2D("M18 7L20.2 13L18 11.5L15.8 13Z"));
  ctx.restore();
}

/**
 * Draw a game's share picture on a 1200 × 630 canvas.
 * game: { title, badge, lang, theme, icons, stations } (as in the games list).
 * words: { stations(n), site } in the game's language.
 * colours: [accent, paper], the game's theme swatch.
 */
export function drawShare(canvas, game, words, colours = ["#9e3b18", "#efe0d1"]) {
  canvas.width = SHARE_W;
  canvas.height = SHARE_H;
  const ctx = canvas.getContext("2d");
  const rtl = game.lang === "he";
  const [accent, paper] = colours;
  const ink = "#1c1917";
  const gold = "#e0a640";
  const W = SHARE_W;
  const H = SHARE_H;
  const pad = 72;
  // x for text that starts at the reading side, and its alignment.
  const start = rtl ? W - pad : pad;
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = "start";

  // Background: the theme's colour, a light from one corner, contour lines.
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(rtl ? 0 : W, 0, 0, rtl ? 0 : W, 0, W * 0.9);
  glow.addColorStop(0, "rgba(255,255,255,0.22)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  const shade = ctx.createLinearGradient(0, H * 0.45, 0, H);
  shade.addColorStop(0, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 2;
  const cx = rtl ? W * 0.12 : W * 0.88;
  for (let r = 60; r < 900; r += 46) {
    ctx.beginPath();
    ctx.ellipse(cx, H * 1.05, r * 1.35, r, -0.12, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The brand: the mark and the name, at the top on the reading side.
  const markS = 64;
  const markX = rtl ? W - pad - markS : pad;
  mark(ctx, markX, pad - 14, markS, paper, ink, accent, gold);
  ctx.fillStyle = "#fff";
  ctx.font = '800 34px "Rubik", "Heebo", sans-serif';
  ctx.direction = "ltr";
  ctx.textAlign = rtl ? "right" : "left";
  ctx.fillText("Outdoor Escape", rtl ? markX - 18 : markX + markS + 18, pad + 30);
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = "start";

  // The badge, as a pill.
  let y = pad + 104;
  if (game.badge) {
    ctx.font = '700 26px "Heebo", sans-serif';
    const text = wrapText(game.badge, W - pad * 2 - 40, (s) => ctx.measureText(s).width, 1)[0];
    const w = ctx.measureText(text).width + 40;
    ctx.fillStyle = "rgba(0,0,0,0.24)";
    ctx.beginPath();
    ctx.roundRect(rtl ? W - pad - w : pad, y - 34, w, 48, 24);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(text, rtl ? start - 20 : start + 20, y);
    y += 40;
  }

  // The title, as large as fits in three lines.
  const font = (size) => `800 ${size}px "Rubik", "Heebo", sans-serif`;
  const measureAt = (s, size) => {
    ctx.font = font(size);
    return ctx.measureText(s).width;
  };
  // Room down to the icons' row, which starts at H - pad - 56.
  const title = fitTitle(game.title || "", W - pad * 2, measureAt, { height: H - pad - 56 - 28 - y });
  ctx.font = font(title.size);
  ctx.fillStyle = "#fff";
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  y += title.size * 0.95;
  for (const line of title.lines) {
    ctx.fillText(line, start, y);
    y += title.size * 1.12;
  }
  ctx.shadowColor = "transparent";

  // At the bottom: the stations' icons in light tiles, and how many stations.
  const icons = (game.icons || []).slice(0, 8);
  const tile = 64;
  const gap = 14;
  const by = H - pad - tile + 8;
  icons.forEach((icon, i) => {
    const x = rtl ? W - pad - tile - i * (tile + gap) : pad + i * (tile + gap);
    ctx.fillStyle = paper;
    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.roundRect(x, by, tile, tile, 16);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = ink;
    ctx.font = '36px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    ctx.textAlign = "center";
    ctx.direction = "ltr";
    ctx.fillText(icon, x + tile / 2, by + tile / 2 + 13);
  });
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = "end";
  ctx.font = '700 30px "Heebo", sans-serif';
  ctx.fillStyle = "#fff";
  const end = rtl ? pad : W - pad;
  if (game.stations) ctx.fillText(words.stations(game.stations), end, by + 28);
  ctx.font = '500 24px "Heebo", sans-serif';
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.direction = "ltr";
  ctx.textAlign = rtl ? "left" : "right";
  ctx.fillText(words.site, end, by + 62);
  return canvas;
}

/** A game's share picture as base64 JPEG (small enough for every app) (the fonts loaded first, so the title is in Rubik). */
export async function shareImage(game, words, colours) {
  if (typeof document === "undefined") return null;
  await Promise.all(
    ['800 84px "Rubik"', '700 30px "Heebo"', '500 24px "Heebo"'].map((f) => document.fonts?.load(f, game.title || "א").catch(() => null)),
  );
  const canvas = drawShare(document.createElement("canvas"), game, words, colours);
  return canvas.toDataURL("image/jpeg", 0.86).split(",")[1];
}
