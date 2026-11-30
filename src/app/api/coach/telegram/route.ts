import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { codigoDe } from '@/lib/coach/log'
import { responderTexto } from '@/lib/coach/telegram'
import { tocar, type Toque } from '@/lib/coach/toque'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

type Update = {
  message?: { chat?: { id?: number | string }; text?: string }
  callback_query?: Toque & { from?: { id?: number | string } } & { message?: Toque['message'] & { chat?: { id?: number | string } } }
}

function autorizado(req: Request): boolean {
  const secreto = process.env.TELEGRAM_WEBHOOK_SECRETO
  if (!secreto) return false
  const dado = Buffer.from(req.headers.get('x-telegram-bot-api-secret-token') ?? '')
  const esperado = Buffer.from(secreto)
  // timingSafeEqual lanza si los largos difieren: se compara contra sí mismo y se niega.
  if (dado.length !== esperado.length) {
    timingSafeEqual(esperado, esperado)
    return false
  }
  return timingSafeEqual(dado, esperado)
}

const vacio = () => NextResponse.json({})

/** Webhook de Telegram: toques de botones y `/start`. Siempre 200 salvo secreto malo. */
export async function POST(req: Request) {
  if (!autorizado(req)) return new NextResponse(null, { status: 401 })
  try {
    const u = (await req.json()) as Update
    const permitido = process.env.TELEGRAM_CHAT_ID
    const cq = u.callback_query
    // Un callback sin mensaje (muy viejo) no trae chat: se compara quién tocó.
    const chat = cq ? (cq.message ? cq.message.chat?.id : cq.from?.id) : u.message?.chat?.id
    if (!permitido || chat === undefined || String(chat) !== permitido) {
      return vacio()
    } else if (cq) {
      await tocar(cq)
    } else if (u.message?.text === '/start') {
      await responderTexto(process.env.COACH_ACTIVO === 'no' ? 'apagado' : 'activo')
    }
  } catch (e) {
    console.error(`coach/telegram: ${codigoDe(e)}`)
  }
  return vacio()
}
