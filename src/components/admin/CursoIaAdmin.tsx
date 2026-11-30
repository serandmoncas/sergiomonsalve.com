'use client'

import { useState, useTransition } from 'react'
import type { Registration } from '@/lib/curso-ia/registrations'
import { enlaceWhatsapp, listaWhatsapp, resumen } from '@/lib/curso-ia/admin'
import { cancelar, confirmar, type Resultado } from '@/app/[locale]/(main)/admin/curso-ia/acciones'

const DISPOSITIVO = { computer: 'Computador', phone: 'Solo celular' } as const
const EXPERIENCIA = { never: 'Nunca ha usado IA', sometimes: 'Alguna vez', often: 'La usa seguido' } as const

const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export default function CursoIaAdmin({ rows, capacity }: { rows: Registration[] | null; capacity: number }) {
  const [aviso, setAviso] = useState<Resultado | null>(null)
  const [copiado, setCopiado] = useState(false)

  if (rows === null) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-text mb-2">Curso de IA · inscritos</h1>
        <p className="text-sm text-red-500">No se pudo leer la tabla de inscripciones. Revisa Supabase.</p>
      </div>
    )
  }

  const r = resumen(rows)
  const grupos = [
    { titulo: 'Confirmados', lista: rows.filter(x => x.status === 'confirmed') },
    { titulo: 'Lista de espera', lista: rows.filter(x => x.status === 'waitlist') },
    { titulo: 'Cancelados', lista: rows.filter(x => x.status === 'cancelled') },
  ]

  async function copiar() {
    try {
      await navigator.clipboard.writeText(listaWhatsapp(rows!))
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setAviso({ ok: false, mensaje: 'No se pudo copiar. Copia los números a mano.' })
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-text mb-2">Curso de IA · inscritos</h1>
      <p className="text-sm text-text-secondary mb-6">
        {r.confirmed} de {capacity} confirmados · quedan {r.left} · {r.waitlist} en espera · {r.cancelled} cancelados
      </p>

      <div className="flex flex-wrap gap-3 mb-6">
        <button
          type="button"
          onClick={copiar}
          disabled={r.confirmed === 0}
          className="bg-accent text-background font-mono text-xs px-4 py-2 rounded-sm disabled:opacity-40"
        >
          {copiado ? 'Copiado ✓' : 'Copiar WhatsApp de confirmados'}
        </button>
      </div>

      {aviso && (
        <p role="status" className={`text-sm mb-6 ${aviso.ok ? 'text-accent' : 'text-red-500'}`}>
          {aviso.mensaje}
        </p>
      )}

      <div className="space-y-10">
        {grupos.map(({ titulo, lista }) => (
          <section key={titulo}>
            <h2 className="font-mono text-xs text-text-muted uppercase tracking-widest mb-3">
              {titulo} ({lista.length})
            </h2>
            {lista.length === 0 ? (
              <p className="text-sm text-text-secondary">Nadie todavía.</p>
            ) : (
              <ol className="space-y-3">
                {lista.map((x, i) => (
                  <Tarjeta key={x.email} x={x} n={i + 1} onResultado={setAviso} />
                ))}
              </ol>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}

function Tarjeta({ x, n, onResultado }: { x: Registration; n: number; onResultado: (r: Resultado) => void }) {
  const [pendiente, startTransition] = useTransition()
  const [seguro, setSeguro] = useState(false)

  const correr = (accion: (email: string) => Promise<Resultado>) =>
    startTransition(async () => {
      onResultado(await accion(x.email))
      setSeguro(false)
    })

  return (
    <li className="border border-border rounded-sm p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-text">
          <span className="font-mono text-text-muted mr-2">{n}.</span>
          {x.name}
        </p>
        <p className="font-mono text-xs text-text-muted">{fecha(x.createdAt)}</p>
      </div>
      <p className="mt-1 text-text-secondary break-all">
        {x.email}
        {!x.emailSent && x.status !== 'cancelled' && <span className="ml-2 text-red-500">· correo no enviado</span>}
      </p>
      <p className="mt-1">
        <a href={enlaceWhatsapp(x.whatsapp)} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
          {x.whatsapp}
        </a>
        <span className="text-text-secondary"> · {DISPOSITIVO[x.device]} · {EXPERIENCIA[x.aiExperience]}</span>
        {x.newsletter && <span className="text-text-secondary"> · newsletter</span>}
      </p>
      <p className="mt-2 text-text">{x.goal}</p>
      {x.project && <p className="mt-1 text-text-secondary">Quiere organizar: {x.project}</p>}

      {x.status !== 'cancelled' && (
        <div className="mt-3 flex flex-wrap gap-2">
          {x.status === 'waitlist' && (
            <button
              type="button"
              disabled={pendiente}
              onClick={() => correr(confirmar)}
              className="bg-accent text-background font-mono text-xs px-3 py-1.5 rounded-sm disabled:opacity-40"
            >
              Confirmar y enviar correo
            </button>
          )}
          {seguro ? (
            <>
              <button
                type="button"
                disabled={pendiente}
                onClick={() => correr(cancelar)}
                className="border border-red-500 text-red-500 font-mono text-xs px-3 py-1.5 rounded-sm disabled:opacity-40"
              >
                Sí, cancelar
              </button>
              <button type="button" onClick={() => setSeguro(false)} className="font-mono text-xs px-3 py-1.5 text-text-secondary">
                No
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={pendiente}
              onClick={() => setSeguro(true)}
              className="border border-border font-mono text-xs px-3 py-1.5 rounded-sm text-text-secondary disabled:opacity-40"
            >
              Cancelar inscripción
            </button>
          )}
        </div>
      )}
    </li>
  )
}
