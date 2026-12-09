<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'

const props = defineProps({ projectId: { type: Number, default: 0 } })
const router = useRouter()
const entries = ref([])
const loading = ref(false)
const error = ref('')
const types = [
  { key: 'error', path: 'errors', title: 'Errores registrados', singular: 'error', icon: '⌁', tone: 'amber' },
  { key: 'configuration', path: 'configurations', title: 'Configuraciones', singular: 'configuración', icon: '⚙', tone: 'blue' },
  { key: 'adr', path: 'adr-decisions', routePath: 'adrs', title: 'Decisiones de arquitectura', singular: 'ADR', icon: '◈', tone: 'violet' },
]
const counts = computed(() => Object.fromEntries(types.map(type => [type.key, entries.value.filter(x => x.type === type.key).length])))
const recent = computed(() => [...entries.value].sort((a, b) => new Date(b.registryDate) - new Date(a.registryDate)).slice(0, 5))

async function load() {
  if (!props.projectId) return
  loading.value = true; error.value = ''
  try {
    const lists = await Promise.all(types.map(async type => (await api(`/${type.path}/project/${props.projectId}`)).map(item => ({ ...item, type: type.key }))))
    entries.value = lists.flat()
  } catch (e) { error.value = e.message }
  finally { loading.value = false }
}

function create(type = 'error') { router.push({ path: '/entry/new', query: { type } }) }
function detail(item) { router.push(`/entry/${item.type}/${item.id}`) }
function formatted(date) { return date ? new Date(date).toLocaleDateString('es', { day: 'numeric', month: 'short' }) : 'Reciente' }
watch(() => props.projectId, load)
onMounted(load)
</script>

<template>
  <section class="page-wrap home-page">
    <div class="page-heading home-heading">
      <div><span class="eyebrow">MI ESPACIO</span><h1>Tu conocimiento, conectado.</h1><p>Guarda lo que resolviste. Encuéntralo cuando lo necesites.</p></div>
      <button class="button button-dark mobile-create" @click="create()">＋ Nueva entrada</button>
    </div>
    <div v-if="error" class="notice notice-error"><span>{{ error }}</span><button class="button button-small" @click="load">Reintentar</button></div>
    <div class="stat-grid">
      <button v-for="(type, index) in types" :key="type.key" class="stat-card" @click="router.push(`/library/${type.routePath || type.path}`)">
        <span class="stat-top"><span :class="['stat-icon', type.tone]">{{ type.icon }}</span><span class="stat-arrow">↗</span></span>
        <strong>{{ String(counts[type.key] || 0).padStart(2, '0') }}</strong><span>{{ type.title }}</span><small>{{ index === 0 ? 'Soluciones que puedes recuperar' : index === 1 ? 'Recetas técnicas reutilizables' : 'Decisiones con su contexto' }}</small>
      </button>
    </div>
    <div class="content-columns">
      <section class="panel recent-panel">
        <div class="section-heading"><div><span class="eyebrow">TU BIBLIOTECA</span><h2>Actividad reciente</h2></div><RouterLink to="/library/errors" class="text-link">Ver biblioteca <span>↗</span></RouterLink></div>
        <div v-if="loading" class="empty-state">Cargando tus entradas…</div>
        <button v-for="item in recent" v-else :key="`${item.type}-${item.id}`" class="entry-row" @click="detail(item)">
          <span :class="['row-icon', item.type]">{{ item.type === 'error' ? '⌁' : item.type === 'configuration' ? '⚙' : '◈' }}</span>
          <span class="entry-row-main"><span class="entry-kind">{{ item.type === 'error' ? `ERROR · ${item.status || 'PENDIENTE'}` : item.type === 'configuration' ? 'CONFIGURACIÓN · RECETA TÉCNICA' : `ADR · ${item.status || 'PROPUESTA'}` }}</span><b>{{ item.errorTitle || item.title }}</b><small>{{ item.registryUserName || 'Tu espacio' }} · {{ (item.tags || []).slice(0, 2).join(' · ') || 'Conocimiento técnico' }}</small></span>
          <time>{{ formatted(item.registryDate) }}</time><span class="row-arrow">↗</span>
        </button>
        <div v-if="!loading && !recent.length" class="empty-state"><span class="empty-icon">✳</span><b>Tu biblioteca comienza aquí</b><p>Registra la primera idea que quieras recordar.</p><button class="button button-outline" @click="create()">＋ Crear una entrada</button></div>
      </section>
      <aside class="side-stack">
        <section class="quick-panel"><span class="eyebrow">CAPTURA UNA IDEA</span><h2>Documenta antes de olvidarlo.</h2><p>El conocimiento vale más cuando puedes volver a él.</p><button class="quick-link" @click="create('error')"><span class="quick-icon amber">⌁</span>Registrar un error <b>＋</b></button><button class="quick-link" @click="create('configuration')"><span class="quick-icon blue">⚙</span>Guardar configuración <b>＋</b></button><button class="quick-link" @click="create('adr')"><span class="quick-icon violet">◈</span>Registrar un ADR <b>＋</b></button></section>
        <section class="insight-panel"><span class="insight-spark">✳</span><h3>No empieces desde cero.</h3><p>Relaciona un error con la configuración o decisión que lo originó.</p><RouterLink to="/library/errors" class="text-link">Explorar biblioteca <span>→</span></RouterLink></section>
        <section class="quote-panel"><span>“</span><p>Un buen sistema de conocimiento no almacena respuestas: conserva el camino para encontrarlas.</p></section>
      </aside>
    </div>
  </section>
</template>
