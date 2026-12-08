import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { leerPortal } from '@/lib/clientes/acceso'
import { PortalMarkdown } from '@/components/clientes/PortalMarkdown'

type Props = {
  params: Promise<{ locale: string; proyecto: string }>
  searchParams: Promise<{ k?: string | string[]; doc?: string | string[] }>
}

// Portal privado de un cliente: enlace secreto (?k=), sin índice, sin sitemap, sin referrer.
export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'clientes' })
  return {
    title: t('metaTitle'),
    robots: { index: false, follow: false, nocache: true },
    referrer: 'no-referrer',
  }
}

export default async function PortalClientePage({ params, searchParams }: Props) {
  const { locale, proyecto } = await params
  const { k, doc } = await searchParams
  const vista = await leerPortal(proyecto, k, doc)
  if (!vista) notFound()

  const t = await getTranslations({ locale, namespace: 'clientes' })
  const { portal, modo, activo, markdown } = vista
  const clave = typeof k === 'string' ? k : null
  const href = (slug: string) => {
    const q = new URLSearchParams()
    if (clave) q.set('k', clave)
    q.set('doc', slug)
    return `?${q.toString()}`
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-16 space-y-10">
      {modo === 'borrador' && (
        <p className="font-mono text-xs border border-accent text-accent px-3 py-2">{t('borrador')}</p>
      )}
      <header className="space-y-3 border-b border-border pb-8">
        <p className="font-mono text-xs text-accent">{t('etiqueta')}</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-text text-balance">{portal.titulo}</h1>
        <p className="text-sm text-text-secondary">{portal.cliente}</p>
      </header>
      <nav aria-label={t('documentos')} className="flex flex-wrap gap-2">
        {portal.documentos.map(d => (
          <a
            key={d.slug}
            href={href(d.slug)}
            aria-current={d.slug === activo.slug ? 'page' : undefined}
            className={
              d.slug === activo.slug
                ? 'font-mono text-xs px-3 py-2 border border-accent text-accent'
                : 'font-mono text-xs px-3 py-2 border border-border text-text-secondary hover:text-text'
            }
          >
            {d.titulo}
          </a>
        ))}
      </nav>
      <article>{markdown ? <PortalMarkdown markdown={markdown} /> : <p className="text-text-secondary">{t('noDisponible')}</p>}</article>
      <footer className="border-t border-border pt-6 font-mono text-xs text-text-muted">{t('pie')}</footer>
    </div>
  )
}
