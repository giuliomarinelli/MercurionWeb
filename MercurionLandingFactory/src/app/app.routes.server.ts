import { PrerenderFallback, RenderMode, ServerRoute } from '@angular/ssr'
import prerenderRoutes from '../../prerender-routes.txt' with { loader: 'text' }

export const serverRoutes: ServerRoute[] = [
  {
    path: ':code',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => prerenderRoutes.trim().split(/\r?\n/).map(route => ({ code: route.slice(1) })),
    fallback: PrerenderFallback.Server,
  },
  { path: '**', renderMode: RenderMode.Server },
]
