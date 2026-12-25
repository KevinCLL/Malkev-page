<script setup>
// Código QR pintado como SVG de Vue (sin scripts ni imágenes de fuera: cabe en la CSP del panel).
// Oscuro sobre claro y con margen, que es lo que leen bien todas las cámaras.
import { computed } from 'vue'
import { encode } from 'uqr'

const props = defineProps({
  text: { type: String, required: true },
  size: { type: Number, default: 208 },
  label: { type: String, default: 'Código QR' },
})

const qr = computed(() => {
  const { data, size } = encode(props.text, { ecc: 'M', border: 3 })
  let d = ''
  data.forEach((row, y) => row.forEach((dark, x) => { if (dark) d += `M${x} ${y}h1v1h-1z` }))
  return { d, n: size }
})
</script>

<template>
  <svg
    class="qr"
    :width="size"
    :height="size"
    :viewBox="`0 0 ${qr.n} ${qr.n}`"
    shape-rendering="crispEdges"
    role="img"
    :aria-label="label"
  >
    <rect :width="qr.n" :height="qr.n" fill="#fbf9ff" />
    <path :d="qr.d" fill="#120b2a" />
  </svg>
</template>

<style scoped>
.qr {
  display: block;
  border-radius: 12px;
  box-shadow: 0 0 0 1px var(--line-strong), var(--glow);
}
</style>
