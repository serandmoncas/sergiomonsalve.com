import { COHORTE } from './cohorte'
import { GUIA_CUENTA_URL } from './guia-cuenta'
import type { RegistrationStatus } from './registrations'
import type { RegistrationRequest } from './schema'

export type EmailMessage = { subject: string; text: string; html: string }

const SESSIONS = [
  'Clase 1: tu primera conversación útil y segura, y creas tu Palacio de Memoria (la biografía que le da contexto a la IA)',
  'Clase 2: la IA con tus papeles, fotos y voz, y cómo no caer en estafas',
  'Clase 3: tu asistente personal, que organiza tu día con lo que sabe de ti',
  'Clase 4: úsalo en tu día a día y mira hasta dónde llega esto'
]
const HOURS =
  'Empezamos el miércoles 9 de diciembre. El horario lo acordamos con el grupo por WhatsApp, y todas las clases son por Google Meet.'

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function greeting(name: string) {
  return name ? `Hola, ${name}:` : 'Hola:'
}

const SIGNATURE = 'Sergio Monsalve'

// Bloques: un string es un párrafo; un array es una lista.
function build(subject: string, blocks: (string | string[])[]): EmailMessage {
  const text = blocks
    .map(b => (Array.isArray(b) ? b.map((item, i) => `${i + 1}. ${item}`).join('\n') : b))
    .join('\n\n')
  const html = blocks
    .map(b =>
      Array.isArray(b)
        ? `<ol>${b.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ol>`
        : `<p>${escapeHtml(b)}</p>`
    )
    .join('\n')
  return { subject, text, html }
}

export function confirmedEmail(name: string): EmailMessage {
  return build('Tienes cupo en el curso gratuito de IA', [
    greeting(name),
    'Tienes cupo en el curso gratuito de IA de diciembre. Estas son las 4 clases:',
    SESSIONS,
    HOURS,
    'El enlace de Google Meet te llega por WhatsApp y por correo 2 días antes de la primera clase (videollamada; en el computador no hay que instalar nada).',
    `Antes de empezar, crea tu cuenta gratuita en claude.ai (toma 5 minutos). Aquí está la guía paso a paso: ${GUIA_CUENTA_URL}`,
    'Cuando la tengas, escríbeme "listo" por WhatsApp. Si no quieres dar tu celular, no hay problema: haces el curso con Gemini, y la guía también lo explica.',
    `Mi WhatsApp: ${COHORTE.whatsapp.display} · ${COHORTE.whatsapp.url}`,
    `Nos vemos el miércoles 9.\n${SIGNATURE}`
  ])
}

export function waitlistEmail(name: string, closed: boolean): EmailMessage {
  if (closed) {
    return build('El grupo de diciembre ya empezó', [
      greeting(name),
      'Gracias por inscribirte. Este grupo ya empezó, pero quedaste anotado. Te avisamos del próximo curso.',
      `Si tienes preguntas, escríbeme por WhatsApp: ${COHORTE.whatsapp.url}`,
      SIGNATURE
    ])
  }
  return build('Estás en la lista de espera del curso de IA', [
    greeting(name),
    `Los ${COHORTE.capacity} cupos del curso de diciembre ya se llenaron, pero quedaste en la lista de espera. Si se libera un cupo, te escribo en orden de llegada.`,
    `Si tienes preguntas, escríbeme por WhatsApp: ${COHORTE.whatsapp.url}`,
    SIGNATURE
  ])
}

const DEVICE: Record<RegistrationRequest['device'], string> = { computer: 'computador', phone: 'solo celular' }
const EXPERIENCE: Record<RegistrationRequest['aiExperience'], string> = {
  never: 'nunca',
  sometimes: 'alguna vez',
  often: 'la usa seguido'
}

export function ownerNotice(
  r: RegistrationRequest,
  status: RegistrationStatus,
  confirmedCount: number | null
): { subject: string; text: string } {
  const label = status === 'confirmed' ? 'Confirmada' : 'Lista de espera'
  return {
    subject: `Curso IA: ${label} — ${r.name} (${confirmedCount ?? '?'}/${COHORTE.capacity})`,
    text: [
      `${r.name} <${r.email}>`,
      `WhatsApp: ${r.whatsapp}`,
      `Se conecta desde: ${DEVICE[r.device]} · Ha usado IA: ${EXPERIENCE[r.aiExperience]}`,
      `Newsletter: ${r.newsletter ? 'sí' : 'no'}`,
      '',
      `¿Qué quiere hacer con la IA? ${r.goal}`,
      `Proyecto para la página: ${r.project || '—'}`
    ].join('\n')
  }
}
