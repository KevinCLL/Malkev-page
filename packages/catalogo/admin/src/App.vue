<script setup>
import { nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api, session, pendingComments, plural, isAppCode } from './api.js'
import { toasts, toast } from './toast.js'
import { useViewKey } from './view.js'
import AppIcon from './components/AppIcon.vue'
import StarField from './components/StarField.vue'

const route = useRoute()
const viewKey = useViewKey()
const menuOpen = ref(false)

const links = [
  { to: '/', label: 'Puente', icon: 'compass', exact: true },
  { to: '/catalogo', label: 'Catálogo', icon: 'grid' },
  { to: '/colecciones', label: 'Colecciones', icon: 'rows' },
  { to: '/etiquetas', label: 'Etiquetas', icon: 'tag' },
  { to: '/bitacora', label: 'Bitácora', icon: 'log' },
  { to: '/comentarios', label: 'Comentarios', icon: 'comment', badge: true },
  { to: '/ajustes', label: 'Ajustes', icon: 'lock' },
]
const isActive = (l) => (l.exact ? route.path === l.to : route.path.startsWith(l.to))

async function refreshBadge() {
  if (!session.captain) return
  try { pendingComments.value = (await api.stats()).blog.pending_comments || 0 } catch {}
}

onMounted(async () => {
  try { await api.auth() } catch (e) { session.loaded = true; toast(e.message, 'error') }
  refreshBadge()
})
watch(() => route.fullPath, () => { menuOpen.value = false; refreshBadge() })
watch(() => session.captain, refreshBadge)

/* Inicio de sesión: contraseña y, si la cuenta lo tiene activado, el código de la app (o uno de recuperación) */
const username = ref('capitan')
const password = ref('')
const busy = ref(false)
const challenge = ref(null)
const code = ref('')
const useRecovery = ref(false)
const codeInput = ref(null)
let challengeAt = 0
const CHALLENGE_MS = 4.5 * 60 * 1000 // el servidor lo da por caducado a los 5 minutos

async function login() {
  busy.value = true
  try {
    const r = await api.login(username.value, password.value)
    password.value = ''
    if (r.totp_required) {
      challenge.value = r.challenge
      challengeAt = Date.now()
      code.value = ''
      useRecovery.value = false
    }
  } catch (e) {
    toast(e.message, 'error')
  } finally {
    busy.value = false
  }
}
function restart() {
  challenge.value = null
  code.value = ''
}
// El cursor va solo al campo del código, y el código se manda en cuanto están los seis números.
watch([challenge, useRecovery], () => challenge.value && nextTick(() => codeInput.value?.focus()))
watch(code, (v) => { if (!useRecovery.value && isAppCode(v)) verify() })
async function verify() {
  if (busy.value) return
  if (Date.now() - challengeAt > CHALLENGE_MS) {
    restart()
    return toast('Ha pasado demasiado rato: vuelve a escribir la contraseña.', 'error')
  }
  busy.value = true
  try {
    await api.loginCode(challenge.value, code.value)
    const left = session.captain?.recovery_left
    restart()
    if (left != null && left <= 3) toast(`Te ${left === 1 ? 'queda' : 'quedan'} ${plural(left, 'código', 'códigos')} de recuperación. Genera otros en Ajustes.`, 'error')
  } catch (e) {
    code.value = ''
    toast(e.message, 'error')
  } finally {
    busy.value = false
    nextTick(() => codeInput.value?.focus())
  }
}
async function logout() {
  try {
    await api.logout()
    toast('Sesión cerrada. Buen viaje.')
  } catch (e) { toast(e.message, 'error') }
}
</script>

<template>
  <StarField />

  <main v-if="!session.loaded" class="boot"><p class="readout"><span class="dot-live"></span>Conectando con la consola…</p></main>

  <main v-else-if="!session.captain" class="login-wrap">
    <form v-if="!challenge" class="panel panel-pad login" @submit.prevent="login">
      <p class="eyebrow">La Malkevnia</p>
      <h1 class="page-title">Consola del capitán</h1>
      <template v-if="session.configured">
        <label class="field">
          <span class="label">Usuario</span>
          <input v-model="username" class="input" autocomplete="username" required />
        </label>
        <label class="field">
          <span class="label">Contraseña</span>
          <input v-model="password" class="input" type="password" autocomplete="current-password" required autofocus />
        </label>
        <button class="btn btn-primary" :disabled="busy">
          <AppIcon name="lock" :size="16" /> {{ busy ? 'Comprobando…' : 'Entrar' }}
        </button>
      </template>
      <p v-else class="muted">
        Aún no hay cuenta de capitán. Créala en el servidor con
        <code>npm run capitan</code> (o con <code>ADMIN_PASSWORD</code> en el <code>.env</code>) y recarga.
      </p>
    </form>

    <form v-else class="panel panel-pad login" @submit.prevent="verify">
      <p class="eyebrow">Segundo paso</p>
      <h1 class="page-title">Código de verificación</h1>
      <p class="muted login-help">
        <template v-if="!useRecovery">Abre tu app de códigos y escribe los seis números de Malkevnia.</template>
        <template v-else>Escribe uno de tus códigos de recuperación. Cada uno sirve una sola vez.</template>
      </p>
      <label v-if="!useRecovery" class="field">
        <span class="label">Código</span>
        <input
          ref="codeInput" v-model="code" class="input otp" inputmode="numeric" autocomplete="one-time-code"
          pattern="[0-9 ]{6,7}" maxlength="7" placeholder="000 000" required
        />
      </label>
      <label v-else class="field">
        <span class="label">Código de recuperación</span>
        <input
          ref="codeInput" v-model="code" class="input mono" autocomplete="off" autocapitalize="off" spellcheck="false"
          placeholder="xxxx-xxxx-xxxx" required
        />
      </label>
      <button class="btn btn-primary" :disabled="busy">
        <AppIcon name="shield" :size="16" /> {{ busy ? 'Comprobando…' : 'Verificar' }}
      </button>
      <div class="login-links">
        <button type="button" class="link-btn" @click="useRecovery = !useRecovery; code = ''">
          {{ useRecovery ? 'Usar el código de la app' : '¿Sin el móvil? Usa un código de recuperación' }}
        </button>
        <button type="button" class="link-btn" @click="restart">Volver</button>
      </div>
    </form>
  </main>

  <div v-else class="shell">
    <aside class="side panel" :class="{ open: menuOpen }">
      <div class="brand">
        <span class="brand-mark"><AppIcon name="ship" :size="22" /></span>
        <div>
          <p class="brand-name">Malkevnia</p>
          <p class="readout">Consola del capitán</p>
        </div>
        <button class="btn btn-icon btn-ghost menu-btn" type="button" aria-label="Menú" @click="menuOpen = !menuOpen">
          <AppIcon :name="menuOpen ? 'close' : 'rows'" />
        </button>
      </div>
      <nav>
        <RouterLink v-for="l in links" :key="l.to" :to="l.to" class="nav-link" :class="{ active: isActive(l) }">
          <AppIcon :name="l.icon" :size="17" />
          <span>{{ l.label }}</span>
          <span v-if="l.badge && pendingComments" class="badge">{{ pendingComments }}</span>
        </RouterLink>
      </nav>
      <div class="side-actions">
        <RouterLink to="/bitacora/nueva" class="btn btn-primary"><AppIcon name="edit" :size="16" /> Escribir</RouterLink>
        <RouterLink to="/catalogo/nuevo" class="btn"><AppIcon name="plus" :size="16" /> Añadir al catálogo</RouterLink>
      </div>
      <div class="side-foot">
        <p class="readout"><span class="dot-live"></span>{{ session.captain.username }} a bordo</p>
        <button type="button" class="nav-link small" @click="logout"><AppIcon name="arrow-left" :size="15" /> Cerrar sesión</button>
      </div>
    </aside>
    <section class="main">
      <RouterView :key="viewKey" />
    </section>
  </div>

  <div class="toasts" aria-live="polite">
    <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">{{ t.message }}</div>
  </div>
</template>

<style scoped>
/* Segundo paso del inicio de sesión */
.login-help {
  margin: -8px 0 0;
}
.input.otp {
  font-family: var(--font-mono);
  font-size: 26px;
  letter-spacing: 0.35em;
  text-align: center;
}
.login-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
}
.link-btn {
  background: none;
  border: 0;
  padding: 0;
  color: var(--lavender);
  font-size: 14px;
  cursor: pointer;
  text-decoration: underline;
  text-decoration-color: var(--line-strong);
  text-underline-offset: 3px;
}
.link-btn:hover {
  color: #fff;
}
</style>
