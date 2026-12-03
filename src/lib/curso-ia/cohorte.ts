import { WHATSAPP } from '@/lib/contact'

// Configuración de la cohorte del curso gratuito de IA de diciembre.
// Es la única fuente de la fecha de inicio, el cupo, el cierre y el WhatsApp público.

export type SessionTopic = 's1' | 's2' | 's3' | 's4'

export const COHORTE = {
  slug: 'ia-diciembre-2026',
  capacity: 20,
  // 9 dic 2026 a las 19:00 en Colombia (UTC−5) = medianoche UTC del 10 dic.
  closesAt: new Date('2026-12-10T00:00:00Z'),
  // Horario flexible (decisión de Sergio, 3 dic 2026): solo se fija el inicio; el resto
  // de fechas y la hora se acuerdan con el grupo.
  startDate: '2026-12-09',
  sessions: [{ topicKey: 's1' }, { topicKey: 's2' }, { topicKey: 's3' }, { topicKey: 's4' }] as {
    topicKey: SessionTopic
  }[],
  // ID del video de invitación en YouTube. null mientras no exista: la página oculta la sección.
  youtubeId: null as string | null,
  whatsapp: WHATSAPP
} as const

export function isClosed(now: Date): boolean {
  return now.getTime() >= COHORTE.closesAt.getTime()
}
