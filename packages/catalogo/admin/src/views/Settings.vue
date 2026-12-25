<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { api, session, fmtDate, deviceName, plural, isAppCode, LOGIN_OUTCOMES } from '../api.js'
import { toast } from '../toast.js'
import AppIcon from '../components/AppIcon.vue'
import QrCode from '../components/QrCode.vue'

/* ---------- Contraseña ---------- */
const current = ref('')
const next = ref('')
const repeat = ref('')
const busy = ref(false)

async function change() {
  if (next.value !== repeat.value) return toast('Las dos contraseñas nuevas no coinciden.', 'error')
  busy.value = true
  try {
    await api.changePassword(current.value, next.value)
    current.value = next.value = repeat.value = ''
    toast('Contraseña cambiada. Las demás sesiones se han cerrado.')
    loadSessions()
  } catch (e) { toast(e.message, 'error') } finally { busy.value = false }
}

/* ---------- Verificación en dos pasos ---------- */
// off → password → scan → codes (y vuelta a off/on). Con TOTP activado: on → recovery | disable.
const step = ref('off')
const twoPass = ref('')
const twoCode = ref('')
const setup = ref(null)
const codes = ref([])
const working = ref(false)
const totp = computed(() => !!session.captain?.totp)
const secretGroups = computed(() => (setup.value?.secret || '').match(/.{1,4}/g)?.join(' ') ?? '')

function reset(to = 'off') {
  step.value = to
  twoPass.value = ''
  twoCode.value = ''
}
async function run(fn) {
  working.value = true
  try { await fn() } catch (e) { toast(e.message, 'error') } finally { working.value = false }
}
const startSetup = () => run(async () => {
  setup.value = await api.totpSetup(twoPass.value)
  reset('scan')
})
const confirmSetup = () => run(async () => {
  const r = await api.totpEnable(twoCode.value).catch((e) => { twoCode.value = ''; throw e })
  codes.value = r.recovery_codes
  setup.value = null
  reset('codes')
  toast('Verificación en dos pasos activada. Las demás sesiones se han cerrado.')
  loadSessions()
})
watch(twoCode, (v) => { if (step.value === 'scan' && isAppCode(v) && !working.value) confirmSetup() })
const regenerate = () => run(async () => {
  const r = await api.totpRecovery(twoPass.value)
  codes.value = r.recovery_codes
  reset('codes')
  toast('Códigos nuevos listos: los anteriores ya no valen.')
})
const disable = () => run(async () => {
  await api.totpDisable(twoPass.value, twoCode.value)
  reset('off')
  toast('Verificación en dos pasos desactivada.')
})

// Los códigos no se vuelven a ver: que no se pierdan por cambiar de pantalla o cerrar la pestaña sin querer.
const unsaved = () => step.value === 'codes' && !!session.captain
const onUnload = (e) => { if (unsaved()) e.preventDefault() }
onMounted(() => addEventListener('beforeunload', onUnload))
onBeforeUnmount(() => removeEventListener('beforeunload', onUnload))
onBeforeRouteLeave(() => !unsaved() || confirm('¿Has guardado los códigos de recuperación? No se vuelven a ver.'))

const copy = (text, what = 'Copiado.') => navigator.clipboard.writeText(text).then(() => toast(what), () => toast('No se ha podido copiar.', 'error'))
function download() {
  const text = [
    'Malkevnia · códigos de recuperación de la consola del capitán',
    `Cuenta: ${session.captain.username} · ${new Date().toLocaleString('es-ES')}`,
    'Cada código sirve una sola vez, en lugar del de la app.',
    '',
    ...codes.value,
    '',
  ].join('\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'malkevnia-codigos-de-recuperacion.txt' })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/* ---------- Sesiones y registro ---------- */
const sessions = ref([])
const events = ref([])
const allEvents = ref(false)
const shownEvents = computed(() => (allEvents.value ? events.value : events.value.slice(0, 6)))
async function loadSessions() {
  try { sessions.value = (await api.sessions()).sessions } catch (e) { toast(e.message, 'error') }
}
async function loadEvents() {
  try { events.value = (await api.loginEvents()).events } catch (e) { toast(e.message, 'error') }
}
async function close(s) {
  if (s.current && !confirm('Es la sesión en la que estás: se cerrará y tendrás que volver a entrar. ¿Seguimos?')) return
  try { await api.closeSession(s.id); s.current ? (session.captain = null) : loadSessions() } catch (e) { toast(e.message, 'error') }
}
async function closeOthers() {
  try {
    const { closed } = await api.closeOtherSessions()
    toast(closed ? `${plural(closed, 'sesión cerrada', 'sesiones cerradas')}.` : 'No había otras sesiones.')
    loadSessions()
  } catch (e) { toast(e.message, 'error') }
}
onMounted(() => { loadSessions(); loadEvents() })
</script>

<template>
  <div>
    <header class="view-head">
      <div>
        <p class="eyebrow">Camarote del capitán</p>
        <h1 class="page-title">Ajustes</h1>
        <p class="page-lead">Sesión iniciada como <strong>{{ session.captain.username }}</strong>.</p>
      </div>
    </header>

    <div class="cols">
      <!-- Verificación en dos pasos -->
      <section class="panel panel-pad stack wide">
        <div class="title-row">
          <h2 class="section-title"><AppIcon name="shield" :size="18" /> Verificación en dos pasos</h2>
          <span v-if="totp" class="pill pill-ok">Activada</span>
          <span v-else class="pill">Desactivada</span>
        </div>

        <template v-if="step === 'codes'">
          <p class="warn-box">
            Guarda estos códigos fuera del móvil (en tu gestor de contraseñas o en papel). Si pierdes el móvil, cada uno te deja
            entrar una vez en lugar del código de la app. <strong>Es la única vez que se ven.</strong>
          </p>
          <ol class="codes mono">
            <li v-for="c in codes" :key="c">{{ c }}</li>
          </ol>
          <div class="row">
            <button class="btn btn-sm" type="button" @click="copy(codes.join('\n'), 'Códigos copiados.')"><AppIcon name="copy" :size="14" /> Copiar</button>
            <button class="btn btn-sm" type="button" @click="download"><AppIcon name="download" :size="14" /> Descargar .txt</button>
            <button class="btn btn-sm btn-primary" type="button" @click="codes = []; reset(totp ? 'on' : 'off')"><AppIcon name="check" :size="14" /> Ya los he guardado</button>
          </div>
        </template>

        <template v-else-if="!totp">
          <p class="muted">
            Además de la contraseña, la consola te pedirá los seis números que da una app de códigos en el móvil
            (Aegis, 2FAS, Google Authenticator, 1Password…). Aunque alguien averiguara tu contraseña, sin el móvil no entraría.
          </p>
          <button v-if="step === 'off'" class="btn btn-primary" type="button" @click="reset('password')"><AppIcon name="shield" :size="15" /> Activar</button>

          <form v-else-if="step === 'password'" class="stack narrow" @submit.prevent="startSetup">
            <label class="field"><span>Para empezar, tu contraseña actual</span><input v-model="twoPass" class="input" type="password" autocomplete="current-password" required autofocus /></label>
            <div class="row">
              <button class="btn btn-primary" :disabled="working">Continuar</button>
              <button class="btn btn-ghost" type="button" @click="reset()">Cancelar</button>
            </div>
          </form>

          <form v-else-if="step === 'scan' && setup" class="scan" @submit.prevent="confirmSetup">
            <QrCode :text="setup.uri" label="Código QR para añadir Malkevnia a tu app de códigos" />
            <div class="stack">
              <p class="muted step-text"><strong>1.</strong> En la app, añade una cuenta nueva y escanea el código QR.</p>
              <p class="muted step-text">¿No puedes escanear? Escribe esta clave a mano (tipo «basado en tiempo»):</p>
              <p class="secret mono">
                <span>{{ secretGroups }}</span>
                <button class="btn btn-icon btn-ghost" type="button" aria-label="Copiar la clave" @click="copy(setup.secret, 'Clave copiada.')"><AppIcon name="copy" :size="15" /></button>
              </p>
              <label class="field">
                <span>2. Escribe el código que te da la app</span>
                <input v-model="twoCode" class="input otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" placeholder="000 000" required />
              </label>
              <div class="row">
                <button class="btn btn-primary" :disabled="working"><AppIcon name="check" :size="15" /> Activar</button>
                <button class="btn btn-ghost" type="button" @click="setup = null; reset()">Cancelar</button>
              </div>
            </div>
          </form>
        </template>

        <template v-else>
          <p class="muted">
            Al entrar se pide el código de tu app. Te quedan
            <strong :class="{ low: session.captain.recovery_left <= 3 }">{{ session.captain.recovery_left }}</strong>
            códigos de recuperación sin usar.
          </p>
          <div v-if="step === 'off' || step === 'on'" class="row">
            <button class="btn btn-sm" type="button" @click="reset('recovery')"><AppIcon name="key" :size="14" /> Códigos de recuperación nuevos</button>
            <button class="btn btn-sm btn-danger" type="button" @click="reset('disable')">Desactivar</button>
          </div>
          <form v-else-if="step === 'recovery'" class="stack narrow" @submit.prevent="regenerate">
            <p class="hint">Los que tengas ahora dejarán de valer.</p>
            <label class="field"><span>Tu contraseña actual</span><input v-model="twoPass" class="input" type="password" autocomplete="current-password" required autofocus /></label>
            <div class="row">
              <button class="btn btn-primary" :disabled="working">Generar</button>
              <button class="btn btn-ghost" type="button" @click="reset('on')">Cancelar</button>
            </div>
          </form>
          <form v-else-if="step === 'disable'" class="stack narrow" @submit.prevent="disable">
            <label class="field"><span>Tu contraseña actual</span><input v-model="twoPass" class="input" type="password" autocomplete="current-password" required autofocus /></label>
            <label class="field"><span>Un código de la app (o de recuperación)</span><input v-model="twoCode" class="input mono" autocomplete="one-time-code" required /></label>
            <div class="row">
              <button class="btn btn-danger" :disabled="working">Desactivar</button>
              <button class="btn btn-ghost" type="button" @click="reset('on')">Cancelar</button>
            </div>
          </form>
        </template>
      </section>

      <div class="col">
        <!-- Contraseña -->
        <form class="panel panel-pad stack" @submit.prevent="change">
          <h2 class="section-title"><AppIcon name="lock" :size="18" /> Cambiar contraseña</h2>
          <label class="field"><span>Contraseña actual</span><input v-model="current" class="input" type="password" autocomplete="current-password" required /></label>
          <label class="field"><span>Nueva (10 caracteres o más; mejor una frase)</span><input v-model="next" class="input" type="password" minlength="10" autocomplete="new-password" required /></label>
          <label class="field"><span>Repite la nueva</span><input v-model="repeat" class="input" type="password" minlength="10" autocomplete="new-password" required /></label>
          <button class="btn btn-primary" :disabled="busy"><AppIcon name="lock" :size="15" /> Cambiar</button>
        </form>

        <section class="panel panel-pad stack last">
          <h2 class="section-title">API pública</h2>
          <p class="muted">Lo que lee la web (Astro, la nave 3D…). Solo lectura, sin sesión; lo oculto y las notas privadas no salen.</p>
          <ul class="links mono">
            <li><a href="/api/v1/stats" target="_blank">/api/v1/stats</a></li>
            <li><a href="/api/v1/items?kind=book&amp;limit=5" target="_blank">/api/v1/items?kind=book</a></li>
            <li><a href="/api/v1/collections" target="_blank">/api/v1/collections</a></li>
            <li><a href="/api/v1/posts?limit=5" target="_blank">/api/v1/posts</a></li>
            <li><a href="/api/v1/tags" target="_blank">/api/v1/tags</a></li>
          </ul>
          <p class="hint">Documentación completa en <code>packages/catalogo/API.md</code>.</p>
        </section>
      </div>

      <div class="col">
        <!-- Sesiones -->
        <section class="panel panel-pad stack">
          <div class="title-row">
            <h2 class="section-title"><AppIcon name="monitor" :size="18" /> Sesiones abiertas</h2>
            <button v-if="sessions.length > 1" class="btn btn-sm" type="button" @click="closeOthers">Cerrar las demás</button>
          </div>
          <p class="hint">Caducan a los 30 días, o a los 7 si no se usan.</p>
          <ul class="list">
            <li v-for="s in sessions" :key="s.id" class="item">
              <div>
                <p class="name-row">
                  <strong>{{ deviceName(s.user_agent) }}</strong>
                  <span v-if="s.current" class="pill pill-ok">esta sesión</span>
                  <span v-if="s.mfa" class="pill" title="Se abrió con el código de la app">con código</span>
                </p>
                <p class="muted small">Desde {{ fmtDate(s.created_at, true) }} · última vez {{ fmtDate(s.last_seen_at, true) }}<template v-if="s.sender"> · <span class="mono">#{{ s.sender }}</span></template></p>
              </div>
              <button class="btn btn-sm btn-ghost" type="button" @click="close(s)">Cerrar</button>
            </li>
          </ul>
        </section>

        <!-- Registro de accesos -->
        <section class="panel panel-pad stack">
          <div class="title-row">
            <h2 class="section-title"><AppIcon name="log" :size="18" /> Registro de accesos</h2>
            <button class="btn btn-sm btn-ghost" type="button" @click="loadEvents">Actualizar</button>
          </div>
          <p class="hint">
            Los últimos intentos de entrar en la consola. Si ves «Contraseña correcta, pero sin el código» y no eras tú, alguien
            sabe tu contraseña: cámbiala. La almohadilla es la huella de la IP (no se guarda la IP).
          </p>
          <p v-if="!events.length" class="muted">Sin intentos registrados.</p>
          <ul class="list">
            <li v-for="e in shownEvents" :key="e.id" class="item event">
              <span class="dot" :class="(LOGIN_OUTCOMES[e.outcome] || [])[1]" aria-hidden="true"></span>
              <div>
                <strong>{{ (LOGIN_OUTCOMES[e.outcome] || [e.outcome])[0] }}</strong>
                <p class="muted small">
                  {{ fmtDate(e.created_at, true) }} · «{{ e.username }}» · {{ deviceName(e.user_agent) }}<template v-if="e.sender"> · <span class="mono">#{{ e.sender }}</span></template>
                </p>
              </div>
            </li>
          </ul>
          <button v-if="events.length > shownEvents.length" class="btn btn-sm btn-ghost" type="button" @click="allEvents = true">Ver los {{ events.length }} últimos</button>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cols {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}
.wide {
  grid-column: 1 / -1;
}
.col {
  display: grid;
  gap: 16px;
  align-content: start;
}
/* En una sola columna, lo de la cuenta va seguido y la API al final. */
@media (max-width: 760px) {
  .cols {
    grid-template-columns: minmax(0, 1fr);
  }
  .col {
    display: contents;
  }
  .last {
    order: 1;
  }
}
.stack {
  display: grid;
  gap: 12px;
  align-content: start;
}
.stack > .btn {
  justify-self: start;
}
.narrow {
  max-width: 420px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.title-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  justify-content: space-between;
}
.stack > .section-title {
  margin: 0;
}
.title-row .section-title {
  margin: 0;
  display: inline-flex;
  gap: 8px;
  align-items: center;
}
.muted {
  margin: 0;
}
.small {
  font-size: 13px;
  margin: 2px 0 0;
}
.low {
  color: var(--orchid);
}
.scan {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}
@media (max-width: 640px) {
  .scan {
    grid-template-columns: 1fr;
    justify-items: center;
  }
  .scan .stack {
    width: 100%;
  }
}
.step-text {
  margin: 0;
}
.secret {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin: 0;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  border: 1px dashed var(--line-strong);
  color: var(--lavender);
  font-size: 15px;
  letter-spacing: 0.08em;
  word-break: break-all;
}
.input.otp {
  font-family: var(--font-mono);
  font-size: 22px;
  letter-spacing: 0.3em;
  max-width: 240px;
}
.warn-box {
  margin: 0;
  padding: 12px 16px;
  border-radius: var(--radius-sm);
  border: 1px solid rgba(255, 207, 138, 0.4);
  background: rgba(255, 207, 138, 0.07);
  color: var(--text-soft);
}
.codes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 16px;
  letter-spacing: 0.06em;
}
.codes li {
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  background: rgba(6, 3, 16, 0.55);
  border: 1px solid var(--line);
  text-align: center;
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
}
.item {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  border-top: 1px solid var(--line);
}
.name-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: center;
  margin: 0;
}
.event {
  justify-content: flex-start;
}
.dot {
  flex: none;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--muted);
}
.dot.ok {
  background: var(--ok);
  box-shadow: 0 0 8px var(--ok);
}
.dot.warn {
  background: var(--amber);
  box-shadow: 0 0 8px var(--amber);
}
.dot.bad {
  background: var(--danger);
  box-shadow: 0 0 8px var(--danger);
}
.links {
  padding-left: 18px;
  font-size: 14px;
}
</style>
