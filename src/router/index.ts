import { createRouter, createWebHistory } from 'vue-router'

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'boards',
      component: () => import('@/views/BoardsView.vue'),
    },
    {
      path: '/boards/:boardId',
      name: 'board',
      component: () => import('@/views/BoardView.vue'),
    },
    {
      path: '/quick-add',
      name: 'quick-add',
      component: () => import('@/views/QuickAddView.vue'),
    },
    {
      path: '/datahort',
      name: 'datahort',
      component: () => import('@/views/DatahortView.vue'),
    },
    {
      path: '/datahort/callback',
      name: 'datahort-callback',
      component: () => import('@/views/DatahortView.vue'),
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})
