// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { editar, enviar, ErrorTelegram, responderTexto, responderToque, tecladoDe } from '../telegram'

const TOKEN = '123456:TOKEN_DE_PRUEBA_ABC'
type Llamada = { url: string; cuerpo: Record<string, unknown> }
let llamadas: Llamada[] = []
let respuesta: () => Response | Promise<Response>

beforeEach(() => {
  llamadas = []
  process.env.TELEGRAM_BOT_TOKEN = TOKEN
  process.env.TELEGRAM_CHAT_ID = '42'
  respuesta = () => Response.json({ ok: true, result: { message_id: 77 } })
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    llamadas.push({ url, cuerpo: JSON.parse(init.body as string) })
    return respuesta()
  }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  delete process.env.TELEGRAM_BOT_TOKEN
  delete process.env.TELEGRAM_CHAT_ID
})

const teclado = [[{ text: 'Hecho 1', callback_data: 'h:m1:0' }]]

describe('telegram', () => {
  it('tecladoDe convierte botones', () => {
    expect(tecladoDe([[{ texto: 'Hecho 1', dato: 'h:m1:0' }]])).toEqual(teclado)
  })

  it('enviar manda chat_id, text y teclado, y devuelve message_id', async () => {
    expect(await enviar('hola', teclado)).toBe(77)
    expect(llamadas[0].url).toBe(`https://api.telegram.org/bot${TOKEN}/sendMessage`)
    expect(llamadas[0].cuerpo).toEqual({ chat_id: '42', text: 'hola', reply_markup: { inline_keyboard: teclado } })
  })

  it('editar manda message_id', async () => {
    await editar(5, 'nuevo', [])
    expect(llamadas[0].url).toMatch(/\/editMessageText$/)
    expect(llamadas[0].cuerpo).toEqual({ chat_id: '42', message_id: 5, text: 'nuevo', reply_markup: { inline_keyboard: [] } })
  })

  it('responderToque y responderTexto', async () => {
    await responderToque('cb1', 'listo')
    expect(llamadas[0].url).toMatch(/\/answerCallbackQuery$/)
    expect(llamadas[0].cuerpo).toEqual({ callback_query_id: 'cb1', text: 'listo' })
    await responderTexto('hola')
    expect(llamadas[1].url).toMatch(/\/sendMessage$/)
    expect(llamadas[1].cuerpo).toEqual({ chat_id: '42', text: 'hola' })
  })

  it('un 400 lanza telegram-400 sin el token', async () => {
    respuesta = () => new Response('no', { status: 400 })
    const e = await enviar('x', teclado).catch(e => e)
    expect(e).toBeInstanceOf(ErrorTelegram)
    expect(e.codigo).toBe('telegram-400')
    expect(String(e)).not.toContain(TOKEN)
  })

  it('error de red: codigo red, sin el token', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error(`fallo en ${TOKEN}`) }))
    const e = await enviar('x', teclado).catch(e => e)
    expect(e.codigo).toBe('red')
    expect(String(e)).not.toContain(TOKEN)
  })

  it('sin token', async () => {
    delete process.env.TELEGRAM_BOT_TOKEN
    const e = await enviar('x', teclado).catch(e => e)
    expect(e.codigo).toBe('sin-token')
  })

  it('respuesta sin ok o sin message_id', async () => {
    respuesta = () => Response.json({ ok: true, result: {} })
    expect((await enviar('x', teclado).catch(e => e)).codigo).toBe('respuesta')
    respuesta = () => new Response('<html>', { status: 200 })
    expect((await enviar('x', teclado).catch(e => e)).codigo).toBe('respuesta')
  })

  it('400 con "message is not modified" lanza sin-cambios sin la descripción', async () => {
    respuesta = () => Response.json({ ok: false, description: 'Bad Request: message is not modified: detalle' }, { status: 400 })
    const e = await editar(5, 'x', []).catch(e => e)
    expect(e.codigo).toBe('sin-cambios')
    expect(String(e)).not.toContain('detalle')
    respuesta = () => Response.json({ ok: false, description: 'otro' }, { status: 400 })
    expect((await editar(5, 'x', []).catch(e => e)).codigo).toBe('telegram-400')
  })

  it('sin chat: enviar y responderTexto fallan antes de llamar', async () => {
    delete process.env.TELEGRAM_CHAT_ID
    expect((await enviar('x', teclado).catch(e => e)).codigo).toBe('sin-chat')
    expect((await responderTexto('x').catch(e => e)).codigo).toBe('sin-chat')
    expect(llamadas).toHaveLength(0)
  })

  it('200 con ok:false lanza respuesta', async () => {
    respuesta = () => Response.json({ ok: false })
    expect((await enviar('x', teclado).catch(e => e)).codigo).toBe('respuesta')
  })

  it('tiempo: aborto lanza tiempo', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn((_u: string, init: RequestInit) => new Promise((_r, rej) => {
      init.signal!.addEventListener('abort', () => rej(new Error('abort')))
    })))
    const p = enviar('x', teclado).catch(e => e)
    await vi.advanceTimersByTimeAsync(10_001)
    expect((await p).codigo).toBe('tiempo')
    vi.useRealTimers()
  })
})
