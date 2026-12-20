<script setup>
// One crop of the photo at true size: the original picture (not a preview)
// viewed through a window, so it prints at the photo's full resolution.
// Lengths in mm; the crop in fractions of the photo.
import { computed } from "vue";

const props = defineProps({
  image: { type: String, required: true },
  imgW: { type: Number, required: true },
  imgH: { type: Number, required: true },
  crop: { type: Object, required: true }, // { x, y, w, h }
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  shape: { type: String, default: "rect" }, // rect | circle
  gray: { type: Boolean, default: false },
});

let counter = 0;
const uid = `pc${Math.random().toString(36).slice(2, 8)}${counter++}`;

const box = computed(() => ({
  x: props.crop.x * props.imgW,
  y: props.crop.y * props.imgH,
  w: props.crop.w * props.imgW,
  h: props.crop.h * props.imgH,
}));
// Outline thickness: about 0.4 mm on paper, in the photo's pixels.
const stroke = computed(() => (0.4 * box.value.w) / props.width);
</script>

<template>
  <svg
    class="photo-crop"
    :width="`${width}mm`"
    :height="`${height}mm`"
    :viewBox="`${box.x} ${box.y} ${box.w} ${box.h}`"
    preserveAspectRatio="none"
  >
    <defs>
      <clipPath :id="`${uid}-clip`">
        <ellipse v-if="shape === 'circle'" :cx="box.x + box.w / 2" :cy="box.y + box.h / 2" :rx="box.w / 2" :ry="box.h / 2" />
        <rect v-else :x="box.x" :y="box.y" :width="box.w" :height="box.h" />
      </clipPath>
      <filter v-if="gray" :id="`${uid}-gray`" color-interpolation-filters="sRGB">
        <feColorMatrix type="saturate" values="0" />
      </filter>
    </defs>
    <g :clip-path="`url(#${uid}-clip)`">
      <image
        :href="image" x="0" y="0" :width="imgW" :height="imgH"
        preserveAspectRatio="none" :filter="gray ? `url(#${uid}-gray)` : undefined"
      />
    </g>
    <ellipse
      v-if="shape === 'circle'" class="edge" :stroke-width="stroke"
      :cx="box.x + box.w / 2" :cy="box.y + box.h / 2" :rx="box.w / 2 - stroke / 2" :ry="box.h / 2 - stroke / 2"
    />
    <rect
      v-else class="edge" :stroke-width="stroke"
      :x="box.x + stroke / 2" :y="box.y + stroke / 2" :width="box.w - stroke" :height="box.h - stroke"
    />
  </svg>
</template>

<style scoped>
.photo-crop {
  display: block;
  direction: ltr;
}
.edge {
  fill: none;
  stroke: #222;
}
</style>
