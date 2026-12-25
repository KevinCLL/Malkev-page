// Aviso de cambios sin guardar, al cambiar de vista y al cerrar o recargar la pestaña.
//   const leave = warnUnsaved(() => dirty.value)
//   await leave(() => router.push('/catalogo'))   // sale sin preguntar (tras borrar, por ejemplo)
import { onBeforeUnmount, onMounted } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'

export function warnUnsaved(isDirty) {
  let quiet = false
  const stay = () => !quiet && isDirty() && !confirm('Hay cambios sin guardar. ¿Salir igualmente?')
  const onUnload = (e) => { if (!quiet && isDirty()) { e.preventDefault(); e.returnValue = '' } }
  onMounted(() => addEventListener('beforeunload', onUnload))
  onBeforeUnmount(() => removeEventListener('beforeunload', onUnload))
  onBeforeRouteLeave(() => !stay())
  onBeforeRouteUpdate((to, from) => to.path === from.path || !stay())
  return async (go) => {
    quiet = true
    try { await go() } finally { quiet = false }
  }
}
