<script setup>
import { computed, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const props = defineProps({ projectId: { type: Number, default: 0 }, searchQuery: { type: String, default: '' } })
const component = shallowRef(null)
const error = shallowRef(false)
const domains = { errors: () => import('mf_errors/Module'), configurations: () => import('mf_configurations/Module'), adrs: () => import('mf_adrs/Module'), administration: () => import('mf_administration/Module') }
const typeToDomain = { errors: 'errors', error: 'errors', configurations: 'configurations', configuration: 'configurations', adrs: 'adrs', 'adr-decisions': 'adrs', adr: 'adrs' }
const domain = computed(() => route.path === '/admin/users' ? 'administration' : typeToDomain[String(route.params.type || route.query.type)] || 'errors')

watch(domain, async value => {
  component.value = null
  error.value = false
  try {
    component.value = ['search', 'favorites'].includes(String(route.params.type))
      ? (await import('../views/LibraryView.vue')).default
      : (await domains[value]()).default
  }
  catch (cause) { console.error(`Failed to load ${value} microfrontend`, cause); error.value = true }
}, { immediate: true })
</script>

<template>
  <div v-if="error" class="page-wrap"><div class="notice notice-error" role="alert">No se pudo cargar este módulo. Comprueba tu conexión e inténtalo de nuevo.</div></div>
  <component :is="component" v-else-if="component" :domain="domain" :project-id="props.projectId" :search-query="props.searchQuery" />
  <div v-else class="page-wrap empty-state" role="status">Cargando módulo…</div>
</template>
