<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { session } from '../api'

const route = useRoute()
const router = useRouter()
const item = ref(null)
const loading = ref(false)
const error = ref('')
const meta = computed(() => ({ error: { path: 'errors', label: 'Error', icon: '⌁' }, configuration: { path: 'configurations', label: 'Configuración', icon: '⚙' }, adr: { path: 'adr-decisions', label: 'Decisión de arquitectura', icon: '◈' } })[String(route.params.type)] || { path: 'errors', label: 'Entrada', icon: '⌁' })
const heading = computed(() => item.value?.errorTitle || item.value?.title || 'Entrada')
const history = computed(() => { try { return JSON.parse(item.value?.historyJson || '[]') } catch { return [] } })
const related = ref([])
const linkedItems = ref([])
const activeTab = ref('detail')
const isAdmin = computed(() => session.user?.role === 'Admin')

async function load() {
  loading.value = true; error.value = ''
  try {
    item.value = await api(`/${meta.value.path}/${route.params.id}`)
    const ids = item.value.relatedEntries || []
    related.value = ids.map(key => {
      const [type, id] = String(key).split(':')
      return { id, type, title: `Entrada ${id}`, path: { error: 'errors', configuration: 'configurations', adr: 'adr-decisions' }[type] }
    })
    const sources = [['error', 'errors'], ['configuration', 'configurations'], ['adr', 'adr-decisions']]
    const lists = await Promise.all(sources.map(async ([type, path]) => {
      try { return (await api(`/${path}/project/${item.value.projectId}`)).map(entry => ({ ...entry, type, title: entry.errorTitle || entry.title, path })) }
      catch (e) { window.dispatchEvent(new CustomEvent('background-error', { detail: e.message })); return [] }
    }))
    linkedItems.value = lists.flat()
    related.value = related.value.map(entry => ({ ...entry, title: linkedItems.value.find(value => value.type === entry.type && String(value.id) === entry.id)?.title || entry.title }))
  } catch (e) { error.value = e.message }
  finally { loading.value = false }
}
function formatted(value) { return value ? new Date(value).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Reciente' }
function displayStatus(value) { return ({ Pending: 'Pendiente', Resolved: 'Resuelto', Proposed: 'Propuesta', Accepted: 'Aceptada', Rejected: 'Rechazada', Superseded: 'Reemplazada' })[value] || value || 'Documentado' }
async function updateRelated(event) {
  const keys = [...new Set([...(item.value.relatedEntries || []), event.target.value].filter(Boolean))]
  const payload = { ...item.value, relatedEntries: keys }
  try {
    await api(`/${meta.value.path}/${item.value.id}`, { method: 'PUT', body: JSON.stringify(payload) })
    await load()
  } catch (e) { error.value = e.message }
  finally { event.target.value = '' }
}
async function toggleFavorite() {
  const updated = { ...item.value, isFavorite: !item.value.isFavorite }
  try {
    await api(`/${meta.value.path}/${item.value.id}`, { method: 'PUT', body: JSON.stringify(updated) })
    item.value = updated
  } catch (e) { error.value = e.message }
}
async function remove() {
  if (!item.value || !confirm('¿Eliminar esta entrada? Esta acción no se puede deshacer.')) return
  try { await api(`/${meta.value.path}/${item.value.id}`, { method: 'DELETE' }); router.replace(`/library/${meta.value.path}`) }
  catch (e) { error.value = e.message }
}
watch(() => [route.params.type, route.params.id], load)
onMounted(load)
</script>

<template>
  <section class="page-wrap detail-page">
    <div class="breadcrumb"><RouterLink to="/">Mi espacio</RouterLink><span>/</span><RouterLink :to="`/library/${meta.path}`">{{ meta.label }}</RouterLink><span>/</span><span>{{ item?.id ? `#${item.id}` : 'Detalle' }}</span></div>
    <div v-if="error" class="notice notice-error"><span>{{ error }}</span><button class="button button-small" @click="load">Reintentar</button></div>
    <div v-if="loading" class="panel empty-state">Cargando entrada…</div>
    <template v-else-if="item">
      <div class="detail-heading"><div><div class="detail-kicker"><span :class="['type-badge', route.params.type]">{{ meta.label }}</span><span>·</span><span>{{ item.registryUserName || 'Tu espacio' }}</span><span>·</span><time>{{ formatted(item.registryDate) }}</time></div><h1>{{ heading }}</h1><p>Actualizado recientemente <span class="verified-mark">✓</span></p></div><button class="button button-outline" @click="router.push({ path: '/entry/new', query: { type: route.params.type, id: item.id, projectId: item.projectId } })">✎ Editar</button></div>
      <nav class="detail-tabs"><button :class="{ active: activeTab === 'detail' }" @click="activeTab = 'detail'">{{ route.params.type === 'adr' ? 'Decisión' : 'Detalle' }}</button><button :class="{ active: activeTab === 'history' }" @click="activeTab = 'history'">Historial <span>{{ history.length }}</span></button></nav>
       <div v-if="activeTab === 'history'" class="panel history-panel"><span class="eyebrow">HISTORIAL DE CAMBIOS</span><div v-if="history.length" v-for="(entry, index) in history" :key="index" class="history-row"><span class="status-dot is-online"></span><span>{{ typeof entry === 'string' ? entry : `${entry.action} · ${entry.user} · ${formatted(entry.at)}` }}</span></div><p v-else class="muted-copy">Aún no hay cambios registrados.</p></div>
      <div v-else class="detail-layout"><article class="detail-content">
        <template v-if="route.params.type === 'error'"><section class="detail-section"><span class="eyebrow">QUÉ OCURRIÓ</span><p class="detail-copy">{{ item.errorMessage || 'No se agregó una descripción del problema.' }}</p><div v-if="item.errorOrigin" class="code-block"><div class="code-label">MENSAJE DE ERROR</div><pre>{{ item.errorOrigin }}</pre></div></section><section v-if="item.rootCause" class="detail-section"><span class="eyebrow">CAUSA RAÍZ</span><p class="detail-copy">{{ item.rootCause }}</p></section><section class="detail-section"><span class="eyebrow">SOLUCIÓN DOCUMENTADA</span><p class="detail-copy">{{ item.errorSolution }}</p></section></template>
        <template v-else-if="route.params.type === 'configuration'"><section class="detail-section"><span class="eyebrow">OBJETIVO</span><p class="detail-copy">{{ item.objective }}</p></section><section class="detail-section"><span class="eyebrow">CONTEXTO</span><p class="detail-copy">{{ item.context }}</p></section><section class="detail-section"><span class="eyebrow">REQUISITOS</span><p class="detail-copy">{{ item.prerequisites || 'No se agregaron requisitos.' }}</p></section><section class="detail-section"><span class="eyebrow">CONFIGURACIÓN</span><div class="code-block"><pre>{{ item.detail }}</pre></div></section><section v-if="item.instructions" class="detail-section"><span class="eyebrow">PUESTA EN MARCHA</span><p class="detail-copy">{{ item.instructions }}</p></section></template>
        <template v-else><section class="detail-section"><span class="eyebrow">CONTEXTO</span><p class="detail-copy">{{ item.context || 'Sin contexto adicional.' }}</p></section><section class="detail-section"><span class="eyebrow">DECISIÓN</span><p class="detail-copy">{{ item.decisionTaken }}</p></section><section class="detail-section"><span class="eyebrow">ANÁLISIS REALIZADO</span><p class="detail-copy">{{ item.analysis }}</p></section><section class="detail-section"><span class="eyebrow">ALTERNATIVAS</span><p class="detail-copy">{{ item.alternatives || 'No se documentaron alternativas.' }}</p></section><section class="detail-section"><span class="eyebrow">CONSECUENCIAS</span><p class="detail-copy">{{ item.consequences || 'Sin consecuencias registradas.' }}</p></section></template>
      </article><aside class="detail-aside"><section class="detail-side-card"><span class="eyebrow">PROPIEDADES</span><label class="property-label">ESTADO</label><span class="status-pill">{{ displayStatus(item.status) }}</span><label class="property-label">ENTORNO</label><span>{{ item.environment || item.context || 'Workspace personal' }}</span><label class="property-label">ETIQUETAS</label><div class="card-tags"><span v-for="tag in item.tags || []" :key="tag"># {{ tag }}</span><span v-if="!item.tags?.length">Sin etiquetas</span></div><button class="favorite-toggle" :aria-pressed="item.isFavorite" @click="toggleFavorite">{{ item.isFavorite ? '★ En favoritos' : '☆ Añadir a favoritos' }}</button></section><section class="detail-side-card"><span class="eyebrow">CONOCIMIENTO CONECTADO</span><div v-if="related.length"><button v-for="entry in related" :key="`${entry.type}-${entry.id}`" class="related-row" @click="router.push(`/entry/${entry.type}/${entry.id}`)">{{ entry.title }} <span>↗</span></button></div><p v-else class="muted-copy">Aún no hay entradas relacionadas.</p><label class="property-label" for="related-entry">AÑADIR RELACIÓN</label><select id="related-entry" class="text-input related-select" @change="updateRelated"><option value="">Vincular entrada…</option><option v-for="entry in linkedItems.filter(value => !(item.relatedEntries || []).includes(`${value.type}:${value.id}`) && !(value.type === route.params.type && value.id === item.id))" :key="`${entry.type}:${entry.id}`" :value="`${entry.type}:${entry.id}`">{{ entry.type === 'error' ? 'Error' : entry.type === 'configuration' ? 'Configuración' : 'ADR' }} · {{ entry.title }}</option></select></section><button class="delete-link" @click="remove">Eliminar entrada</button></aside></div>
      <div class="detail-sync"><span class="status-dot is-online"></span> Guardado y sincronizado <span>·</span> {{ formatted(item.registryDate) }}</div>
    </template>
  </section>
</template>
