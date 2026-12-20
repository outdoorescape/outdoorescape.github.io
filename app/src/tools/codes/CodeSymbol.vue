<script setup>
// One letter in Morse (dots and dashes), Braille (2 × 3 cells), tap code
// (row taps over column taps), flag semaphore (a signaller's two arms),
// maritime signal flags, binary (filled and empty circles) or pigpen.
// `u` is the base size in mm.
// For embossing, Braille uses real braille spacing, mirrored so that dots
// poked from the back of the sheet read correctly on the front.
import { computed } from "vue";
import { brailleDots, FLAGS, pigpenOf } from "./codes.js";

const props = defineProps({
  code: { type: String, required: true }, // morse | braille | tap | semaphore | flags | binary | pigpen
  sym: { type: [String, Array], required: true },
  u: { type: Number, default: 3 },
  showEmpty: { type: Boolean, default: true }, // Braille: faint marks for the unraised dots
  emboss: { type: Boolean, default: false }, // Braille: real size, mirrored, as poke marks
  rtl: { type: Boolean, default: false }, // Morse and tap: marks run right to left, as Hebrew is written
});

// Braille geometry: dot pitch, dot radius, gap between cells of one letter.
const br = computed(() =>
  props.emboss ? { p: 2.5, r: 0.35, gap: 6.2 - 2.5, pad: 0.6 } : { p: 1.5 * props.u, r: 0.5 * props.u, gap: 1.3 * props.u, pad: 0.5 * props.u },
);

const clipId = `flag-clip-${Math.random().toString(36).slice(2, 9)}`;

/** Parts of a flag 3.6u × 2.4u, as plain SVG elements: { tag, attrs }. */
function flagParts(letter, u) {
  const w = 3.6 * u;
  const h = 2.4 * u;
  const f = FLAGS[letter];
  // Colours go in style, so the sheet's own fill rules don't override them.
  const out = [{ tag: "rect", attrs: { x: 0, y: 0, width: w, height: h, style: `fill:${f.bg}` } }];
  const rect = (x, y, rw, rh, fill) => out.push({ tag: "rect", attrs: { x, y, width: rw, height: rh, style: `fill:${fill}` } });
  const poly = (pts, fill) => out.push({ tag: "polygon", attrs: { points: pts.map((p) => p.join(",")).join(" "), style: `fill:${fill}` } });
  const line = (x1, y1, x2, y2, stroke, sw) => out.push({ tag: "line", attrs: { x1, y1, x2, y2, style: `stroke:${stroke};stroke-width:${sw}` } });
  for (const [kind, c, a, b] of f.parts) {
    if (kind === "hband") rect(0, a * h, w, (b - a) * h, c);
    else if (kind === "vband") rect(a * w, 0, (b - a) * w, h, c);
    else if (kind === "diamond") poly([[w / 2, 0.08 * h], [0.94 * w, h / 2], [w / 2, 0.92 * h], [0.06 * w, h / 2]], c);
    else if (kind === "disc") out.push({ tag: "circle", attrs: { cx: w / 2, cy: h / 2, r: 0.3 * h, style: `fill:${c}` } });
    else if (kind === "quarter") rect(a * w / 2, b * h / 2, w / 2, h / 2, c);
    else if (kind === "saltire") {
      line(0, 0, w, h, c, 0.22 * h);
      line(0, h, w, 0, c, 0.22 * h);
    } else if (kind === "cross") {
      rect(w / 2 - 0.11 * h, 0, 0.22 * h, h, c);
      rect(0, 0.39 * h, w, 0.22 * h, c);
    } else if (kind === "checks") {
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) if ((r + k) % 2) rect((k * w) / 4, (r * h) / 4, w / 4, h / 4, c);
    } else if (kind === "upperFly") poly([[0, 0], [w, 0], [w, h]], c);
    else if (kind === "square") rect(w / 2 - h / 4, h / 4, h / 2, h / 2, c);
    else if (kind === "inset") rect(a * h, a * h, w - 2 * a * h, h - 2 * a * h, c);
    else if (kind === "diagonals") {
      for (let i = -2; i < 7; i += 1) if (i % 2 === 0) line(i * h * 0.5, h, i * h * 0.5 + h, 0, c, 0.36 * h);
    } else if (kind === "tri") {
      const m = [w / 2, h / 2];
      if (a === "hoist") poly([[0, 0], m, [0, h]], c);
      if (a === "fly") poly([[w, 0], [w, h], m], c);
      if (a === "bottom") poly([[0, h], [w, h], m], c);
    }
  }
  const outline = f.swallow ? [[0, 0], [w, 0], [0.72 * w, h / 2], [w, h], [0, h]] : [[0, 0], [w, 0], [w, h], [0, h]];
  return { w, h, parts: out, outline: outline.map((p) => p.join(",")).join(" ") };
}

/** Pigpen: the lines of the letter's cell, and where its dot goes, in a box of side s. */
function pigpenShape(letter, s) {
  const p = pigpenOf(letter);
  const lines = [];
  let dot;
  if (p.grid) {
    const r = Math.floor(p.cell / 3);
    const c = p.cell % 3;
    if (r > 0) lines.push([[0, 0], [s, 0]]);
    if (r < 2) lines.push([[0, s], [s, s]]);
    if (c > 0) lines.push([[0, 0], [0, s]]);
    if (c < 2) lines.push([[s, 0], [s, s]]);
    dot = [s / 2, s / 2];
  } else {
    const shapes = [
      [[[0, 0], [s / 2, s], [s, 0]], [s / 2, s * 0.32]], // top: V
      [[[0, 0], [s, s / 2], [0, s]], [s * 0.32, s / 2]], // left: >
      [[[s, 0], [0, s / 2], [s, s]], [s * 0.68, s / 2]], // right: <
      [[[0, s], [s / 2, 0], [s, s]], [s / 2, s * 0.68]], // bottom: ^
    ];
    lines.push(shapes[p.cell][0]);
    dot = shapes[p.cell][1];
  }
  return { lines: lines.map((l) => l.map((q) => q.join(",")).join(" ")), dot: p.dot ? dot : null };
}

const shape = computed(() => {
  const u = props.u;
  if (props.code === "semaphore") {
    // Each sign: a head, shoulders and two arms with a flag at each end.
    // An arm on the viewer's left hangs from the left shoulder, one on the
    // right from the right; straight up or down takes the free shoulder.
    const size = 4 * u;
    const gap = u;
    const signs = props.rtl ? [...props.sym].reverse() : props.sym;
    const sh = size * 0.09;
    const side = (d) => (d >= 1 && d <= 3 ? -1 : d >= 5 ? 1 : 0);
    const shoulders = ([a, b]) => {
      let sa = side(a);
      let sb = side(b);
      if (sa === 0) sa = sb === 0 ? -1 : -sb;
      if (sb === 0 || sb === sa) sb = -sa;
      return [sa * sh, sb * sh];
    };
    return {
      w: signs.length * size + (signs.length - 1) * gap,
      h: size,
      signs: signs.map((arms, k) => {
        const xs = shoulders(arms);
        return { x: k * (size + gap) + size / 2, y: size * 0.46, arms: arms.map((d, i) => ({ angle: d * 45, x: xs[i] })) };
      }),
      arm: size * 0.38,
      flag: size * 0.15,
      head: size * 0.075,
      torso: size * 0.3,
      sh,
    };
  }
  if (props.code === "flags") return flagParts(props.sym, u);
  if (props.code === "binary") {
    const bits = [...props.sym].map((b, i) => ({ cx: i * 1.25 * u + u / 2, on: b === "1" }));
    return { w: bits.length * 1.25 * u - 0.25 * u, h: u, bits };
  }
  if (props.code === "pigpen") {
    const side = 2.4 * u;
    const pad = 0.35 * u;
    return { w: side, h: side, pad, ...pigpenShape(props.sym, side - 2 * pad) };
  }
  if (props.code === "morse") {
    const marks = [];
    let x = 0;
    for (const m of props.sym) {
      const w = m === "." ? u : 3 * u;
      marks.push({ kind: m === "." ? "dot" : "dash", x, w });
      x += w + u;
    }
    const w = Math.max(0, x - u);
    if (props.rtl) marks.forEach((m) => (m.x = w - m.x - m.w));
    return { w, h: u, marks };
  }
  if (props.code === "tap") {
    const [row, col] = props.sym;
    const step = 1.5 * u;
    const dots = [];
    for (let i = 0; i < row; i++) dots.push({ cx: u / 2 + i * step, cy: u / 2 });
    for (let i = 0; i < col; i++) dots.push({ cx: u / 2 + i * step, cy: u / 2 + 1.9 * u });
    const w = (Math.max(row, col) - 1) * step + u;
    if (props.rtl) dots.forEach((d) => (d.cx = w - d.cx)); // taps start from the right, as Hebrew reads
    return { w, h: 2.9 * u, dots };
  }
  // Braille
  const { p, r, gap, pad } = br.value;
  const cellW = p + 2 * pad;
  const cells = props.emboss ? [...props.sym].reverse() : props.sym;
  const dots = [];
  cells.forEach((cell, k) => {
    const raised = new Set(brailleDots(cell));
    for (let d = 1; d <= 6; d++) {
      let col = d <= 3 ? 0 : 1;
      if (props.emboss) col = 1 - col; // seen from the back
      dots.push({
        cx: k * (cellW + gap) + pad + col * p,
        cy: pad + ((d - 1) % 3) * p,
        on: raised.has(d),
        r,
      });
    }
  });
  return { w: cells.length * cellW + (cells.length - 1) * gap, h: 2 * p + 2 * pad, dots };
});
</script>

<template>
  <svg class="code-sym" :width="`${shape.w}mm`" :height="`${shape.h}mm`" :viewBox="`0 0 ${shape.w} ${shape.h}`">
    <template v-if="code === 'morse'">
      <template v-for="(m, i) in shape.marks" :key="i">
        <circle v-if="m.kind === 'dot'" :cx="m.x + u / 2" :cy="u / 2" :r="u / 2" />
        <rect v-else :x="m.x" y="0" :width="m.w" :height="u" :rx="u / 2" />
      </template>
    </template>
    <template v-else-if="code === 'semaphore'">
      <g v-for="(sg, k) in shape.signs" :key="k" :transform="`translate(${sg.x} ${sg.y})`">
        <line :x1="0" :y1="0" :x2="0" :y2="shape.torso" class="body" :stroke-width="shape.sh * 1.6" />
        <line :x1="-shape.sh" y1="0" :x2="shape.sh" y2="0" class="body" :stroke-width="u * 0.25" />
        <circle :cy="-shape.head * 1.7" :r="shape.head" />
        <g v-for="(a, i) in sg.arms" :key="i" :transform="`translate(${a.x} 0) rotate(${a.angle})`">
          <line x1="0" y1="0" x2="0" :y2="shape.arm" class="arm" :stroke-width="u * 0.2" />
          <rect :x="0" :y="shape.arm - shape.flag" :width="shape.flag" :height="shape.flag" class="flag" :stroke-width="u * 0.07" />
          <polygon :points="`0,${shape.arm - shape.flag} ${shape.flag},${shape.arm} 0,${shape.arm}`" />
        </g>
      </g>
    </template>
    <template v-else-if="code === 'flags'">
      <defs>
        <clipPath :id="clipId"><polygon :points="shape.outline" /></clipPath>
      </defs>
      <g :clip-path="`url(#${clipId})`">
        <component :is="p.tag" v-for="(p, i) in shape.parts" :key="i" v-bind="p.attrs" />
      </g>
      <polygon :points="shape.outline" class="flag-outline" :stroke-width="u * 0.06" />
    </template>
    <template v-else-if="code === 'binary'">
      <circle v-for="(b, i) in shape.bits" :key="i" :cx="b.cx" :cy="u / 2" :r="u * 0.42" :class="{ off: !b.on }" :stroke-width="u * 0.1" />
    </template>
    <template v-else-if="code === 'pigpen'">
      <g :transform="`translate(${shape.pad} ${shape.pad})`">
        <polyline v-for="(l, i) in shape.lines" :key="i" :points="l" class="pen" :stroke-width="u * 0.16" />
        <circle v-if="shape.dot" :cx="shape.dot[0]" :cy="shape.dot[1]" :r="u * 0.2" />
      </g>
    </template>
    <template v-else-if="code === 'tap'">
      <circle v-for="(d, i) in shape.dots" :key="i" :cx="d.cx" :cy="d.cy" :r="u * 0.42" />
    </template>
    <template v-else>
      <template v-for="(d, i) in shape.dots" :key="i">
        <template v-if="emboss">
          <g v-if="d.on" class="poke">
            <circle :cx="d.cx" :cy="d.cy" :r="0.9" />
            <circle :cx="d.cx" :cy="d.cy" :r="0.2" class="center" />
          </g>
        </template>
        <circle v-else-if="d.on" :cx="d.cx" :cy="d.cy" :r="d.r" />
        <circle v-else-if="showEmpty" :cx="d.cx" :cy="d.cy" :r="d.r * 0.35" class="empty" />
      </template>
    </template>
  </svg>
</template>

<style scoped>
.code-sym {
  display: block;
  overflow: visible;
}
circle,
rect {
  fill: #000;
}
.empty {
  fill: #bbb;
}
.body {
  stroke: #999;
  stroke-linecap: round;
}
.arm,
.pen {
  stroke: #000;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
rect.flag {
  fill: #fff;
  stroke: #000;
}
.flag-outline {
  fill: none;
  stroke: #000;
}
circle.off {
  fill: #fff;
  stroke: #000;
}
.poke circle {
  fill: none;
  stroke: #000;
  stroke-width: 0.15;
}
.poke .center {
  fill: #000;
  stroke: none;
}
</style>
