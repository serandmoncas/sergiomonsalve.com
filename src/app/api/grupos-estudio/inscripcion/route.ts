import { NextResponse } from 'next/server'
import { RegistrationsUnavailable } from '@/lib/curso-ia/registrations'
import { avisoGrupo, bienvenidaGrupo } from '@/lib/grupos-estudio/email-copy'
import { inscribirEnGrupo, marcarCorreoEnviado, type GroupClaim } from '@/lib/grupos-estudio/registrations'
import { inscripcionGrupoSchema } from '@/lib/grupos-estudio/schema'
import { isHoneypotFilled, LINK_MESSAGE } from '@/lib/mapa/schema'
import { recordCourseNewsletter } from '@/lib/mapa/subscribers'
import { sendCourseEmail, sendCourseOwnerNotice, subscribeNewsletterContact } from '@/lib/resend'

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  if (isHoneypotFilled(body)) return NextResponse.json({ success: true })

  const parsed = inscripcionGrupoSchema.safeParse(body)
  if (!parsed.success) {
    const issue = parsed.error.issues.find(i => i.message === LINK_MESSAGE) ?? parsed.error.issues[0]
    const field = issue.path.join('.')
    const error = issue.message === LINK_MESSAGE ? 'links_not_allowed' : 'invalid'
    return NextResponse.json({ error, field }, { status: 400 })
  }
  const inscripcion = parsed.data

  let claim: GroupClaim
  try {
    claim = await inscribirEnGrupo(inscripcion)
  } catch (error) {
    console.error('Study group registration error:', error)
    if (error instanceof RegistrationsUnavailable) {
      return NextResponse.json({ error: 'unavailable' }, { status: 503 })
    }
    return NextResponse.json({ error: 'save_failed' }, { status: 500 })
  }

  // La inscripción ya quedó guardada: si el correo falla, se avisa en la respuesta.
  let emailFailed = false
  if (claim.shouldEmail) {
    try {
      await sendCourseEmail(inscripcion.email, bienvenidaGrupo(inscripcion))
    } catch (error) {
      emailFailed = true
      console.error('Study group email error:', error)
    }
    if (!emailFailed) {
      try {
        await marcarCorreoEnviado(inscripcion.group, inscripcion.email)
      } catch (error) {
        console.error('Study group email mark error:', error)
      }
    }
  }

  if (claim.isNew) {
    try {
      await sendCourseOwnerNotice(avisoGrupo(inscripcion))
    } catch (error) {
      console.error('Study group owner notice error:', error)
    }
    if (inscripcion.newsletter) {
      try {
        await recordCourseNewsletter(inscripcion.email, inscripcion.name)
        await subscribeNewsletterContact(inscripcion.email, inscripcion.name)
      } catch (error) {
        console.error('Study group newsletter error:', error)
      }
    }
  }

  return NextResponse.json({ status: 'registered', emailFailed })
}
