import { defineConfig, type HtmlTagDescriptor } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { tiendaMetadata } from './src/metadata.ts'

const publicUrl = process.env.VITE_PUBLIC_URL ? new URL(process.env.VITE_PUBLIC_URL) : undefined
const base = `${(publicUrl?.pathname || '/').replace(/\/+$/, '')}/`

function storeMetadata(): HtmlTagDescriptor[] {
  const { nombre, titulo, descripcion, imagen } = tiendaMetadata
  const tags: HtmlTagDescriptor[] = [
    { tag: 'title', children: titulo },
    { tag: 'meta', attrs: { name: 'description', content: descripcion } },
    { tag: 'meta', attrs: { property: 'og:site_name', content: nombre } },
    { tag: 'meta', attrs: { property: 'og:type', content: 'website' } },
    { tag: 'meta', attrs: { property: 'og:locale', content: 'es_CL' } },
    { tag: 'meta', attrs: { property: 'og:title', content: titulo } },
    { tag: 'meta', attrs: { property: 'og:description', content: descripcion } },
    { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary' } },
  ]

  if (publicUrl) {
    const home = new URL(base, publicUrl)
    tags.push(
      { tag: 'meta', attrs: { property: 'og:url', content: home.href } },
      { tag: 'meta', attrs: { property: 'og:image', content: new URL(imagen, home).href } },
      { tag: 'meta', attrs: { property: 'og:image:alt', content: `Logo de ${nombre}` } },
    )
  }

  return tags
}

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), { name: 'tienda-metadata', transformIndexHtml: storeMetadata }],
})
