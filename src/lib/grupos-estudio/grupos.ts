// Grupos de estudio de Claude Code. Única fuente de los niveles, su contenido y los enlaces.
// La página solo existe en español, por eso el texto vive aquí y no en messages/.

// WhatsApp propio de los grupos de estudio (distinto del WHATSAPP general del sitio).
export const WHATSAPP_GRUPOS = {
  number: '573128424438',
  display: '+57 312 842 4438',
  url: 'https://wa.me/573128424438'
} as const

export type NivelGrupo = 'principiante' | 'intermedio' | 'avanzado'

export type Grupo = {
  nivel: NivelGrupo
  nombre: string
  paraQuien: string
  temas: string[]
  materiales: string[]
}

export const GRUPOS: Grupo[] = [
  {
    nivel: 'principiante',
    nombre: 'Principiante',
    paraQuien: 'Nunca has usado Claude Code o apenas empiezas. No hace falta saber programar.',
    temas: [
      'Instalar Claude Code y abrir tu primer proyecto',
      'Conversar con una carpeta: leer, ordenar y crear archivos',
      'Escribir tu CLAUDE.md para que te entienda a la primera',
      'Revisar lo que hizo antes de aceptarlo'
    ],
    materiales: ['Claude Code 101 (Anthropic Academy, gratis)', 'Claude Code Full Course (freeCodeCamp, gratis)']
  },
  {
    nivel: 'intermedio',
    nombre: 'Intermedio',
    paraQuien: 'Ya lo usas para tareas sueltas y quieres que trabaje con tus herramientas.',
    temas: [
      'Skills propias para tareas que repites',
      'Conexiones MCP con tus herramientas',
      'Subagentes y hooks',
      'Automatizar un flujo de trabajo real'
    ],
    materiales: ['Claude Code in Action (Anthropic Academy, gratis)', 'Agent Skills with Anthropic (DeepLearning.AI, gratis)']
  },
  {
    nivel: 'avanzado',
    nombre: 'Avanzado',
    paraQuien: 'Construyes con Claude Code y quieres llevar agentes a producción.',
    temas: [
      'Plugins y servidores MCP propios',
      'Agent SDK y Claude Code en CI',
      'Evaluaciones: medir si tu agente funciona',
      'Seguridad (prompt injection) y costos'
    ],
    materiales: ['Building with the Claude API (Anthropic Academy, gratis)', 'Claude Code Essentials (freeCodeCamp, gratis)']
  }
]

export const NIVELES = GRUPOS.map(g => g.nivel) as [NivelGrupo, ...NivelGrupo[]]

export function esNivel(value: unknown): value is NivelGrupo {
  return typeof value === 'string' && (NIVELES as string[]).includes(value)
}

export function grupoPorNivel(nivel: NivelGrupo): Grupo {
  return GRUPOS.find(g => g.nivel === nivel)!
}

// Cada nivel es una cohorte en course_registrations: una persona puede estar en varios grupos.
export function cohorteDe(nivel: NivelGrupo): string {
  return `grupos-estudio-${nivel}`
}

// Enlace de inscripción directo a un grupo: abre el formulario con ese nivel elegido.
export const PAGINA = '/es/grupos-estudio'
export function enlaceInscripcion(nivel: NivelGrupo): string {
  return `${PAGINA}?grupo=${nivel}#inscripcion`
}

export function whatsappGrupo(nivel?: NivelGrupo): string {
  const texto = nivel
    ? `Hola, Sergio. Quiero más información sobre el grupo de estudio ${grupoPorNivel(nivel).nombre.toLowerCase()} de Claude Code.`
    : 'Hola, Sergio. Quiero más información sobre los grupos de estudio de Claude Code.'
  return `${WHATSAPP_GRUPOS.url}?text=${encodeURIComponent(texto)}`
}

export const REDES = [
  { nombre: 'Instagram', usuario: '@samonsalvec', url: 'https://www.instagram.com/samonsalvec/' },
  { nombre: 'LinkedIn', usuario: 'samonsalvec', url: 'https://www.linkedin.com/in/samonsalvec/' },
  { nombre: 'GitHub', usuario: 'serandmoncas', url: 'https://github.com/serandmoncas' }
] as const
