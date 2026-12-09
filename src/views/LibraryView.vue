<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api'

const props = defineProps({ projectId: { type: Number, default: 0 }, searchQuery: { type: String, default: '' }, moduleType: { type: String, default: '' } })
const route = useRoute()
const router = useRouter()
const items = ref([])
const loading = ref(false)
const error = ref('')
const projectFilter = ref('all')
const typeMeta = {
  errors: { type: 'error', path: 'errors', title: 'Errores', icon: '⌁', description: 'Soluciones que tú ya encontraste.' },
  configurations: { type: 'configuration', path: 'configurations', title: 'Configuraciones', icon: '⚙', description: 'Recetas técnicas para volver a usar.' },
  adrs: { type: 'adr', path: 'adr-decisions', title: 'Decisiones de arquitectura', icon: '◈', description: 'El porqué detrás de cada decisión.' },
  'adr-decisions': { type: 'adr', path: 'adr-decisions', title: 'Decisiones de arquitectura', icon: '◈', description: 'El porqué detrás de cada decisión.' },
  favorites: { title: 'Favoritos', icon: '☆', description: 'Entradas que guardaste para volver a ellas.' },
  search: { title: 'Resultados de búsqueda', icon: '⌕', description: 'Todo lo relacionado con tu búsqueda.' },
}
const current = computed(() => typeMeta[String(route.params.type)] || typeMeta[props.moduleType] || typeMeta.errors)
const filtered = computed(() => {
  let list = items.value
  if (route.params.type === 'favorites') list = list.filter(x => x.isFavorite)
  if (props.searchQuery) {
    const query = props.searchQuery.toLowerCase()
    list = list.filter(x => Object.values(x).some(value => typeof value === 'string' && value.toLowerCase().includes(query)) || (x.tags || []).some(tag => tag.toLowerCase().includes(query)))
  }
  if (projectFilter.value !== 'all') list = list.filter(item => String(item.projectId) === projectFilter.value)
  return [...list].sort((a, b) => new Date(b.registryDate) - new Date(a.registryDate))
})

async function load() {
  if (!props.projectId) { items.value = []; return }
  loading.value = true; error.value = ''
  const targets = ['search', 'favorites'].includes(String(route.params.type)) ? ['errors', 'configurations', 'adrs'] : [String(route.params.type) === 'adr-decisions' ? 'adrs' : String(route.params.type)]
  try {
    const lists = await Promise.all(targets.map(async key => {
      const meta = typeMeta[key]
      const suffix = route.params.type === 'favorites' ? '/favorites' : ''
      return (await api(`/${meta.path}/project/${props.projectId}${suffix}`)).map(item => ({ ...item, type: meta.type }))
    }))
    items.value = lists.flat()
  } catch (e) { error.value = e.message; items.value = [] }
  finally { loading.value = false }
}
function title(item) { return item.errorTitle || item.title }
function summary(item) { return item.errorMessage || item.objective || item.context || item.analysis || item.decisionTaken || 'Sin descripción disponible.' }
function view(item) { router.push(`/entry/${item.type}/${item.id}`) }
function create() {
  const type = current.value.type || 'error'
  router.push({ path: '/entry/new', query: { type } })
}
function date(value) { return value ? new Date(value).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Reciente' }
watch(() => [props.projectId, props.moduleType, route.params.type], load)
onMounted(load)
</script>

<template>
  <section class="page-wrap library-page">
    <div class="breadcrumb"><RouterLink to="/">Mi espacio</RouterLink><span>/</span><span>Biblioteca</span><span>/</span><span>{{ current.title }}</span></div>
    <div class="page-heading library-heading"><div class="library-title"><span :class="['heading-icon', current.type]">{{ current.icon }}</span><div><span class="eyebrow">BIBLIOTECA / CONOCIMIENTO</span><h1>{{ current.title }}</h1><p>{{ current.description }}</p></div></div><button class="button button-dark" @click="create">＋ Nueva entrada</button></div>
    <div class="filter-bar"><label><span>Workspace</span><select v-model="projectFilter" aria-label="Filtrar por proyecto"><option value="all">Todos los proyectos</option><option :value="String(projectId)">Proyecto actual</option></select></label><label><span>Orden</span><select aria-label="Ordenar entradas"><option>Más recientes</option></select></label><span class="result-count">{{ filtered.length }} {{ filtered.length === 1 ? 'entrada' : 'entradas' }}</span></div>
    <div v-if="error" class="notice notice-error"><span>{{ error }}</span><button class="button button-small" @click="load">Reintentar</button></div>
    <div class="library-layout"><aside class="library-sidebar"><span class="eyebrow">TIPOS DE CONOCIMIENTO</span><RouterLink to="/library/errors" class="library-filter"><span>⌁</span> Errores <b>{{ route.params.type === 'errors' ? items.length : '' }}</b></RouterLink><RouterLink to="/library/configurations" class="library-filter"><span>⚙</span> Configuraciones</RouterLink><RouterLink to="/library/adrs" class="library-filter"><span>◈</span> ADRs</RouterLink><RouterLink to="/library/favorites" class="library-filter"><span>☆</span> Favoritos</RouterLink><div class="sidebar-note"><b>Una biblioteca, muchos caminos.</b><p>Conecta errores, configuraciones y decisiones para guardar también el contexto.</p></div></aside>
      <div class="library-results"><div v-if="loading" class="panel empty-state">Cargando entradas…</div><div v-else-if="!filtered.length" class="panel empty-state"><span class="empty-icon">✳</span><b>No encontramos entradas todavía</b><p>Prueba otra búsqueda o añade la primera nota a esta sección.</p><button class="button button-outline" @click="create">＋ Crear entrada</button></div><div v-else class="entry-card-grid"><button v-for="item in filtered" :key="`${item.type}-${item.id}`" class="entry-card" @click="view(item)"><span class="entry-card-top"><span :class="['type-badge', item.type]">{{ item.type === 'error' ? 'ERROR' : item.type === 'configuration' ? 'CONFIGURACIÓN' : 'ADR' }}</span><span v-if="item.isFavorite" class="favorite-star">★</span><span v-else class="card-arrow">↗</span></span><h2>{{ title(item) }}</h2><p>{{ summary(item) }}</p><div class="card-code" v-if="item.errorSolution">{{ item.errorSolution.slice(0, 130) }}</div><div class="card-tags"><span v-for="tag in (item.tags || []).slice(0, 3)" :key="tag"># {{ tag }}</span><span v-if="!item.tags?.length">{{ item.registryUserName || 'Tu espacio' }}</span></div><div class="card-footer"><span>{{ item.status || 'Documentado' }}</span><time>{{ date(item.registryDate) }}</time></div></button></div></div></div>
  </section>
</template>
