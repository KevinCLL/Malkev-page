// Qué vista está montada. Cambia con la dirección, salvo cuando algo nuevo se guarda por primera vez: pasa de
// /…/nueva a la suya y sigue siendo la misma vista, para no perder el cursor ni lo que se esté escribiendo.
import { nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

let keep = false

export function useViewKey() {
  const route = useRoute()
  const key = ref(0)
  watch(() => route.path, () => {
    if (!keep) key.value++
    keep = false
  })
  return key
}

export async function replaceInPlace(router, to) {
  keep = true
  if (await router.replace(to)) keep = false // no ha llegado a cambiar de dirección
  await nextTick()
}
