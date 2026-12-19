/// <reference types="vite/client" />
// Vite splits each catalogue face. Only visible weights trigger a CSS import.
const fonts: Record<string, () => Promise<unknown>> = {
  'Inter-400': () => import('@fontsource/inter/400.css'),
  'Inter-500': () => import('@fontsource/inter/500.css'),
  'Inter-600': () => import('@fontsource/inter/600.css'),
  'Inter-700': () => import('@fontsource/inter/700.css'),
  'Inter-800': () => import('@fontsource/inter/800.css'),
  'Archivo-400': () => import('@fontsource/archivo/400.css'),
  'Archivo-500': () => import('@fontsource/archivo/500.css'),
  'Archivo-600': () => import('@fontsource/archivo/600.css'),
  'Archivo-700': () => import('@fontsource/archivo/700.css'),
  'Archivo-800': () => import('@fontsource/archivo/800.css'),
  'IBM Plex Mono-400': () => import('@fontsource/ibm-plex-mono/400.css'),
  'IBM Plex Mono-500': () => import('@fontsource/ibm-plex-mono/500.css'),
  'IBM Plex Mono-600': () => import('@fontsource/ibm-plex-mono/600.css'),
  'IBM Plex Mono-700': () => import('@fontsource/ibm-plex-mono/700.css'),
  'Space Mono-400': () => import('@fontsource/space-mono/400.css'),
  'Space Mono-700': () => import('@fontsource/space-mono/700.css'),
  'Martian Mono-400': () => import('@fontsource/martian-mono/400.css'),
  'Martian Mono-500': () => import('@fontsource/martian-mono/500.css'),
  'Martian Mono-600': () => import('@fontsource/martian-mono/600.css'),
  'Martian Mono-700': () => import('@fontsource/martian-mono/700.css'),
  'Martian Mono-800': () => import('@fontsource/martian-mono/800.css'),
  'Bricolage Grotesque-400': () => import('@fontsource/bricolage-grotesque/400.css'),
  'Bricolage Grotesque-500': () => import('@fontsource/bricolage-grotesque/500.css'),
  'Bricolage Grotesque-600': () => import('@fontsource/bricolage-grotesque/600.css'),
  'Bricolage Grotesque-700': () => import('@fontsource/bricolage-grotesque/700.css'),
  'Bricolage Grotesque-800': () => import('@fontsource/bricolage-grotesque/800.css'),
}
export async function loadFont(family: unknown, weight: unknown, kind: string) {
  if (typeof family !== 'string') return
  const fallback = kind === 'heading' ? 700 : kind === 'button' ? 500 : 400
  const load = fonts[family + '-' + String(weight ?? fallback)] ?? fonts[family + '-400']
  if (!load) throw Error('Font unavailable')
  await load()
}
