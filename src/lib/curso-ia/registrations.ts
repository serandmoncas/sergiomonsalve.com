import { createAdminClient } from '@/lib/supabase/server'
import { COHORTE } from './cohorte'

export type RegistrationStatus = 'confirmed' | 'waitlist'
export type Device = 'computer' | 'phone'
export type AiExperience = 'never' | 'sometimes' | 'often'

export type SeatInput = {
  email: string
  name: string
  whatsapp: string
  device: Device
  aiExperience: AiExperience
  goal: string
  project: string
  newsletter: boolean
  closed: boolean
}

export type SeatClaim = { status: RegistrationStatus; isNew: boolean; shouldEmail: boolean }

// La migración 009 se aplica a mano: si falta la tabla o la función, la API responde 503.
export class RegistrationsUnavailable extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RegistrationsUnavailable'
  }
}

const MISSING_CODES = new Set(['42P01', '42883', 'PGRST202', 'PGRST205'])

export function toError(error: { code?: string; message?: string }): Error {
  const message = error.message ?? 'Supabase error'
  return error.code && MISSING_CODES.has(error.code) ? new RegistrationsUnavailable(message) : new Error(message)
}

// Asigna el cupo de forma atómica (ver claim_course_seat en 009_course_registrations.sql).
export async function claimCourseSeat(input: SeatInput): Promise<SeatClaim> {
  const supabase = createAdminClient()
  const { data, error } = await supabase.rpc('claim_course_seat', {
    p_cohort: COHORTE.slug,
    p_email: input.email,
    p_name: input.name,
    p_whatsapp: input.whatsapp,
    p_device: input.device,
    p_ai_experience: input.aiExperience,
    p_goal: input.goal,
    p_project: input.project,
    p_newsletter: input.newsletter,
    p_capacity: COHORTE.capacity,
    p_closed: input.closed
  })
  if (error) throw toError(error)
  const row = (Array.isArray(data) ? data[0] : data) as
    | { status: RegistrationStatus; is_new: boolean; should_email: boolean }
    | null
    | undefined
  if (!row) throw new Error('claim_course_seat returned no row')
  return { status: row.status, isNew: row.is_new, shouldEmail: row.should_email }
}

export async function markEmailSent(email: string): Promise<void> {
  const supabase = createAdminClient()
  const { error } = await supabase
    .from('course_registrations')
    .update({ last_email_sent_at: new Date().toISOString() })
    .eq('cohort', COHORTE.slug)
    .eq('email', email)
  if (error) throw toError(error)
}

// null si la tabla no existe o Supabase falla: la página se muestra sin contador.
export async function countConfirmed(): Promise<number | null> {
  try {
    const supabase = createAdminClient()
    const { count, error } = await supabase
      .from('course_registrations')
      .select('id', { count: 'exact', head: true })
      .eq('cohort', COHORTE.slug)
      .eq('status', 'confirmed')
    if (error || typeof count !== 'number') return null
    return count
  } catch {
    return null
  }
}

export async function confirmFromWaitlist(email: string): Promise<{ name: string } | null> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('course_registrations')
    .update({ status: 'confirmed' })
    .eq('cohort', COHORTE.slug)
    .eq('email', email)
    .eq('status', 'waitlist')
    .select('name')
    .maybeSingle()
  if (error) throw toError(error)
  return data ? { name: (data as { name: string }).name } : null
}

export type PromoteResult =
  | { ok: true; name: string }
  | { ok: false; reason: 'full'; confirmed: number }
  | { ok: false; reason: 'not_waitlisted' | 'unknown_count' }

// Para el script de confirmación: no deja pasar de COHORTE.capacity salvo con force
// (por ejemplo, cuando se libera un cupo y todavía no se marcó a alguien como cancelled).
export async function promoteFromWaitlist(email: string, opts: { force?: boolean } = {}): Promise<PromoteResult> {
  if (!opts.force) {
    const confirmed = await countConfirmed()
    if (confirmed === null) return { ok: false, reason: 'unknown_count' }
    if (confirmed >= COHORTE.capacity) return { ok: false, reason: 'full', confirmed }
  }
  const row = await confirmFromWaitlist(email)
  return row ? { ok: true, name: row.name } : { ok: false, reason: 'not_waitlisted' }
}

export type Registration = {
  name: string
  email: string
  whatsapp: string
  device: Device
  aiExperience: AiExperience
  goal: string
  project: string
  status: RegistrationStatus | 'cancelled'
  newsletter: boolean
  createdAt: string
  emailSent: boolean
}

type RegistrationRow = {
  name: string
  email: string
  whatsapp: string
  device: Device
  ai_experience: AiExperience
  goal: string
  project: string
  status: Registration['status']
  newsletter: boolean
  created_at: string
  last_email_sent_at: string | null
}

// Para /admin/curso-ia: todas las inscripciones de la cohorte, en orden de llegada.
export async function listRegistrations(): Promise<Registration[]> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('course_registrations')
    .select('name, email, whatsapp, device, ai_experience, goal, project, status, newsletter, created_at, last_email_sent_at')
    .eq('cohort', COHORTE.slug)
    .order('created_at', { ascending: true })
  if (error) throw toError(error)
  return ((data ?? []) as RegistrationRow[]).map(r => ({
    name: r.name,
    email: r.email,
    whatsapp: r.whatsapp,
    device: r.device,
    aiExperience: r.ai_experience,
    goal: r.goal,
    project: r.project,
    status: r.status,
    newsletter: r.newsletter,
    createdAt: r.created_at,
    emailSent: r.last_email_sent_at !== null
  }))
}

// Libera el cupo (o saca de la lista de espera). true si había algo que cancelar.
export async function cancelRegistration(email: string): Promise<boolean> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('course_registrations')
    .update({ status: 'cancelled' })
    .eq('cohort', COHORTE.slug)
    .eq('email', email)
    .in('status', ['confirmed', 'waitlist'])
    .select('email')
    .maybeSingle()
  if (error) throw toError(error)
  return data !== null
}
