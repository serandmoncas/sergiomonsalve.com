'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { isAdminEmail } from '@/lib/auth/admin'
import { cancelRegistration, markEmailSent, promoteFromWaitlist } from '@/lib/curso-ia/registrations'
import { confirmedEmail } from '@/lib/curso-ia/email-copy'
import { sendCourseEmail } from '@/lib/resend'

export type Resultado = { ok: boolean; mensaje: string }

// Las server actions son endpoints públicos: cada una vuelve a comprobar que quien llama es admin.
async function esAdmin(): Promise<boolean> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    return isAdminEmail(user?.email)
  } catch {
    return false
  }
}

const NO_AUTORIZADO: Resultado = { ok: false, mensaje: 'No autorizado.' }

function refrescar() {
  revalidatePath('/[locale]/admin/curso-ia', 'page')
}

// Pasa a alguien de la lista de espera a confirmado y le manda "Tienes cupo" (igual que npm run curso-ia:confirmar).
export async function confirmar(email: string): Promise<Resultado> {
  if (!(await esAdmin())) return NO_AUTORIZADO
  let r: Awaited<ReturnType<typeof promoteFromWaitlist>>
  try {
    r = await promoteFromWaitlist(email)
  } catch {
    return { ok: false, mensaje: 'Supabase falló. Inténtalo de nuevo.' }
  }
  if (!r.ok) {
    refrescar()
    if (r.reason === 'full') return { ok: false, mensaje: `Ya hay ${r.confirmed} confirmados. Cancela primero a quien se retiró.` }
    if (r.reason === 'unknown_count') return { ok: false, mensaje: 'No se pudo contar los confirmados. Inténtalo de nuevo.' }
    return { ok: false, mensaje: 'Esa persona ya no está en la lista de espera.' }
  }
  refrescar()
  try {
    await sendCourseEmail(email, confirmedEmail(r.name))
    await markEmailSent(email)
    return { ok: true, mensaje: `${r.name} quedó confirmada y le llegó el correo "Tienes cupo".` }
  } catch {
    return { ok: true, mensaje: `${r.name} quedó confirmada, pero el correo falló: escríbele por WhatsApp.` }
  }
}

export async function cancelar(email: string): Promise<Resultado> {
  if (!(await esAdmin())) return NO_AUTORIZADO
  try {
    const hecho = await cancelRegistration(email)
    refrescar()
    return hecho ? { ok: true, mensaje: 'Inscripción cancelada: el cupo quedó libre.' } : { ok: false, mensaje: 'Ya estaba cancelada.' }
  } catch {
    return { ok: false, mensaje: 'Supabase falló. Inténtalo de nuevo.' }
  }
}
