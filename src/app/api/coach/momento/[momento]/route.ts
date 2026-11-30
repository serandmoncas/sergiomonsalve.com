import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { correrMomento } from '@/lib/coach/momento'
import type { Momento } from '@/lib/diaria'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MOMENTOS: readonly string[] = ['arranque', 'bajon', 'cierre']

function autorizado(req: Request): boolean {
  const secreto = process.env.COACH_CRON_SECRETO
  if (!secreto) return false
  const dado = Buffer.from(req.headers.get('authorization') ?? '')
  const esperado = Buffer.from(`Bearer ${secreto}`)
  // timingSafeEqual lanza si los largos difieren: se compara contra sí mismo y se niega.
  if (dado.length !== esperado.length) {
    timingSafeEqual(esperado, esperado)
    return false
  }
  return timingSafeEqual(dado, esperado)
}

/** Disparada por pg_cron de Supabase a las 6:00, 13:30 y 20:00 (Bogotá). */
export async function POST(req: Request, { params }: { params: Promise<{ momento: string }> }) {
  if (!autorizado(req)) return new NextResponse(null, { status: 404 })
  const { momento } = await params
  if (!MOMENTOS.includes(momento)) return NextResponse.json({ error: 'momento' }, { status: 400 })
  const r = await correrMomento(momento as Momento, new Date())
  return NextResponse.json({ enviado: r.enviado, motivo: r.motivo ?? null }, { status: r.estado })
}
