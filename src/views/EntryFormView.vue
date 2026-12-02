<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, createPath, offline, session } from '../api'

const props = defineProps({ projectId: { type: Number, default: 0 } })
const route = useRoute()
const router = useRouter()
const activeProjectId = computed(() => Number(route.query.projectId) || props.projectId)
const type = ref(['error', 'configuration', 'adr'].includes(String(route.query.type)) ? String(route.query.type) : 'error')
const busy = ref(false)
const editingId = ref(Number(route.query.id) || 0)
const error = ref('')
const form = ref({ errorTitle: '', errorMessage: '', errorOrigin: '', rootCause: '', errorSolution: '', status: 'Pending', environment: 'Desarrollo', title: '', objective: '', context: '', detail: '', prerequisites: '', instructions: '', analysis: '', decisionTaken: '', alternatives: '', consequences: '', adrContext: '', adrStatus: 'Proposed', tags: '', registryDate: new Date().toISOString(), registryUserName: '' })
const relatedOptions = ref([])
const title = computed(() => ({ error: 'Documenta un error', configuration: 'Guarda una configuración', adr: 'Registra una decisión' })[type.value])
const ready = computed(() => Boolean(activeProjectId.value && (type.value === 'error' ? form.value.errorTitle.trim() && form.value.errorMessage.trim() && form.value.errorSolution.trim() : type.value === 'configuration' ? form.value.title.trim() && form.value.objective.trim() && form.value.context.trim() && form.value.detail.trim() : form.value.title.trim() && form.value.analysis.trim() && form.value.decisionTaken.trim())))
const draftKey = `brainiapp-draft-${session.user?.id || 'guest'}-${String(route.query.type || 'error')}`
try { Object.assign(form.value, JSON.parse(localStorage.getItem(draftKey) || '{}')) } catch { localStorage.removeItem(draftKey) }
function persistDraft() { localStorage.setItem(draftKey, JSON.stringify(form.value)) }
function cancel() { localStorage.removeItem(draftKey); router.push('/') }
onMounted(async () => {
  if (activeProjectId.value) {
    const sources = [['error', 'errors'], ['configuration', 'configurations'], ['adr', 'adr-decisions']]
    const lists = await Promise.all(sources.map(async ([kind, path]) => {
      try { return (await api(`/${path}/project/${activeProjectId.value}`)).map(item => ({ key: `${kind}:${item.id}`, type: kind, title: item.errorTitle || item.title })) }
      catch (e) { window.dispatchEvent(new CustomEvent('background-error', { detail: e.message })); return [] }
    }))
    relatedOptions.value = lists.flat()
  }
  if (!editingId.value) return
  try {
    const paths = { error: 'errors', configuration: 'configurations', adr: 'adr-decisions' }
    const item = await api(`/${paths[type.value]}/${editingId.value}`)
    Object.assign(form.value, type.value === 'error'
      ? item
      : type.value === 'configuration'
        ? { ...item, tags: (item.tags || []).join(',') }
        : { ...item, adrContext: item.context || '', context: undefined, adrStatus: item.status, tags: (item.tags || []).join(',') })
    form.value.tags = (item.tags || []).join(', ')
    form.value.relatedEntries = item.relatedEntries || []
    if (type.value === 'adr') form.value.adrContext = item.context || ''
  } catch (e) { error.value = e.message }
})
function tags() { return [...new Set(form.value.tags.split(',').map(x => x.trim().replace(/^#/, '').slice(0, 100)).filter(Boolean))].slice(0, 30) }
function payload() {
  const common = { projectId: activeProjectId.value, registryDate: new Date().toISOString(), tags: tags(), relatedEntries: form.value.relatedEntries || [], isFavorite: false }
  if (type.value === 'error') return { ...common, errorTitle: form.value.errorTitle.trim(), errorMessage: form.value.errorMessage.trim() || null, errorOrigin: form.value.errorOrigin.trim() || null, rootCause: form.value.rootCause.trim() || null, errorSolution: form.value.errorSolution.trim(), status: form.value.status, environment: form.value.environment }
  if (type.value === 'configuration') return { ...common, title: form.value.title.trim(), objective: form.value.objective.trim(), context: form.value.context.trim(), detail: form.value.detail.trim(), prerequisites: form.value.prerequisites.trim() || null, instructions: form.value.instructions.trim() || null, observation: null }
  return { ...common, title: form.value.title.trim(), analysis: form.value.analysis.trim(), decisionTaken: form.value.decisionTaken.trim(), context: form.value.adrContext.trim() || null, alternatives: form.value.alternatives.trim() || null, consequences: form.value.consequences.trim() || null, status: form.value.adrStatus }
}
async function save() {
  if (!ready.value) return
  busy.value = true; error.value = ''
  const body = payload()
  try {
    const created = await api(editingId.value ? `${createPath(type.value)}/${editingId.value}` : createPath(type.value), { method: editingId.value ? 'PUT' : 'POST', body: JSON.stringify(body) })
    localStorage.removeItem(draftKey)
    window.dispatchEvent(new CustomEvent('entry-saved', { detail: 'Entrada guardada y sincronizada.' }))
    router.replace(`/library/${({ error: 'errors', configuration: 'configurations', adr: 'adrs' })[type.value]}`)
    if (editingId.value) router.replace(`/entry/${type.value}/${editingId.value}`)
    else if (created?.id) router.replace(`/entry/${type.value}/${created.id}`)
  } catch (e) {
    if (e.message.startsWith('Sin conexión')) {
      if (editingId.value) { error.value = 'La edición necesita conexión. Conservamos el borrador local.'; return }
      offline.add({ path: editingId.value ? `${createPath(type.value)}/${editingId.value}` : createPath(type.value), method: editingId.value ? 'PUT' : 'POST', payload: body })
      localStorage.removeItem(draftKey)
      window.dispatchEvent(new CustomEvent('entry-saved', { detail: 'Borrador guardado en el dispositivo para sincronizar.' }))
      router.replace('/')
    } else error.value = e.message
  } finally { busy.value = false }
}
</script>

<template>
  <section class="page-wrap form-page">
    <div class="breadcrumb"><RouterLink to="/">Mi espacio</RouterLink><span>/</span><RouterLink to="/library/errors">Biblioteca</RouterLink><span>/</span><span>Nueva entrada</span></div>
    <div class="page-heading form-heading"><div><span class="eyebrow">CAPTURA DE CONOCIMIENTO</span><h1>{{ title }}</h1><p>Una nota útil hoy, una solución encontrada mañana.</p></div><span class="save-state"><span class="status-dot is-online"></span> Borrador local</span></div>
    <div class="type-switch"><button v-for="option in [{ id: 'error', label: 'Error de código', icon: '⌁' }, { id: 'configuration', label: 'Configuración', icon: '⚙' }, { id: 'adr', label: 'ADR', icon: '◈' }]" :key="option.id" :class="{ active: type === option.id }" @click="type = option.id"><span>{{ option.icon }}</span>{{ option.label }}</button></div>
    <form class="form-layout" @submit.prevent="save">
      <div class="form-card" @input="persistDraft" @change="persistDraft">
        <p v-if="error" class="form-error" role="alert">{{ error }}</p>
        <label class="field-label" for="entry-type">Tipo de entrada</label><select id="entry-type" v-model="type" class="text-input type-select" :disabled="Boolean(editingId)"><option value="error">Error de código</option><option value="configuration">Configuración</option><option value="adr">ADR</option></select>
        <template v-if="type === 'error'">
          <label class="field-label" for="error-title">Título del error <span>*</span></label><input id="error-title" v-model="form.errorTitle" class="text-input" maxlength="150" required placeholder="Ej. CORS al consumir la API de staging">
          <div class="form-row"><label class="field-group"><span class="field-label">Proyecto</span><input class="text-input readonly-input" :value="activeProjectId || 'Selecciona un workspace'" readonly></label><label class="field-group"><span class="field-label">Entorno</span><select v-model="form.environment" class="text-input"><option>Desarrollo</option><option>Staging</option><option>Producción</option></select></label></div>
          <label class="field-label" for="error-message">Descripción del problema <span>*</span></label><textarea id="error-message" v-model="form.errorMessage" class="text-input text-area" maxlength="4000" required placeholder="¿Qué esperabas? ¿Qué ocurrió? Añade los pasos para reproducirlo."></textarea>
          <label class="field-label" for="error-origin">Mensaje de error o fragmento de código</label><textarea id="error-origin" v-model="form.errorOrigin" class="text-input code-area" maxlength="4000" placeholder="Pega aquí el mensaje de consola o el código relevante…"></textarea>
          <label class="field-label" for="root-cause">Causa raíz</label><textarea id="root-cause" v-model="form.rootCause" class="text-input text-area compact-area" maxlength="4000" placeholder="¿Por qué ocurrió el problema?"></textarea>
          <label class="field-label" for="error-solution">Solución documentada <span>*</span></label><textarea id="error-solution" v-model="form.errorSolution" class="text-input code-area" maxlength="4000" required placeholder="Pasos y configuración exacta que resolvieron el problema."></textarea>
          <label class="field-label">Estado</label><select v-model="form.status" class="text-input status-select"><option value="Pending">Pendiente</option><option value="Resolved">Resuelto</option></select>
        </template>
        <template v-else-if="type === 'configuration'">
          <label class="field-label" for="config-title">Título <span>*</span></label><input id="config-title" v-model="form.title" class="text-input" maxlength="150" required placeholder="Ej. Docker Compose para desarrollo local">
          <div class="form-row"><label class="field-group"><span class="field-label">Proyecto</span><input class="text-input readonly-input" :value="activeProjectId || 'Selecciona un workspace'" readonly></label><label class="field-group"><span class="field-label">Entorno</span><select v-model="form.context" class="text-input"><option value="">Selecciona un entorno</option><option>Desarrollo local</option><option>Staging</option><option>Producción</option><option>Herramientas</option></select></label></div>
          <label class="field-label" for="objective">Objetivo <span>*</span></label><textarea id="objective" v-model="form.objective" class="text-input text-area compact-area" maxlength="4000" required placeholder="¿Qué resuelve esta configuración?"></textarea>
          <label class="field-label" for="prerequisites">Requisitos previos</label><input id="prerequisites" v-model="form.prerequisites" class="text-input" maxlength="4000" placeholder="Versiones, herramientas o dependencias necesarias">
          <label class="field-label" for="detail">Configuración e indicaciones <span>*</span></label><textarea id="detail" v-model="form.detail" class="text-input code-area large-code" maxlength="8000" required placeholder="Incluye archivos, comandos y valores necesarios…"></textarea>
          <label class="field-label" for="instructions">Puesta en marcha</label><textarea id="instructions" v-model="form.instructions" class="text-input text-area compact-area" maxlength="4000" placeholder="Pasos para poner en marcha la configuración."></textarea>
        </template>
        <template v-else>
          <label class="field-label" for="adr-title">Título del ADR <span>*</span></label><input id="adr-title" v-model="form.title" class="text-input" maxlength="150" required placeholder="Ej. Usar PostgreSQL como base principal">
          <label class="field-label" for="adr-context">Contexto</label><textarea id="adr-context" v-model="form.adrContext" class="text-input text-area" maxlength="4000" placeholder="¿Qué situación o necesidad motiva esta decisión?"></textarea>
          <label class="field-label" for="analysis">Análisis realizado <span>*</span></label><textarea id="analysis" v-model="form.analysis" class="text-input text-area" maxlength="8000" required placeholder="Documenta las alternativas analizadas y los criterios usados."></textarea>
          <label class="field-label" for="decision">Decisión tomada <span>*</span></label><textarea id="decision" v-model="form.decisionTaken" class="text-input text-area" maxlength="4000" required placeholder="¿Qué se decidió y por qué?"></textarea>
          <label class="field-label" for="alternatives">Alternativas consideradas</label><textarea id="alternatives" v-model="form.alternatives" class="text-input text-area compact-area" maxlength="4000" placeholder="Opciones descartadas y sus motivos."></textarea>
          <label class="field-label" for="consequences">Consecuencias</label><textarea id="consequences" v-model="form.consequences" class="text-input text-area compact-area" maxlength="4000" placeholder="Impactos favorables y compromisos asumidos."></textarea>
          <label class="field-label">Estado de la decisión</label><select v-model="form.adrStatus" class="text-input status-select"><option value="Proposed">Propuesta</option><option value="Accepted">Aceptada</option><option value="Rejected">Rechazada</option><option value="Superseded">Reemplazada</option></select>
        </template>
      </div>
      <aside class="form-sidebar">
        <section class="form-side-card guide-card"><span class="guide-icon">✳</span><span class="eyebrow">DOCUMENTA PARA TU YO FUTURO</span><h3>El contexto hace útil la memoria.</h3><ol><li><span>01</span> Usa un título fácil de buscar.</li><li><span>02</span> Incluye versiones y contexto.</li><li><span>03</span> Anota la solución exacta.</li></ol></section>
        <section class="form-side-card"><span class="eyebrow">ORGANIZA TU ENTRADA</span><label class="field-label" for="tags">Etiquetas</label><input id="tags" v-model="form.tags" class="text-input" maxlength="1000" placeholder="frontend, API, staging"><small class="field-hint">Sepáralas con comas.</small><label class="field-label">Entradas relacionadas</label><div v-if="relatedOptions.length" class="related-options"><label v-for="entry in relatedOptions" :key="entry.key" class="check-row"><input v-model="form.relatedEntries" type="checkbox" :value="entry.key"><span class="related-option-type">{{ entry.type === 'error' ? 'ERR' : entry.type === 'configuration' ? 'CFG' : 'ADR' }}</span>{{ entry.title }}</label></div><small v-else class="field-hint">Las entradas de este proyecto aparecerán aquí.</small></section>
      </aside>
      <div class="form-footer"><p><span>*</span> Campos obligatorios · Se guarda en el dispositivo si no hay conexión.</p><div><button type="button" class="button button-outline" @click="cancel">Cancelar</button><button class="button button-dark" type="submit" :disabled="!ready || busy">{{ busy ? 'Guardando…' : 'Guardar entrada' }} <span>→</span></button></div></div>
    </form>
  </section>
</template>
