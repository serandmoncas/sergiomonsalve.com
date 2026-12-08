'use client'

import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import { sinClaveDeCliente } from '@/lib/clientes/analitica'

// Analítica de Vercel, sin enviar la clave de los portales de clientes.
export default function AnaliticaSitio() {
  return (
    <>
      <SpeedInsights beforeSend={(e) => ({ ...e, url: sinClaveDeCliente(e.url) })} />
      <Analytics beforeSend={(e) => ({ ...e, url: sinClaveDeCliente(e.url) })} />
    </>
  )
}
