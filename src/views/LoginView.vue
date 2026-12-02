<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, session } from '../api'

const router = useRouter()
const route = useRoute()
const userName = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

async function login() {
  error.value = ''
  busy.value = true
  try {
    const data = await api('/auth/login', { method: 'POST', body: JSON.stringify({ userName: userName.value.trim(), password: password.value }) })
    session.save(data)
    await router.replace(String(route.query.redirect || '/'))
  } catch (e) { error.value = e.message }
  finally { busy.value = false }
}
</script>

<template>
  <main class="login-screen">
    <section class="login-aside">
      <RouterLink to="/login" class="brand brand-light"><span class="brand-mark">b.</span><span><b>BRAINIAPP</b><small>Tu cerebro digital</small></span></RouterLink>
      <div class="login-quote"><span class="eyebrow eyebrow-light">TU ESPACIO DE CONOCIMIENTO</span><h1>Aprende una vez.<br>Encuéntralo cuando<br>lo necesites.</h1><p>Errores, soluciones y decisiones técnicas, conectados en un solo lugar.</p></div>
      <span class="login-aside-foot">Un espacio para pensar con claridad.</span>
    </section>
    <section class="login-panel">
      <form class="login-form" @submit.prevent="login">
        <div class="login-mobile-brand"><span class="brand-mark">b.</span><b>BRAINIAPP</b></div>
        <span class="eyebrow">BIENVENIDO DE VUELTA</span>
        <h2>Inicia sesión</h2>
        <p>Entra a tu biblioteca de conocimiento.</p>
        <label class="field-label" for="username">Usuario o correo electrónico</label>
        <input id="username" v-model="userName" class="text-input" autocomplete="username" required placeholder="Tu usuario o correo">
        <label class="field-label" for="password">Contraseña</label>
        <input id="password" v-model="password" class="text-input" type="password" autocomplete="current-password" required placeholder="Tu contraseña">
        <p v-if="error" class="form-error" role="alert">{{ error }}</p>
        <button class="button button-dark login-submit" :disabled="busy || !userName.trim() || !password">{{ busy ? 'Verificando…' : 'Iniciar sesión' }} <span>→</span></button>
        <p class="login-note">El acceso se gestiona de forma privada por tu administrador.</p>
      </form>
    </section>
  </main>
</template>
