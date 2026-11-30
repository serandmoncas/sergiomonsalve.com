import 'server-only'
import type { Boton } from '@/lib/diaria'
import type { Teclado } from './telegram-tipos'

export type { Teclado }

// Cliente de la API de Telegram (DI-102). El token vive solo aquí, en el
// servidor, y nunca aparece en errores ni logs: el error lleva solo un código.
export class ErrorTelegram extends Error {
  constructor(public codigo: string) {
    super(codigo)
    this.name = 'ErrorTelegram'
  }
}

const TIEMPO_MS = 10_000

export const tecladoDe = (botones: Boton[][]): Teclado =>
  botones.map(fila => fila.map(b => ({ text: b.texto, callback_data: b.dato })))

async function llamar(metodo: string, cuerpo: Record<string, unknown>): Promise<unknown> {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) throw new ErrorTelegram('sin-token')
  const control = new AbortController()
  const reloj = setTimeout(() => control.abort(), TIEMPO_MS)
  try {
    let res: Response
    try {
      res = await fetch(`https://api.telegram.org/bot${token}/${metodo}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
        cache: 'no-store',
        signal: control.signal,
      })
    } catch {
      throw new ErrorTelegram(control.signal.aborted ? 'tiempo' : 'red')
    }
    if (!res.ok) {
      // Un editar sin cambios responde 400; se distingue sin copiar la descripción.
      if (res.status === 400) {
        const d = await res.json().then((j: { description?: unknown }) => j?.description, () => undefined)
        if (typeof d === 'string' && d.includes('message is not modified')) throw new ErrorTelegram('sin-cambios')
      }
      throw new ErrorTelegram(`telegram-${res.status}`)
    }
    try {
      const json = (await res.json()) as { ok?: boolean; result?: unknown }
      if (json.ok !== true) throw new ErrorTelegram('respuesta')
      return json.result
    } catch (e) {
      if (e instanceof ErrorTelegram) throw e
      throw new ErrorTelegram(control.signal.aborted ? 'tiempo' : 'respuesta')
    }
  } finally {
    clearTimeout(reloj)
  }
}

function chat(): string {
  const id = process.env.TELEGRAM_CHAT_ID
  if (!id) throw new ErrorTelegram('sin-chat')
  return id
}

export async function enviar(texto: string, teclado: Teclado = []): Promise<number> {
  const r = (await llamar('sendMessage', {
    chat_id: chat(),
    text: texto,
    ...(teclado.length ? { reply_markup: { inline_keyboard: teclado } } : {}),
  })) as { message_id?: unknown } | null
  if (typeof r?.message_id !== 'number') throw new ErrorTelegram('respuesta')
  return r.message_id
}

export async function editar(messageId: number, texto: string, teclado: Teclado): Promise<void> {
  await llamar('editMessageText', {
    chat_id: chat(),
    message_id: messageId,
    text: texto,
    reply_markup: { inline_keyboard: teclado },
  })
}

export async function responderToque(callbackId: string, texto?: string): Promise<void> {
  await llamar('answerCallbackQuery', {
    callback_query_id: callbackId,
    ...(texto === undefined ? {} : { text: texto }),
  })
}

export async function responderTexto(texto: string): Promise<void> {
  await llamar('sendMessage', { chat_id: chat(), text: texto })
}
