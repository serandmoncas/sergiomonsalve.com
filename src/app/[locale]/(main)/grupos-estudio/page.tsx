import type { Metadata } from 'next'
import InscripcionGrupoForm from '@/components/grupos-estudio/InscripcionGrupoForm'
import { WHATSAPP } from '@/lib/contact'
import { enlaceInscripcion, esNivel, GRUPOS, PAGINA, REDES, whatsappGrupo } from '@/lib/grupos-estudio/grupos'

const TITLE = 'Grupos de estudio de Claude Code'
const DESCRIPTION =
  'Aprende Claude Code acompañado: grupos para principiantes, intermedios y avanzados, con horarios flexibles y personas que revisan tu avance.'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PAGINA },
  openGraph: { title: `${TITLE} — Sergio Monsalve`, description: DESCRIPTION, url: PAGINA }
}

export default async function GruposEstudioPage({ searchParams }: { searchParams: Promise<{ grupo?: string }> }) {
  const { grupo } = await searchParams
  const initialGroup = esNivel(grupo) ? grupo : null

  const label = 'font-mono text-xs text-text-muted uppercase tracking-widest'
  const outline =
    'inline-block font-mono text-xs border border-accent text-accent px-4 py-2.5 rounded-sm hover:bg-accent hover:text-background transition-colors'

  return (
    <div className="max-w-3xl mx-auto px-5 sm:px-6 py-12 sm:py-16 space-y-16">
      <header className="space-y-5">
        <p className="font-mono text-xs text-accent">{'// grupos de estudio · claude code'}</p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-text text-balance">
          Aprender Claude Code es más fácil en compañía
        </h1>
        <p className="text-base text-text-secondary leading-relaxed">
          Tres grupos, uno por nivel. Cada quien avanza a su ritmo con un proyecto propio, y el grupo revisa tu trabajo y te
          acompaña en el proceso.
        </p>
        <ul className="flex flex-wrap gap-2">
          {['Principiante, intermedio y avanzado', 'Horarios flexibles', 'Proyecto propio', 'Revisión entre pares'].map(chip => (
            <li key={chip} className="font-mono text-xs border border-border text-text-secondary px-3 py-1.5 rounded-sm">{chip}</li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <a href="#inscripcion" className="font-mono text-sm bg-accent text-background font-bold px-6 py-3.5 rounded-sm hover:opacity-90 transition-opacity">
            Inscríbete aquí
          </a>
          <a href={whatsappGrupo()} target="_blank" rel="noopener noreferrer" className={outline}>
            Escríbeme a WhatsApp · {WHATSAPP.display}
          </a>
        </div>
      </header>

      <section className="space-y-6">
        <div className="space-y-2">
          <p className={label}>Los grupos</p>
          <h2 className="text-2xl font-bold text-text">Entras donde estás hoy</h2>
        </div>
        <ol className="space-y-4">
          {GRUPOS.map((g, i) => (
            <li key={g.nivel} id={g.nivel} className="bg-surface border border-border rounded-sm p-5 space-y-3 scroll-mt-20">
              <p className="font-mono text-xs text-accent">{`0${i + 1}`} · {g.nombre.toUpperCase()}</p>
              <p className="text-sm text-text-secondary leading-relaxed">{g.paraQuien}</p>
              <ul className="list-disc pl-5 text-sm text-text-secondary leading-relaxed space-y-1">
                {g.temas.map(t => <li key={t}>{t}</li>)}
              </ul>
              <p className="text-xs text-text-muted">Materiales: {g.materiales.join(' · ')}</p>
              <div className="flex flex-wrap gap-3 pt-1">
                <a href={enlaceInscripcion(g.nivel)} className="font-mono text-xs bg-accent text-background font-bold px-4 py-2.5 rounded-sm hover:opacity-90 transition-opacity">
                  Inscribirme en {g.nombre.toLowerCase()}
                </a>
                <a href={whatsappGrupo(g.nivel)} target="_blank" rel="noopener noreferrer" className={outline}>
                  Más información por WhatsApp
                </a>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-4">
        <p className={label}>Cómo funciona</p>
        <h2 className="text-2xl font-bold text-text">Horarios flexibles, acompañamiento real</h2>
        <ul className="space-y-2 list-disc pl-5 text-sm text-text-secondary leading-relaxed">
          <li>Te inscribes en el grupo de tu nivel y te escribo por WhatsApp.</li>
          <li>Acordamos con el grupo el día y la hora que mejor nos sirvan.</li>
          <li>Cada quien trabaja en su proyecto, y en cada encuentro mostramos avances y nos revisamos entre todos.</li>
          <li>Nos apoyamos en cursos gratuitos de Anthropic Academy, DeepLearning.AI y freeCodeCamp.</li>
        </ul>
      </section>

      <section id="inscripcion" className="space-y-6 scroll-mt-20">
        <div className="space-y-2">
          <p className={label}>Inscripción</p>
          <h2 className="text-2xl font-bold text-text">Inscríbete aquí</h2>
          <p className="text-sm text-text-secondary">Elige tu grupo y te contacto para acordar el horario.</p>
        </div>
        <InscripcionGrupoForm initialGroup={initialGroup} />
      </section>

      <section className="space-y-4">
        <p className={label}>Sígueme</p>
        <ul className="flex flex-wrap gap-3">
          {REDES.map(r => (
            <li key={r.nombre}>
              <a href={r.url} target="_blank" rel="noopener noreferrer" className={outline}>
                {r.nombre} · {r.usuario}
              </a>
            </li>
          ))}
          <li>
            <a href={whatsappGrupo()} target="_blank" rel="noopener noreferrer" className={outline}>
              WhatsApp · {WHATSAPP.display}
            </a>
          </li>
        </ul>
      </section>
    </div>
  )
}
