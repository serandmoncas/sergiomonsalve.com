import { WHATSAPP } from '@/lib/contact'
import type { EmailMessage } from '@/lib/curso-ia/email-copy'
import { grupoPorNivel } from './grupos'
import type { InscripcionGrupo } from './schema'

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Bloques: un string es un párrafo; un array es una lista.
function build(subject: string, blocks: (string | string[])[]): EmailMessage {
  const text = blocks
    .map(b => (Array.isArray(b) ? b.map(item => `- ${item}`).join('\n') : b))
    .join('\n\n')
  const html = blocks
    .map(b => (Array.isArray(b) ? `<ul>${b.map(i => `<li>${escapeHtml(i)}</li>`).join('')}</ul>` : `<p>${escapeHtml(b)}</p>`))
    .join('\n')
  return { subject, text, html }
}

export function bienvenidaGrupo(r: Pick<InscripcionGrupo, 'name' | 'group'>): EmailMessage {
  const grupo = grupoPorNivel(r.group)
  return build(`Estás en el grupo de estudio ${grupo.nombre.toLowerCase()} de Claude Code`, [
    r.name ? `Hola, ${r.name}:` : 'Hola:',
    `Quedaste inscrito en el grupo de estudio ${grupo.nombre.toLowerCase()} de Claude Code.`,
    'Los horarios son flexibles: en los próximos días te escribo por WhatsApp para acordar con el grupo el día y la hora que mejor nos sirvan.',
    'Lo que vamos a trabajar:',
    grupo.temas,
    'Si quieres adelantar, estos materiales son gratuitos:',
    grupo.materiales,
    `Mi WhatsApp: ${WHATSAPP.display} · ${WHATSAPP.url}`,
    'Sergio Monsalve'
  ])
}

export function avisoGrupo(r: InscripcionGrupo): { subject: string; text: string } {
  const grupo = grupoPorNivel(r.group)
  return {
    subject: `Grupo de estudio ${grupo.nombre}: ${r.name}`,
    text: [
      `${r.name} <${r.email}>`,
      `WhatsApp: ${r.whatsapp}`,
      `Grupo: ${grupo.nombre}`,
      `Newsletter: ${r.newsletter ? 'sí' : 'no'}`,
      '',
      `¿Qué quiere lograr? ${r.goal}`,
      `Proyecto: ${r.project || '—'}`
    ].join('\n')
  }
}
