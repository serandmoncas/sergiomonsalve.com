import 'server-only'
import { createClient } from '@/lib/supabase/server'
import { isAdminEmail } from '@/lib/auth/admin'
import { PROYECTOS } from './proyectos'
import { leerArchivo } from './source'
import { parsePortal, decidirAcceso, documentoActivo, limpiarMarkdown, type Portal, type Documento } from './portal'

export type VistaPortal = {
  portal: Portal
  modo: 'cliente' | 'borrador'
  activo: Documento
  markdown: string
}

async function esAdmin(): Promise<boolean> {
  try {
    const supabase = await createClient()
    const { data } = await supabase.auth.getUser()
    return isAdminEmail(data.user?.email)
  } catch {
    return false
  }
}

/**
 * La única forma en que una página lee un portal de cliente.
 * Devuelve null (la página responde 404) si el proyecto no existe, no hay token,
 * el portal no parsea, no está publicado o la clave no coincide.
 */
export async function leerPortal(proyecto: string, k: unknown, doc: unknown): Promise<VistaPortal | null> {
  // Object.hasOwn: `constructor`, `__proto__`… no son proyectos (y gastarían cuota de la API).
  if (!Object.hasOwn(PROYECTOS, proyecto)) return null
  const repo = PROYECTOS[proyecto]

  // Sin caché: publicar, despublicar o cambiar la clave rige de inmediato.
  const texto = await leerArchivo(repo, 'portal/portal.yml', { sinCache: true })
  if (texto === null) return null

  let portal: Portal
  try {
    portal = parsePortal(texto)
  } catch (e) {
    console.error(`[clientes] ${proyecto}: portal.yml no es válido`, e instanceof Error ? e.message : e)
    return null
  }

  const modo = decidirAcceso({ portal, k, esAdmin: await esAdmin() })
  if (modo === 'no') return null

  const activo = documentoActivo(portal, doc)
  const crudo = await leerArchivo(repo, activo.archivo)
  return { portal, modo, activo, markdown: crudo === null ? '' : limpiarMarkdown(crudo) }
}
