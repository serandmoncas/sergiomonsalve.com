'use client'

import { useState } from 'react'
import { Link } from '@/i18n/navigation'
import { WHATSAPP } from '@/lib/contact'
import { GRUPOS, type NivelGrupo } from '@/lib/grupos-estudio/grupos'

type Status = 'idle' | 'loading' | 'done' | 'error' | 'unavailable' | 'noLinks' | 'badWhatsapp'

export default function InscripcionGrupoForm({ initialGroup }: { initialGroup: NivelGrupo | null }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    whatsapp: '',
    group: initialGroup ?? '',
    goal: '',
    project: '',
    privacy: false,
    newsletter: false,
    website: ''
  })
  const [status, setStatus] = useState<Status>('idle')
  const [emailFailed, setEmailFailed] = useState(false)

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const target = e.target as HTMLInputElement
    setForm(f => ({ ...f, [key]: target.type === 'checkbox' ? target.checked : target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (status === 'loading' || !form.privacy) return
    setStatus('loading')
    try {
      const res = await fetch('/api/grupos-estudio/inscripcion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      })
      const body: { status?: string; emailFailed?: boolean; error?: string; field?: string } = await res
        .json()
        .catch(() => ({}))
      if (res.ok && body.status) {
        setEmailFailed(Boolean(body.emailFailed))
        return setStatus('done')
      }
      if (res.status === 503) return setStatus('unavailable')
      if (body.error === 'links_not_allowed') return setStatus('noLinks')
      if (body.field === 'whatsapp') return setStatus('badWhatsapp')
      setStatus('error')
    } catch {
      setStatus('error')
    }
  }

  const whatsappLink = (
    <a href={WHATSAPP.url} target="_blank" rel="noopener noreferrer" className="underline text-accent">
      WhatsApp {WHATSAPP.display}
    </a>
  )

  if (status === 'done') {
    return (
      <div className="border border-accent rounded-sm p-6 space-y-3" role="status">
        <p className="text-base font-semibold text-text">
          ¡Listo! Quedaste inscrito. Revisa tu correo y en los próximos días te escribo por WhatsApp para acordar el horario.
        </p>
        {emailFailed && (
          <p className="text-sm text-text-secondary">Si en unos minutos no te llega el correo, escríbeme por {whatsappLink}</p>
        )}
      </div>
    )
  }

  const inputClass =
    'w-full bg-surface border border-border focus:border-border-active outline-none text-text text-base sm:text-sm px-3 py-3 rounded-sm placeholder:text-text-muted transition-colors'
  const labelClass = 'block font-mono text-xs text-text-muted mb-1.5'
  const choiceClass =
    'flex items-center gap-2 border border-border rounded-sm px-3 py-3 text-sm text-text cursor-pointer has-[:checked]:border-accent'

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <fieldset className="space-y-2">
        <legend className={labelClass}>¿A qué grupo te quieres unir?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {GRUPOS.map(g => (
            <label key={g.nivel} className={choiceClass}>
              <input type="radio" name="group" value={g.nivel} required checked={form.group === g.nivel} onChange={set('group')} className="accent-accent" />
              {g.nombre}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="ge-name" className={labelClass}>Nombre</label>
          <input id="ge-name" required maxLength={80} autoComplete="name" className={inputClass} value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label htmlFor="ge-email" className={labelClass}>Correo</label>
          <input id="ge-email" type="email" required maxLength={254} autoComplete="email" className={inputClass} value={form.email} onChange={set('email')} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="ge-whatsapp" className={labelClass}>WhatsApp</label>
          <input id="ge-whatsapp" type="tel" required maxLength={30} autoComplete="tel" inputMode="tel" placeholder="300 123 4567" className={inputClass} value={form.whatsapp} onChange={set('whatsapp')} />
          <p className="mt-1 text-xs text-text-muted">Por aquí acordamos el horario del grupo.</p>
        </div>
      </div>

      <div>
        <label htmlFor="ge-goal" className={labelClass}>¿Qué quieres lograr con Claude Code?</label>
        <textarea id="ge-goal" required maxLength={500} rows={3} className={inputClass} value={form.goal} onChange={set('goal')} />
      </div>
      <div>
        <label htmlFor="ge-project" className={labelClass}>¿Tienes un proyecto o idea para trabajar en el grupo? (opcional)</label>
        <textarea id="ge-project" maxLength={300} rows={2} className={inputClass} value={form.project} onChange={set('project')} />
      </div>

      {/* Honeypot: invisible para personas */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="ge-website">Website</label>
        <input id="ge-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
      </div>

      <div className="space-y-3">
        <label className="flex items-start gap-3 text-sm text-text-secondary">
          <input type="checkbox" required checked={form.privacy} onChange={set('privacy')} className="mt-1 accent-accent" aria-label="Acepto el tratamiento de mis datos para organizar el grupo de estudio." />
          <span>
            Acepto el tratamiento de mis datos para organizar el grupo de estudio.{' '}
            <Link href="/privacidad" className="underline">Política de privacidad</Link>
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm text-text-secondary">
          <input type="checkbox" checked={form.newsletter} onChange={set('newsletter')} className="mt-1 accent-accent" />
          <span>Quiero recibir el newsletter de Sergio (puedes darte de baja cuando quieras).</span>
        </label>
      </div>

      <button
        type="submit"
        disabled={status === 'loading'}
        className="w-full sm:w-auto font-mono text-sm bg-accent text-background font-bold px-6 py-3.5 rounded-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
      >
        {status === 'loading' ? 'Enviando…' : 'Inscribirme'}
      </button>

      {status === 'error' && <p className="text-sm text-red-400" role="alert">No pudimos guardar tu inscripción. Inténtalo de nuevo en un momento.</p>}
      {status === 'noLinks' && <p className="text-sm text-red-400" role="alert">Por seguridad, no se permiten enlaces en las respuestas.</p>}
      {status === 'badWhatsapp' && (
        <p className="text-sm text-red-400" role="alert">Revisa tu número de WhatsApp (por ejemplo: 300 123 4567, o con +indicativo si estás fuera de Colombia).</p>
      )}
      {status === 'unavailable' && (
        <p className="text-sm text-red-400" role="alert">Las inscripciones no están disponibles en este momento. Escríbeme por {whatsappLink}</p>
      )}
    </form>
  )
}
