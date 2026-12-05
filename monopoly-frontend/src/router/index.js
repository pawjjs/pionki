import { createRouter, createWebHistory } from 'vue-router'

import Konto from '../views/Konto.vue'
import Lobby from '../views/Lobby.vue'
import Profil from '../views/Profil.vue'

const routes = [
  {
    path: '/',
    redirect: '/konto'
  },
  {
    path: '/konto',
    component: Konto
  },
  {
    path: '/lobby',
    component: Lobby
  },
  {
    path: '/profil',
    component: Profil
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router