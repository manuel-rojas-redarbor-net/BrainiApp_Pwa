<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, offline, session } from './api'

const installPrompt = ref(null)

const route = useRoute()
const router = useRouter()
const query = ref('')
const projectId = ref(Number(localStorage.getItem('brainiapp-project') || 1))
const projects = ref([])
const online = ref(navigator.onLine)
const queued = ref(offline.all().length)
const toast = ref('')
let toastTimer

function showToast(message) { toast.value = message; clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.value = '', 3200) }
function setNetwork() { online.value = navigator.onLine }
function expire() { router.push('/login') }
async function loadProjects() {
  if (!session.token) return
  try {
    const identity = await api('/auth/me')
    const user = session.user
    if (user && user.userName !== identity.userName) {
      session.save({ token: session.token, user: { ...user, userName: identity.userName } })
    }
    projects.value = await api('/projects')
    if (!projects.value.some(p => p.id === projectId.value)) projectId.value = projects.value[0]?.id || 0
    await syncQueue()
  } catch { projects.value = [] }
}
function selectProject() { localStorage.setItem('brainiapp-project', projectId.value) }
function handleKey(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (session.token) document.querySelector('.search-box input')?.focus()
  }
}
function captureInstallPrompt(event) { event.preventDefault(); installPrompt.value = event }
async function installPwa() {
  if (!installPrompt.value) return
  await installPrompt.value.prompt()
  installPrompt.value = null
}
function logout() { session.clear(); router.push('/login') }
async function syncQueue() {
  if (!navigator.onLine || !session.token) return
  while (offline.all().length) {
    const item = offline.all()[0]
    try { await api(item.path, { method: item.method || 'POST', body: item.payload ? JSON.stringify(item.payload) : undefined }); offline.remove(0) }
    catch (error) { if (error.message.startsWith('Error 409')) offline.remove(0); else break }
  }
  queued.value = offline.all().length
}
function onEntrySaved(event) { showToast(event.detail || 'Entrada guardada.'); queued.value = offline.all().length; loadProjects() }
function showBackgroundError(event) { showToast(event.detail || 'No se pudieron cargar algunos datos.') }

onMounted(() => {
  loadProjects()
  window.addEventListener('online', setNetwork)
  window.addEventListener('offline', setNetwork)
  window.addEventListener('session-expired', expire)
  window.addEventListener('entry-saved', onEntrySaved)
  window.addEventListener('background-error', showBackgroundError)
  window.addEventListener('online', syncQueue)
  window.addEventListener('keydown', handleKey)
  window.addEventListener('beforeinstallprompt', captureInstallPrompt)
})
onUnmounted(() => {
  window.removeEventListener('online', setNetwork)
  window.removeEventListener('offline', setNetwork)
  window.removeEventListener('session-expired', expire)
  window.removeEventListener('entry-saved', onEntrySaved)
  window.removeEventListener('background-error', showBackgroundError)
  window.removeEventListener('online', syncQueue)
  window.removeEventListener('keydown', handleKey)
  window.removeEventListener('beforeinstallprompt', captureInstallPrompt)
})
</script>

<template>
  <RouterView v-if="route.meta.guest" />
  <div v-else class="app-frame">
    <aside v-if="session.token" class="sidebar">
      <RouterLink to="/" class="brand"><span class="brand-mark">b.</span><span><b>BRAINIAPP</b><small>Tu cerebro digital</small></span></RouterLink>
      <label class="workspace-label" for="workspace">Workspace</label>
      <select id="workspace" v-model.number="projectId" class="workspace-select" @change="selectProject">
        <option v-for="project in projects" :key="project.id" :value="project.id">{{ project.projectName.trim() }}</option>
      </select>
      <nav class="primary-nav" aria-label="Biblioteca">
        <span class="nav-caption">Biblioteca</span>
        <RouterLink to="/" class="nav-link">⌂ <span>Inicio</span></RouterLink>
        <RouterLink to="/library/errors" class="nav-link">⌁ <span>Errores</span></RouterLink>
        <RouterLink to="/library/configurations" class="nav-link">⚙ <span>Configuraciones</span></RouterLink>
        <RouterLink to="/library/adrs" class="nav-link">◈ <span>ADRs</span></RouterLink>
        <RouterLink to="/library/favorites" class="nav-link">☆ <span>Favoritos</span></RouterLink>
        <RouterLink v-if="session.user?.role === 'Admin'" to="/admin/users" class="nav-link">♙ <span>Usuarios</span></RouterLink>
      </nav>
      <div class="sidebar-bottom">
        <div class="sync-card"><span class="status-dot" :class="online ? 'is-online' : 'is-offline'"></span><b>{{ online ? 'Disponible en línea' : 'Sin conexión' }}</b><small>{{ queued ? `${queued} entrada(s) por sincronizar` : 'Sin cambios pendientes' }}</small></div>
        <button class="text-button" @click="logout">Cerrar sesión · {{ session.user?.userName }}</button>
      </div>
    </aside>
    <main class="main-area">
      <header v-if="session.token" class="topbar">
        <label class="search-box"><span>⌕</span><input v-model="query" aria-label="Buscar conocimiento" placeholder="Buscar errores, configuraciones, ADRs o etiquetas…" @keydown.enter="router.push({ path: '/library/search', query: { q: query } })"><kbd>Ctrl K</kbd></label>
        <span class="online-pill"><i :class="online ? 'is-online' : 'is-offline'"></i>{{ online ? 'En línea' : 'Sin conexión' }}</span>
        <button v-if="installPrompt" class="button button-outline" @click="installPwa">Instalar PWA</button><button class="button button-dark top-new" @click="router.push('/entry/new')">＋ Nueva entrada</button>
      </header>
      <RouterView v-slot="{ Component }" :project-id="projectId" :search-query="route.query.q || ''">
        <component :is="Component" :project-id="projectId" :search-query="route.query.q || ''" @entry-saved="onEntrySaved" />
      </RouterView>
      <nav v-if="session.token" class="mobile-nav"><RouterLink to="/">Inicio</RouterLink><RouterLink to="/library/errors">Errores</RouterLink><RouterLink to="/library/configurations">Configs</RouterLink><RouterLink to="/library/adrs">ADRs</RouterLink><RouterLink v-if="session.user?.role === 'Admin'" to="/admin/users">Admin</RouterLink><button @click="logout">Salir</button></nav>
    </main>
    <Transition><div v-if="toast" class="toast" role="status">{{ toast }}</div></Transition>
  </div>
</template>
