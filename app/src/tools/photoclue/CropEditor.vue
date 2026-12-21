<script setup>
// The photo in the panel with the detail's frame on it: drag the frame to
// move it, a corner to resize it, or click elsewhere to centre it there.
// The hint crops show as dashed frames.
import { ref } from "vue";
import { dragCrop } from "./photoclue.js";
import { t } from "../../i18n.js";

const props = defineProps({
  image: { type: String, required: true },
  aspect: { type: Number, default: 0 }, // photo width / height; keeps a circle square
  crop: { type: Object, required: true },
  hints: { type: Array, default: () => [] }, // wider crops, drawn dashed
  shape: { type: String, default: "rect" },
});
const emit = defineEmits(["update"]);

const el = ref(null);
let drag = null;

const pct = (v) => `${(v * 100).toFixed(3)}%`;

function start(e, mode) {
  e.preventDefault();
  e.stopPropagation();
  const rect = el.value.getBoundingClientRect();
  if (mode === "jump") {
    // Centre the frame where the photo was clicked, then keep dragging it.
    const cx = (e.clientX - rect.left) / rect.width;
    const cy = (e.clientY - rect.top) / rect.height;
    emit("update", dragCrop(props.crop, "move", cx - (props.crop.x + props.crop.w / 2), cy - (props.crop.y + props.crop.h / 2)));
    mode = "move";
  }
  drag = { mode, x: e.clientX, y: e.clientY, rect, from: { ...props.crop } };
  el.value.setPointerCapture(e.pointerId);
}

function move(e) {
  if (!drag) return;
  const dx = (e.clientX - drag.x) / drag.rect.width;
  const dy = (e.clientY - drag.y) / drag.rect.height;
  const from = drag.mode === "move" ? props.crop : drag.from;
  const next = dragCrop(from, drag.mode, dx, dy, props.shape === "circle" ? props.aspect : 0);
  if (drag.mode === "move") {
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
  emit("update", next);
}

// From the keyboard: arrows move the frame by 1% of the photo (5% with
// Alt); with Shift they move its bottom-right corner, to resize it.
const STEP = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function key(e) {
  const d = STEP[e.key];
  if (!d) return;
  e.preventDefault();
  const k = e.altKey ? 0.05 : 0.01;
  emit("update", dragCrop(props.crop, e.shiftKey ? "se" : "move", d[0] * k, d[1] * k, props.shape === "circle" ? props.aspect : 0));
}

function end(e) {
  if (drag && el.value.hasPointerCapture?.(e.pointerId)) el.value.releasePointerCapture(e.pointerId);
  drag = null;
}
</script>

<template>
  <div
    ref="el" class="crop-editor"
    @pointerdown="start($event, 'jump')" @pointermove="move" @pointerup="end" @pointercancel="end"
  >
    <img :src="image" alt="" draggable="false" />
    <div
      v-for="(c, i) in hints" :key="i" class="hint-frame" :class="{ round: shape === 'circle' }"
      :style="{ left: pct(c.x), top: pct(c.y), width: pct(c.w), height: pct(c.h) }"
    >
      <span>{{ i + 1 }}</span>
    </div>
    <div
      class="frame" :class="{ round: shape === 'circle' }"
      :style="{ left: pct(crop.x), top: pct(crop.y), width: pct(crop.w), height: pct(crop.h) }"
      tabindex="0"
      role="application"
      :aria-label="t('common.cropKeys')"
      @pointerdown="start($event, 'move')"
      @keydown="key"
    >
      <i v-for="corner in ['nw', 'ne', 'sw', 'se']" :key="corner" :class="['handle', corner]" @pointerdown="start($event, corner)" />
    </div>
  </div>
</template>

<style scoped>
.crop-editor {
  position: relative;
  direction: ltr;
  user-select: none;
  touch-action: none;
  cursor: crosshair;
  border: 1px solid var(--border);
  border-radius: 6px;
  overflow: hidden;
  line-height: 0;
}
.crop-editor img {
  width: 100%;
  display: block;
  pointer-events: none;
}
.frame,
.hint-frame {
  position: absolute;
  box-sizing: border-box;
}
.frame {
  border: 2px solid #fff;
  outline: 2px solid #e11d48;
  box-shadow: 0 0 0 2000px rgba(0, 0, 0, 0.35);
  cursor: move;
}
.hint-frame {
  border: 1.5px dashed #fde047;
  pointer-events: none;
}
.hint-frame span {
  position: absolute;
  top: 2px;
  left: 4px;
  font: 700 11px/1 "Heebo", Arial, sans-serif;
  color: #fde047;
  text-shadow: 0 0 2px #000;
}
.round {
  border-radius: 50%;
}
.frame.round {
  outline: none;
  border-color: #e11d48;
  border-width: 3px;
}
.handle {
  position: absolute;
  width: 14px;
  height: 14px;
  background: #fff;
  border: 2px solid #e11d48;
  border-radius: 3px;
}
.handle.nw { left: -8px; top: -8px; cursor: nwse-resize; }
.handle.ne { right: -8px; top: -8px; cursor: nesw-resize; }
.handle.sw { left: -8px; bottom: -8px; cursor: nesw-resize; }
.handle.se { right: -8px; bottom: -8px; cursor: nwse-resize; }
</style>
