// Proyectos con portal de cliente: slug de la URL → repo privado de GitHub.
// Solo nombres: el contenido vive en cada repo privado, nunca aquí.
export const PROYECTOS: Record<string, string> = {
  agrotek: 'serandmoncas/agrotek',
}

// Rutas de aprendizaje: `ruta-<persona>` lee `personas/<persona>/portal.yml` del repo ruta-ia.
// Agregar una persona no toca este repo (es público: aquí no van nombres).
export const RUTA_IA_REPO = 'serandmoncas/ruta-ia'
const PREFIJO_RUTA = 'ruta-'
const PERSONA = /^[a-z0-9-]+$/

/** Repo y archivo de portal de un slug, o null si el slug no es un portal. */
export function resolverPortal(proyecto: string): { repo: string; portalYml: string } | null {
  // Object.hasOwn: `constructor`, `__proto__`… no son proyectos (y gastarían cuota de la API).
  if (Object.hasOwn(PROYECTOS, proyecto)) return { repo: PROYECTOS[proyecto], portalYml: 'portal/portal.yml' }
  if (!proyecto.startsWith(PREFIJO_RUTA)) return null
  const persona = proyecto.slice(PREFIJO_RUTA.length)
  if (!PERSONA.test(persona)) return null
  return { repo: RUTA_IA_REPO, portalYml: `personas/${persona}/portal.yml` }
}
