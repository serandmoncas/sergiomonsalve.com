import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { COHORTE } from '@/lib/curso-ia/cohorte'
import { GUIA_CUENTA, GUIA_CUENTA_PATH } from '@/lib/curso-ia/guia-cuenta'

// Página para inscritos: llega por el correo de confirmación y el recordatorio. No se indexa.
export const metadata: Metadata = {
  title: GUIA_CUENTA.title,
  description: GUIA_CUENTA.lede,
  alternates: { canonical: GUIA_CUENTA_PATH },
  robots: { index: false, follow: false }
}

export default function GuiaCuentaPage() {
  const g = GUIA_CUENTA
  const label = 'font-mono text-xs text-text-muted uppercase tracking-widest'

  return (
    <div className="max-w-2xl mx-auto px-5 sm:px-6 py-12 sm:py-16 space-y-12">
      <header className="space-y-4">
        <p className="font-mono text-xs text-accent">
          <Link href="/curso-ia" className="hover:underline">{'// curso gratuito de IA'}</Link>
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight text-text text-balance">{g.title}</h1>
        <p className="text-base text-text-secondary leading-relaxed">{g.lede}</p>
      </header>

      <section className="space-y-3">
        <p className={label}>Ten a la mano</p>
        <ul className="space-y-2 list-disc pl-5 text-sm text-text-secondary leading-relaxed">
          {g.needs.map(item => <li key={item}>{item}</li>)}
        </ul>
        <p className="text-sm text-text-secondary leading-relaxed border-l-2 border-accent pl-4">{g.phoneOnly}</p>
      </section>

      <section className="space-y-4">
        <p className={label}>Los pasos</p>
        <ol className="space-y-4">
          {g.steps.map((step, i) => (
            <li key={step.title} className="bg-surface border border-border rounded-sm p-5 space-y-2">
              <h2 className="text-base font-semibold text-text">
                <span className="font-mono text-accent mr-2">{i + 1}.</span>
                {step.title}
              </h2>
              {step.body.map(p => (
                <p key={p} className="text-sm text-text-secondary leading-relaxed">{p}</p>
              ))}
              {step.aside && (
                <div className="mt-3 space-y-2 border-l-2 border-accent pl-4">
                  {step.aside.map(p => (
                    <p key={p} className="text-sm text-text-secondary leading-relaxed">{p}</p>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-text">{g.troubles.title}</h2>
        <ul className="space-y-2 list-disc pl-5 text-sm text-text-secondary leading-relaxed">
          {g.troubles.items.map(item => <li key={item}>{item}</li>)}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-text">{g.planB.title}</h2>
        <p className="text-sm text-text-secondary leading-relaxed">{g.planB.intro}</p>
        <ol className="space-y-1 list-decimal pl-5 text-sm text-text-secondary leading-relaxed">
          {g.planB.steps.map(item => <li key={item}>{item}</li>)}
        </ol>
        <p className="text-sm text-text-secondary leading-relaxed">{g.planB.outro}</p>
      </section>

      <section className="space-y-4">
        <p className="text-sm text-text-secondary leading-relaxed">{g.help}</p>
        <a
          href={COHORTE.whatsapp.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block font-mono text-xs border border-accent text-accent px-4 py-2.5 rounded-sm hover:bg-accent hover:text-background transition-colors"
        >
          WhatsApp · {COHORTE.whatsapp.display}
        </a>
      </section>
    </div>
  )
}
