import { timingSafeEqual } from 'node:crypto'
import yaml from 'js-yaml'
import { z } from 'zod'

// Portal de un cliente: lo define `portal/portal.yml` en el repo privado del proyecto.
// Este archivo no tiene contenido de clientes: solo reglas (los tests usan fixtures inventados).

const rutaSegura = z
  .string()
  .regex(/^[\w./-]+\.md$/, 'archivo .md con ruta simple')
  .refine(p => !p.split('/').includes('..') && !p.startsWith('/'), 'la ruta no puede salir del repo')

const esquema = z.object({
  titulo: z.string().min(1),
  cliente: z.string().min(1),
  publicado: z.boolean().default(false),
  // Clave del enlace secreto: larga para que no se pueda adivinar.
  clave: z.string().min(20),
  documentos: z
    .array(
      z.object({
        slug: z.string().regex(/^[a-z0-9-]+$/),
        titulo: z.string().min(1),
        archivo: rutaSegura,
      }),
    )
    .min(1),
})

export type Portal = z.infer<typeof esquema>
export type Documento = Portal['documentos'][number]
export type Acceso = 'cliente' | 'borrador' | 'no'

/** Lee y valida portal.yml. Lanza si no cumple el esquema. */
export function parsePortal(texto: string): Portal {
  return esquema.parse(yaml.load(texto))
}

/** Compara la clave del enlace sin filtrar por tiempos cuánto coincide. */
export function claveValida(dada: unknown, esperada: string): boolean {
  if (typeof dada !== 'string' || dada.length === 0) return false
  const a = Buffer.from(dada)
  const b = Buffer.from(esperada)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Quién ve el portal:
 * - el administrador siempre (si no está publicado, como borrador);
 * - el cliente solo si está publicado y trae la clave correcta.
 */
export function decidirAcceso({ portal, k, esAdmin }: { portal: Portal; k: unknown; esAdmin: boolean }): Acceso {
  if (esAdmin) return portal.publicado ? 'cliente' : 'borrador'
  if (!portal.publicado) return 'no'
  return claveValida(k, portal.clave) ? 'cliente' : 'no'
}

/** Quita el frontmatter, los comentarios HTML (notas internas, aunque queden sin cerrar) y el `# título` inicial. */
export function limpiarMarkdown(md: string): string {
  // Sin gray-matter: su motor `---js` evalúa código; aquí basta con cortar el bloque.
  const sinFrontmatter = md.replace(/^\uFEFF?---[^\n]*\n[\s\S]*?\n---[ \t]*(?:\n|$)/, '')
  const sinComentarios = sinFrontmatter.replace(/<!--[\s\S]*?(?:-->|$)/g, '').trim()
  // El título del documento ya está en la pestaña del portal.
  return sinComentarios.replace(/^# [^\n]*\n*/, '').trim()
}

/** Documento pedido por ?doc=, o el primero. */
export function documentoActivo(portal: Portal, doc: unknown): Documento {
  return portal.documentos.find(d => d.slug === doc) ?? portal.documentos[0]
}

/**
 * Enlace a otra pestaña del portal (`?doc=<slug>`, con o sin `#ancla`) que conserva la clave,
 * para que el cliente no caiga en 404. Cualquier otro enlace queda igual.
 */
export function enlaceInterno(href: string, clave: string | null): string {
  if (!href.startsWith('?doc=') || !clave) return href
  const [consulta, ancla] = href.split('#', 2)
  const q = new URLSearchParams()
  q.set('k', clave)
  q.set('doc', new URLSearchParams(consulta.slice(1)).get('doc') ?? '')
  return `?${q.toString()}${ancla !== undefined ? `#${ancla}` : ''}`
}
