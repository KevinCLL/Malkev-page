<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { api, pendingComments, plural, COMMENT_STATUSES, fmtDate } from '../api.js'
import { toast } from '../toast.js'
import Pager from '../components/Pager.vue'
import AppIcon from '../components/AppIcon.vue'

const status = ref('pending')
const sender = ref('')
const offset = ref(0)
const LIMIT = 30
const data = ref({ total: 0, comments: [], counts: {} })
const selected = ref(new Set())
const replying = ref(null)
const replyText = ref('')

let turn = 0
const load = async () => {
  const mine = ++turn
  try {
    const page = await api.comments({ status: status.value, sender: sender.value, limit: LIMIT, offset: offset.value })
    if (mine !== turn) return // llega tarde: ya se ha pedido otra pestaña
    data.value = page
    pendingComments.value = data.value.counts.pending || 0
    selected.value = new Set([...selected.value].filter((id) => data.value.comments.some((c) => c.id === id)))
    // Al moderar toda la última página, se pasa a la anterior en vez de enseñar una vacía.
    if (!data.value.comments.length && offset.value) { offset.value = Math.max(0, offset.value - LIMIT); return load() }
  } catch (e) { toast(e.message, 'error') }
}
watch([status, sender], () => { offset.value = 0; selected.value = new Set(); load() })
onMounted(load)

const DONE = { visible: 'Aprobado.', hidden: 'Ocultado.', spam: 'Marcado como spam.', pending: 'Devuelto a pendientes.' }
async function set(c, s) {
  try { await api.moderate(c.id, { status: s }); toast(DONE[s] || 'Hecho.'); load() } catch (e) { toast(e.message, 'error') }
}
async function remove(c) {
  if (!confirm('¿Borrar este comentario para siempre? Sus respuestas se borran con él.')) return
  try { await api.deleteComment(c.id); load() } catch (e) { toast(e.message, 'error') }
}
async function reply(c) {
  try { await api.reply(c.id, replyText.value); replying.value = null; replyText.value = ''; toast('Respuesta publicada.'); load() } catch (e) { toast(e.message, 'error') }
}
async function block(c) {
  if (!confirm(`¿Bloquear a quien escribe como «${c.author}»? Lo que tenga pendiente y lo que mande a partir de ahora irá directo a spam.`)) return
  try {
    const { moved } = await api.blockSender(c.id)
    toast(moved ? `Remitente bloqueado; ${plural(moved, 'pendiente pasa', 'pendientes pasan')} a spam.` : 'Remitente bloqueado.')
    load(); loadFilters()
  } catch (e) { toast(e.message, 'error') }
}

/* Selección y acciones en bloque */
const allSelected = computed(() => data.value.comments.length > 0 && data.value.comments.every((c) => selected.value.has(c.id)))
function toggle(id) {
  const s = new Set(selected.value)
  s.has(id) ? s.delete(id) : s.add(id)
  selected.value = s
}
const toggleAll = () => { selected.value = allSelected.value ? new Set() : new Set(data.value.comments.map((c) => c.id)) }
const BULK_DONE = {
  visible: ['comentario aprobado', 'comentarios aprobados'],
  hidden: ['comentario oculto', 'comentarios ocultos'],
  spam: ['comentario a spam', 'comentarios a spam'],
  delete: ['comentario borrado', 'comentarios borrados'],
}
async function bulk(s) {
  const ids = [...selected.value]
  if (s === 'delete' && !confirm(`¿Borrar ${plural(ids.length, 'comentario', 'comentarios')} para siempre (con sus respuestas)?`)) return
  try {
    const { count } = await api.moderateMany(ids, s === 'delete' ? { action: 'delete' } : { status: s })
    toast(`${plural(count, ...BULK_DONE[s])}.`)
    selected.value = new Set()
    load()
  } catch (e) { toast(e.message, 'error') }
}
async function emptySpam() {
  if (!confirm(`¿Vaciar la pestaña de spam? ${plural(data.value.counts.spam || 0, 'comentario se borra', 'comentarios se borran')} para siempre.`)) return
  try { const { count } = await api.emptySpam(); toast(`Spam vaciado: ${plural(count, 'comentario', 'comentarios')} menos.`); load() } catch (e) { toast(e.message, 'error') }
}

/* Remitente: la huella de su IP, con un color propio para reconocerlo de un vistazo */
const short = (hash) => (hash || '').slice(0, 6)
const hue = (hash) => parseInt((hash || '0').slice(0, 6), 16) % 360

/* Filtros antispam */
const showFilters = ref(false)
const blocklist = ref(null) // null: aún no ha llegado
const blocks = ref([])
async function loadFilters() {
  try {
    const filters = await api.commentFilters()
    blocks.value = filters.blocks
    blocklist.value ??= filters.blocklist // sin pisar lo que se esté escribiendo
  } catch (e) { toast(e.message, 'error') }
}
async function saveFilters() {
  try { ({ blocklist: blocklist.value, blocks: blocks.value } = await api.saveCommentFilters(blocklist.value)); toast('Palabras vetadas guardadas.') } catch (e) { toast(e.message, 'error') }
}
async function unblock(b) {
  try { await api.unblockSender(b.ip_hash); toast('Remitente desbloqueado.'); loadFilters(); load() } catch (e) { toast(e.message, 'error') }
}
watch(showFilters, (v) => v && loadFilters())
</script>

<template>
  <div>
    <header class="view-head">
      <div>
        <p class="eyebrow">Mensajes de la tripulación</p>
        <h1 class="page-title">Comentarios</h1>
        <p class="page-lead">Nada sale en la web hasta que lo apruebas. Lo que parece spam se aparta solo, con el motivo.</p>
      </div>
      <div class="actions">
        <button class="btn btn-sm" :class="{ 'btn-primary': showFilters }" type="button" @click="showFilters = !showFilters">
          <AppIcon name="shield" :size="14" /> Filtros antispam
        </button>
      </div>
    </header>

    <section v-if="showFilters" class="panel panel-pad filters">
      <form class="stack" @submit.prevent="saveFilters">
        <h2 class="section-title">Palabras vetadas</h2>
        <p class="hint">Una por línea. Si un comentario (o su nombre o su web) contiene alguna, va a spam. No distingue mayúsculas ni tildes.</p>
        <textarea v-model="blocklist" class="textarea mono" rows="6" placeholder="casino&#10;préstamos rápidos" :disabled="blocklist === null" />
        <div><button class="btn btn-sm btn-primary" :disabled="blocklist === null">Guardar</button></div>
      </form>
      <div class="stack">
        <h2 class="section-title">Remitentes bloqueados</h2>
        <p v-if="!blocks.length" class="hint">Ninguno. Usa «Bloquear» en un comentario para que lo que mande esa persona vaya directo a spam.</p>
        <ul class="blocks">
          <li v-for="b in blocks" :key="b.ip_hash">
            <span class="sender" :style="{ '--h': hue(b.ip_hash) }"><span class="dot" />#{{ short(b.ip_hash) }}</span>
            <span>{{ b.note || 'sin nombre' }} · {{ plural(b.comments, 'mensaje', 'mensajes') }} · desde {{ fmtDate(b.created_at) }}</span>
            <button class="btn btn-sm btn-ghost" type="button" @click="unblock(b)">Desbloquear</button>
          </li>
        </ul>
        <p class="hint">
          Además, siempre: van a spam los que llevan enlaces, los que tienen una web por nombre y los que copian el texto largo de
          otro. Por remitente hay un máximo de 5 envíos cada 10 minutos y de 10 sin revisar al día; por entrada, 30 a la hora.
        </p>
      </div>
    </section>

    <div class="chips">
      <button v-for="(l, k) in COMMENT_STATUSES" :key="k" class="chip" :class="{ active: status === k }" type="button" @click="status = k">
        {{ l }} <span class="n">{{ data.counts[k] || 0 }}</span>
      </button>
      <button v-if="status === 'spam' && data.counts.spam" class="btn btn-sm btn-ghost" type="button" @click="emptySpam">
        <AppIcon name="trash" :size="14" /> Vaciar spam
      </button>
    </div>

    <p v-if="sender" class="filter-note">
      Solo los de <span class="sender" :style="{ '--h': hue(sender) }"><span class="dot" />#{{ short(sender) }}</span>
      <button class="link-btn" type="button" @click="sender = ''">quitar filtro</button>
    </p>

    <div v-if="data.comments.length" class="bulk panel">
      <label class="check"><input type="checkbox" :checked="allSelected" :indeterminate="selected.size > 0 && !allSelected" @change="toggleAll" /> {{ selected.size ? plural(selected.size, 'seleccionado', 'seleccionados') : 'Seleccionar todo' }}</label>
      <template v-if="selected.size">
        <button v-if="status !== 'visible'" class="btn btn-sm btn-primary" type="button" @click="bulk('visible')"><AppIcon name="check" :size="14" /> Aprobar</button>
        <button v-if="status !== 'hidden'" class="btn btn-sm" type="button" @click="bulk('hidden')"><AppIcon name="eye-off" :size="14" /> Ocultar</button>
        <button v-if="status !== 'spam'" class="btn btn-sm" type="button" @click="bulk('spam')">Spam</button>
        <button class="btn btn-sm btn-ghost" type="button" @click="bulk('delete')"><AppIcon name="trash" :size="14" /> Borrar</button>
      </template>
    </div>

    <p v-if="!data.comments.length" class="panel panel-pad empty">Nada por aquí. Todo en calma.</p>
    <ul class="list">
      <li v-for="c in data.comments" :key="c.id" class="panel panel-pad" :class="{ picked: selected.has(c.id) }">
        <div class="head">
          <input type="checkbox" class="pick" :checked="selected.has(c.id)" :aria-label="`Seleccionar el comentario de ${c.author}`" @change="toggle(c.id)" />
          <div class="meta">
            <strong>{{ c.author }}</strong>
            <span v-if="c.is_captain" class="pill pill-ok">capitán</span>
            <button v-if="c.ip_hash" class="sender" type="button" :style="{ '--h': hue(c.ip_hash) }" :title="`Ver todo lo de este remitente (${c.sender_total})`" @click="sender = c.ip_hash.slice(0, 12)">
              <span class="dot" />#{{ short(c.ip_hash) }}<span v-if="c.sender_total > 1" class="n">{{ c.sender_total }}</span>
            </button>
            <span v-if="c.sender_blocked" class="pill pill-warn">bloqueado</span>
            <span class="muted">
              en <RouterLink :to="`/bitacora/${c.post_id}`">{{ c.post_title }}</RouterLink>
              <a :href="`/bitacora/${c.post_slug}#t-comentarios`" target="_blank" rel="noopener" class="ext" title="Ver la entrada en la web"><AppIcon name="external" :size="13" /></a>
              · {{ fmtDate(c.created_at, true) }}
            </span>
            <span v-if="c.email" class="muted mono">{{ c.email }}</span>
            <a v-if="c.website" :href="c.website" target="_blank" rel="noopener nofollow ugc" class="muted">{{ c.website }}</a>
          </div>
        </div>
        <p v-if="c.status === 'spam' && c.spam_reason" class="reason">Spam: {{ c.spam_reason }}</p>
        <blockquote v-if="c.parent_id" class="parent">
          Responde a <strong>{{ c.parent_author }}</strong>: «{{ c.parent_body }}{{ (c.parent_body || '').length >= 160 ? '…' : '' }}»
        </blockquote>
        <p class="body">{{ c.body }}</p>
        <div class="ops">
          <button v-if="c.status !== 'visible'" class="btn btn-sm btn-primary" type="button" @click="set(c, 'visible')"><AppIcon name="check" :size="14" /> Aprobar</button>
          <button v-if="c.status !== 'hidden'" class="btn btn-sm" type="button" @click="set(c, 'hidden')"><AppIcon name="eye-off" :size="14" /> Ocultar</button>
          <button v-if="c.status !== 'spam'" class="btn btn-sm" type="button" @click="set(c, 'spam')">Spam</button>
          <button v-if="!c.is_captain" class="btn btn-sm" type="button" @click="replying = replying === c.id ? null : c.id"><AppIcon name="comment" :size="14" /> Responder</button>
          <button v-if="c.ip_hash && !c.sender_blocked" class="btn btn-sm btn-danger" type="button" @click="block(c)"><AppIcon name="ban" :size="14" /> Bloquear</button>
          <button class="btn btn-sm btn-ghost" type="button" aria-label="Borrar" @click="remove(c)"><AppIcon name="trash" :size="14" /></button>
        </div>
        <form v-if="replying === c.id" class="reply" @submit.prevent="reply(c)">
          <textarea v-model="replyText" class="textarea" rows="3" :aria-label="`Tu respuesta a ${c.author}`" placeholder="Tu respuesta (al responder, el comentario queda aprobado)" required />
          <button class="btn btn-sm btn-primary">Publicar respuesta</button>
        </form>
      </li>
    </ul>
    <Pager v-if="data.total > LIMIT" :total="data.total" :limit="LIMIT" :offset="offset" @go="(o) => { offset = o; load() }" />
  </div>
</template>

<style scoped>
.list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 12px;
}
.list > li.picked {
  border-color: var(--violet);
}
.head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}
.pick {
  margin-top: 2px;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  font-size: 14px;
}
.ext {
  margin-left: 4px;
  color: var(--muted);
}
.body {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  margin: 10px 0 14px;
  color: var(--text-soft);
}
.reason {
  margin: 10px 0 0;
  font-size: 13px;
  color: var(--amber);
}
.parent {
  margin: 10px 0 0;
  padding: 4px 12px;
  border-left: 2px solid var(--line-strong);
  color: var(--muted);
  font-size: 14px;
}
.ops {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.reply {
  display: grid;
  gap: 8px;
  margin-top: 12px;
  justify-items: start;
}
.sender {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: transparent;
  color: var(--text-soft);
  font: 12px var(--font-mono);
  cursor: pointer;
}
.sender .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: hsl(var(--h) 75% 72%);
}
.sender .n {
  color: var(--muted);
}
.bulk {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 10px 16px;
  margin-bottom: 12px;
}
.bulk .check {
  margin-right: auto;
}
.filter-note {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 0 0 12px;
  color: var(--muted);
}
.link-btn {
  background: none;
  border: 0;
  padding: 0;
  color: var(--lavender);
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.filters {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
  gap: 24px;
  margin-bottom: 16px;
}
.stack {
  display: grid;
  gap: 10px;
  align-content: start;
}
.stack .section-title,
.stack .hint {
  margin: 0;
}
.blocks {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
}
.blocks li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  font-size: 14px;
}
.blocks .sender {
  cursor: default;
}
</style>
