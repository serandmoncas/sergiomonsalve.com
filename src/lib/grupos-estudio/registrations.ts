import { createAdminClient } from '@/lib/supabase/server'
import { toError, type AiExperience } from '@/lib/curso-ia/registrations'
import { cohorteDe, type NivelGrupo } from './grupos'
import type { InscripcionGrupo } from './schema'

// Los grupos reusan course_registrations y claim_course_seat (migración 009), una cohorte por nivel.
// No tienen cupo: la capacidad es un tope alto solo para que la función siempre confirme.
const SIN_CUPO = 10000

// La tabla exige device y ai_experience. Claude Code se usa en computador, y el nivel elegido
// es la mejor señal de experiencia que tenemos.
const EXPERIENCIA: Record<NivelGrupo, AiExperience> = {
  principiante: 'never',
  intermedio: 'sometimes',
  avanzado: 'often'
}

export type GroupClaim = { isNew: boolean; shouldEmail: boolean }

export async function inscribirEnGrupo(input: InscripcionGrupo): Promise<GroupClaim> {
  const supabase = createAdminClient()
  const { data, error } = await supabase.rpc('claim_course_seat', {
    p_cohort: cohorteDe(input.group),
    p_email: input.email,
    p_name: input.name,
    p_whatsapp: input.whatsapp,
    p_device: 'computer',
    p_ai_experience: EXPERIENCIA[input.group],
    p_goal: input.goal,
    p_project: input.project,
    p_newsletter: input.newsletter,
    p_capacity: SIN_CUPO,
    p_closed: false
  })
  if (error) throw toError(error)
  const row = (Array.isArray(data) ? data[0] : data) as { is_new: boolean; should_email: boolean } | null | undefined
  if (!row) throw new Error('claim_course_seat returned no row')
  return { isNew: row.is_new, shouldEmail: row.should_email }
}

export async function marcarCorreoEnviado(nivel: NivelGrupo, email: string): Promise<void> {
  const supabase = createAdminClient()
  const { error } = await supabase
    .from('course_registrations')
    .update({ last_email_sent_at: new Date().toISOString() })
    .eq('cohort', cohorteDe(nivel))
    .eq('email', email)
  if (error) throw toError(error)
}
