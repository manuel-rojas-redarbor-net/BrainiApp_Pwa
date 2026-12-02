<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'

const users = ref([])
const projects = ref([])
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const success = ref('')
const form = ref({ userName: '', email: '', password: '', projectIds: [] })
const reset = ref({ id: 0, password: '' })
const resetBusy = ref(false)
const showResetPassword = ref(false)

async function create() {
  error.value = ''; success.value = ''
  try {
    form.value.projectIds = form.value.projectIds.filter(id => projects.value.some(project => project.id === id))
    await api('/auth/users', { method: 'POST', body: JSON.stringify({ ...form.value, projectIds: form.value.projectIds }) })
    form.value = { userName: '', email: '', password: '', projectIds: [] }
    success.value = 'La cuenta se creó correctamente.'
    await load()
  } catch (e) { error.value = e.message }
}
async function updateProjects(user) {
  saving.value = true; error.value = ''; success.value = ''
  try {
    user.projectIds = [...new Set((user.projectIds || []).filter(id => projects.value.some(project => project.id === id)))]
    await api(`/auth/users/${user.id}/projects`, { method: 'PUT', body: JSON.stringify({ projectIds: user.projectIds }) })
    success.value = `Proyectos de ${user.userName} actualizados.`
  } catch (e) { error.value = e.message }
  finally { saving.value = false }
}
async function removeUser(user) {
  if (!confirm(`¿Eliminar la cuenta ${user.userName}?`)) return
  error.value = ''; success.value = ''
  try { await api(`/auth/users/${user.id}`, { method: 'DELETE' }); success.value = `Se eliminó ${user.userName}.`; await load() }
  catch (e) { error.value = e.message }
}
async function resetUserPassword() {
  if (!reset.value.id || reset.value.password.length < 12) return
  resetBusy.value = true; error.value = ''; success.value = ''
  try {
    await api(`/auth/users/${reset.value.id}/password`, { method: 'PUT', body: JSON.stringify({ password: reset.value.password }) })
    success.value = 'Contraseña restablecida.'
    reset.value.password = ''
  } catch (e) { error.value = e.message }
  finally { resetBusy.value = false }
}
async function load() {
  loading.value = true; error.value = ''
  try {
    [users.value, projects.value] = await Promise.all([api('/auth/users'), api('/projects')])
    users.value = users.value.map(user => ({ ...user, projectIds: user.projectIds || [] }))
  } catch (e) { error.value = e.message }
  finally { loading.value = false }
}
onMounted(load)
</script>

<template>
  <section class="page-wrap users-page">
    <div class="breadcrumb"><RouterLink to="/">Mi espacio</RouterLink><span>/</span><span>Administración</span><span>/</span><span>Usuarios</span></div>
    <div class="page-heading"><div><span class="eyebrow">ADMINISTRACIÓN</span><h1>Usuarios</h1><p>Administra el acceso a tu espacio de conocimiento.</p></div></div>
    <div class="users-layout"><section class="panel users-list"><div class="section-heading"><div><span class="eyebrow">ACCESO A LA BIBLIOTECA</span><h2>{{ users.length }} cuentas</h2></div><button class="button button-small" @click="load">↻ Actualizar</button></div><div v-if="loading" class="empty-state">Cargando usuarios…</div><div v-for="user in users" :key="user.id" class="user-row"><span class="avatar">{{ user.userName.slice(0, 1).toUpperCase() }}</span><span><b>{{ user.userName }}</b><small>{{ user.email }}</small></span><span class="role-badge">{{ user.role }}</span></div></section>
      <form class="panel create-user-form" @submit.prevent="create"><span class="eyebrow">NUEVO ACCESO</span><h2>Crear usuario</h2><p>Solo admin puede crear nuevas cuentas. La contraseña debe tener al menos 12 caracteres.</p><label class="field-label" for="new-username">Nombre de usuario</label><input id="new-username" v-model="form.userName" class="text-input" minlength="3" maxlength="50" autocomplete="off" required placeholder="nombre.apellido"><label class="field-label" for="new-email">Correo electrónico</label><input id="new-email" v-model="form.email" class="text-input" type="email" maxlength="150" autocomplete="off" required placeholder="persona@correo.com"><label class="field-label" for="new-password">Contraseña inicial</label><input id="new-password" v-model="form.password" class="text-input" type="password" minlength="12" maxlength="256" autocomplete="new-password" required placeholder="Mínimo 12 caracteres"><label class="field-label">Proyectos disponibles</label><label v-for="project in projects" :key="project.id" class="check-row"><input v-model="form.projectIds" type="checkbox" :value="project.id">{{ project.projectName.trim() }}</label><p v-if="error" class="form-error" role="alert">{{ error }}</p><p v-if="success" class="form-success" role="status">{{ success }}</p><button class="button button-dark button-full" :disabled="!form.userName || !form.email || form.password.length < 12">Crear cuenta <span>→</span></button></form>
      <section class="panel create-user-form"><span class="eyebrow">PERMISOS DE PROYECTO</span><h2>Acceso de usuarios</h2><p>Asigna los proyectos que cada cuenta puede consultar y editar.</p><p v-if="!users.some(item => item.role !== 'Admin')" class="muted-copy">Crea un usuario para configurar accesos a proyectos.</p><div v-for="user in users.filter(item => item.role !== 'Admin')" :key="user.id" class="membership-editor"><b>{{ user.userName }}</b><label v-for="project in projects" :key="project.id" class="check-row"><input v-model="user.projectIds" type="checkbox" :value="project.id">{{ project.projectName.trim() }}</label><div class="user-actions"><button class="button button-outline" :disabled="saving" @click="updateProjects(user)">{{ saving ? 'Guardando…' : 'Guardar permisos' }}</button><button class="button button-outline danger-button" @click="removeUser(user)">Eliminar cuenta</button></div></div></section>
      <section class="panel create-user-form"><span class="eyebrow">SEGURIDAD</span><h2>Restablecer contraseña</h2><p>Admin puede establecer una contraseña temporal para otra cuenta. Compártela por un canal seguro y pide al usuario que la cambie.</p><label class="field-label" for="reset-user">Cuenta</label><select id="reset-user" v-model.number="reset.id" class="text-input"><option :value="0">Selecciona un usuario</option><option v-for="user in users.filter(item => item.role !== 'Admin')" :key="user.id" :value="user.id">{{ user.userName }}</option></select><label class="field-label" for="reset-password">Nueva contraseña temporal</label><input id="reset-password" v-model="reset.password" class="text-input" type="password" minlength="12" maxlength="256" autocomplete="new-password"><button class="button button-dark button-full" :disabled="!reset.id || reset.password.length < 12 || resetBusy" @click="resetUserPassword">{{ resetBusy ? 'Restableciendo…' : 'Restablecer contraseña' }}</button></section></div>
      <section v-if="error || success" class="account-feedback" :class="error ? 'form-error' : 'form-success'" role="status">{{ error || success }}</section>
  </section>
</template>
