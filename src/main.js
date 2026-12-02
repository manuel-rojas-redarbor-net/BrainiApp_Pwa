import { createApp } from 'vue'
import { registerSW } from 'virtual:pwa-register'
import App from './App.vue'
import router from './router'
import './base.css'
import './style.css'
import './mobile.css'

registerSW({ immediate: true })
createApp(App).use(router).mount('#app')
