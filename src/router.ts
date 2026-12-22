import { createRouter, createWebHashHistory, type RouterHistory } from 'vue-router'

export const pagePaths = ['/dashboard', '/workouts', '/muscles', '/analytics', '/coach', '/profile', '/cycle', '/performance', '/exercises'] as const
// The authenticated App shell owns the shared training state. Route records select
// its active panel rather than mounting duplicate dashboards or making extra API calls.
const RoutePanel = { render: () => null }
export function makeRouter(history: RouterHistory = createWebHashHistory()) {
  return createRouter({
    history,
    routes: [
      ...pagePaths.map(path => ({ path, component: RoutePanel })),
      { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
    ],
  })
}
export function pageIndex(path: string) {
  const index = pagePaths.findIndex(p => p === path)
  return index === -1 ? 0 : index
}
