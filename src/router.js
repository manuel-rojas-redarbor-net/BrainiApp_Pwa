import { createRouter, createWebHistory } from 'vue-router'
import { session } from './api'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', component: () => import('./views/LoginView.vue'), meta: { guest: true } },
    { path: '/', component: () => import('./views/HomeView.vue'), meta: { requiresAuth: true } },
    { path: '/library/:type', component: () => import('./microfrontends/RemoteView.vue'), meta: { requiresAuth: true } },
    { path: '/entry/new', component: () => import('./microfrontends/RemoteView.vue'), meta: { requiresAuth: true } },
    { path: '/entry/:type/:id', component: () => import('./microfrontends/RemoteView.vue'), meta: { requiresAuth: true } },
    { path: '/admin/users', component: () => import('./microfrontends/RemoteView.vue'), meta: { requiresAuth: true, isAdmin: true } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach((to) => {
  if (to.meta.requiresAuth && !session.token) return { path: '/login', query: { redirect: to.fullPath } }
  if (to.meta.isAdmin && session.user?.role !== 'Admin') return '/'
  if (to.meta.guest && session.token) return '/'
})

export default router
