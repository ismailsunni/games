import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'
import { games } from './src/data/games.js'

const SITE = 'https://ismailsunni.id/games/'

// GitHub Pages has no SPA rewrites: emit a real page per game (indexable, own meta),
// 404.html as fallback for deeper routes, plus sitemap/robots.
function staticPages() {
  return {
    name: 'static-pages',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = bundle['index.html'].source
      const page = (title, description, url) => html
        .replace(/<title>.*<\/title>/, `<title>${title}</title><link rel="canonical" href="${url}" />`)
        .replace(/(name="description" content=")[^"]*/, `$1${description.replace(/"/g, '&quot;')}`)
      const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source })
      bundle['index.html'].source = page('OrbIS — Play the world.', 'OrbIS — a collection of small browser games: geography, sports trivia, cards, puzzles and more.', SITE)
      emit('404.html', html)
      const urls = [SITE]
      for (const g of games) {
        const slug = g.href.replace('/games/', '')
        urls.push(SITE + slug + '/')
        emit(`${slug}/index.html`, page(`${g.name} — OrbIS`, g.description, SITE + slug + '/'))
      }
      emit('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`)
      emit('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`)
    },
  }
}

// https://vite.dev/config/
const VERSION = `${execSync('git rev-parse --short HEAD').toString().trim()} · ${new Date().toISOString().slice(0, 10)}`

export default defineConfig({
  define: { 'import.meta.env.VITE_VERSION': JSON.stringify(VERSION) },
  plugins: [
    react(),
    staticPages(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'OrbIS',
        short_name: 'OrbIS',
        description: 'Play the world. A collection of games by Ismail Sunni.',
        theme_color: '#fcf8ef',
        background_color: '#fcf8ef',
        display: 'standalone',
        scope: '/games/',
        start_url: '/games/?utm_source=pwa',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
  base: '/games/',
})
