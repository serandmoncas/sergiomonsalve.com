// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { pausa } from '@/lib/coach/registro'
import { POST, maxDuration } from '../telegram/route'
import * as modulo from '../telegram/route'

const SECRETO = 'secreto-webhook-123'
const ENVIADO = JSON.stringify({
  tipo: 'enviado',
  dia: '2026-12-01',
  momento: 'arranque',
  id: '20261201a',
  claves: ['clave-regar', 'clave-llamar'],
})
const TECLADO = [
  [{ text: '✅', callback_data: 'h:20261201a:0' }],
  [{ text: '✅', callback_data: 'h:20261201a:1' }],
]
const TEXTO = 'Hoy:\n1. Regar\n2. Llamar'

type Llamada = { method: string; url: string; cuerpo: Record<string, unknown> | null }
let llamadas: Llamada[] = []
let registro = ''
let puts: Array<() => Response>

const base64 = (t: string) => Buffer.from(t, 'utf8').toString('base64')
const okPut = () => Response.json({ content: { sha: 'b2' }, commit: { sha: 'c2', parents: [{ sha: 'c1' }] } })
const deTelegram = (m: string) => llamadas.filter(l => l.url.includes(`/${m}`))
const putsHechos = () => llamadas.filter(l => l.method === 'PUT')
const textoPut = (l: Llamada) => Buffer.from(l.cuerpo!.content as string, 'base64').toString('utf8')

const enviarUpdate = (update: unknown, secreto: string | null = SECRETO) =>
  POST(
    new Request('https://x.test/api/coach/telegram', {
      method: 'POST',
      headers: secreto === null ? {} : { 'x-telegram-bot-api-secret-token': secreto },
      body: JSON.stringify(update),
    }),
  )
const toque = (data: string, chat = 42, conMensaje = true, desde = 42) => ({
  update_id: 1,
  callback_query: {
    id: 'cb1',
    data,
    from: { id: desde },
    ...(conMensaje
      ? { message: { message_id: 9, chat: { id: chat }, text: TEXTO, reply_markup: { inline_keyboard: TECLADO } } }
      : {}),
  },
})

beforeEach(() => {
  vi.spyOn(pausa, 'esperar').mockResolvedValue()
  process.env.TELEGRAM_WEBHOOK_SECRETO = SECRETO
  process.env.DIARIA_GITHUB_TOKEN = 'ghp_TOKEN_DE_PRUEBA'
  process.env.TELEGRAM_BOT_TOKEN = 'tok:PRUEBA'
  process.env.TELEGRAM_CHAT_ID = '42'
  delete process.env.COACH_ACTIVO
  llamadas = []
  registro = ENVIADO + '\n'
  puts = []
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal(
    'fetch',
    vi.fn(async (entrada: string, init?: RequestInit) => {
      const url = String(entrada)
      const method = init?.method ?? 'GET'
      llamadas.push({ method, url, cuerpo: typeof init?.body === 'string' ? JSON.parse(init.body) : null })
      if (url.includes('api.telegram.org')) return Response.json({ ok: true, result: true })
      if (method === 'PUT') {
        const r = (puts.shift() ?? okPut)()
        if (r.ok) registro += textoPut(llamadas[llamadas.length - 1])
        return r
      }
      return Response.json({ sha: 's1', encoding: 'base64', content: base64(registro) })
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('webhook del coach (DI-102)', () => {
  it('solo exporta POST y maxDuration = 60', () => {
    expect(maxDuration).toBe(60)
    expect('GET' in modulo).toBe(false)
  })

  it('secreto malo, de otro largo o ausente → 401 sin cuerpo ni llamadas', async () => {
    for (const s of ['otro-secreto-xxxxxxx', 'x', null]) {
      const r = await enviarUpdate(toque('h:20261201a:0'), s)
      expect(r.status).toBe(401)
      expect(await r.text()).toBe('')
    }
    expect(llamadas).toHaveLength(0)
  })

  it('chat ajeno con callback → 200 {} sin PUT ni Telegram', async () => {
    const r = await enviarUpdate(toque('h:20261201a:0', 999))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({})
    expect(llamadas).toHaveLength(0)
  })

  it('toque válido → PUT con dia del enviado y mensaje editado sin la fila 0', async () => {
    const r = await enviarUpdate(toque('h:20261201a:0'))
    expect(r.status).toBe(200)
    const p = putsHechos()
    expect(p).toHaveLength(1)
    expect(p[0].cuerpo!.message).toBe('coach: toque hecho')
    expect(JSON.parse(textoPut(p[0]).trim().split('\n').pop()!)).toEqual({
      tipo: 'toque',
      dia: '2026-12-01',
      id: '20261201a',
      clave: 'clave-regar',
      accion: 'hecho',
    })
    const e = deTelegram('editMessageText')
    expect(e).toHaveLength(1)
    expect(e[0].cuerpo!.text).toBe('Hoy:\n✅ Regar\n2. Llamar')
    expect(e[0].cuerpo!.reply_markup).toEqual({ inline_keyboard: [TECLADO[1]] })
    expect(deTelegram('answerCallbackQuery')).toHaveLength(1)
  })

  it('el mismo dato otra vez → ya estaba, 0 PUT', async () => {
    registro += JSON.stringify({ tipo: 'toque', dia: '2026-12-01', id: '20261201a', clave: 'clave-regar', accion: 'hecho' }) + '\n'
    await enviarUpdate(toque('s:20261201a:0'))
    expect(putsHechos()).toHaveLength(0)
    expect(deTelegram('answerCallbackQuery')[0].cuerpo!.text).toBe('ya estaba')
  })

  it.each([
    ['i fuera de rango', 'h:20261201a:2'],
    ['id inexistente', 'h:20261299z:0'],
    ['dato ilegible', 'x:1:2'],
  ])('%s → ya no vale, sin anotar', async (_n, dato) => {
    const r = await enviarUpdate(toque(dato))
    expect(r.status).toBe(200)
    expect(putsHechos()).toHaveLength(0)
    expect(deTelegram('editMessageText')).toHaveLength(0)
    expect(deTelegram('answerCallbackQuery')[0].cuerpo!.text).toBe('ya no vale')
  })

  it('callback sin message → ya no vale', async () => {
    await enviarUpdate(toque('h:20261201a:0', 42, false))
    expect(putsHechos()).toHaveLength(0)
    expect(deTelegram('answerCallbackQuery')[0].cuerpo!.text).toBe('ya no vale')
  })

  it('callback sin message de otro usuario → 200 {} sin llamadas', async () => {
    const r = await enviarUpdate(toque('h:20261201a:0', 42, false, 99))
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({})
    expect(llamadas).toHaveLength(0)
  })

  it('toque simultáneo: 409 y el rival ya anotó → 1 PUT y ya estaba', async () => {
    const rival = JSON.stringify({ tipo: 'toque', dia: '2026-12-01', id: '20261201a', clave: 'clave-regar', accion: 'hecho' }) + '\n'
    puts = [
      () => {
        registro += rival
        return new Response('{}', { status: 409 })
      },
    ]
    await enviarUpdate(toque('h:20261201a:0'))
    expect(putsHechos()).toHaveLength(1)
    expect(deTelegram('editMessageText')).toHaveLength(0)
    expect(deTelegram('answerCallbackQuery')[0].cuerpo!.text).toBe('ya estaba')
  })

  it('PUT 409 ×3 → no se guardó, sin editar', async () => {
    puts = [0, 1, 2, 3].map(() => () => new Response('{}', { status: 409 }))
    const r = await enviarUpdate(toque('h:20261201a:0'))
    expect(r.status).toBe(200)
    expect(deTelegram('editMessageText')).toHaveLength(0)
    expect(deTelegram('answerCallbackQuery')[0].cuerpo!.text).toBe('no se guardó, toca otra vez')
  })

  it('mensaje sin texto (inaccesible): anota el toque y no edita', async () => {
    const u = toque('h:20261201a:0')
    delete (u.callback_query.message as { text?: string }).text
    const r = await enviarUpdate(u)
    expect(r.status).toBe(200)
    expect(putsHechos()).toHaveLength(1)
    expect(deTelegram('editMessageText')).toHaveLength(0)
    expect(deTelegram('answerCallbackQuery')).toHaveLength(1)
  })

  it('con COACH_ACTIVO=no los toques siguen anotando', async () => {
    process.env.COACH_ACTIVO = 'no'
    await enviarUpdate(toque('p:20261201a:1'))
    const p = putsHechos()
    expect(p).toHaveLength(1)
    expect(p[0].cuerpo!.message).toBe('coach: toque partir')
  })

  it('editar sin cambios no rompe: 200 y responde el toque', async () => {
    const orig = globalThis.fetch
    vi.stubGlobal('fetch', async (u: string, init?: RequestInit) =>
      String(u).includes('editMessageText')
        ? new Response(JSON.stringify({ ok: false, description: 'message is not modified' }), { status: 400 })
        : (orig as typeof fetch)(u, init),
    )
    const r = await enviarUpdate(toque('h:20261201a:0'))
    expect(r.status).toBe(200)
    expect(putsHechos()).toHaveLength(1)
    expect(deTelegram('answerCallbackQuery')).toHaveLength(1)
  })

  it('/start responde activo o apagado', async () => {
    await enviarUpdate({ update_id: 2, message: { chat: { id: 42 }, text: '/start' } })
    expect(deTelegram('sendMessage')[0].cuerpo!.text).toBe('activo')
    process.env.COACH_ACTIVO = 'no'
    await enviarUpdate({ update_id: 3, message: { chat: { id: 42 }, text: '/start' } })
    expect(deTelegram('sendMessage')[1].cuerpo!.text).toBe('apagado')
  })

  it('otro texto se ignora; chat ajeno en /start también', async () => {
    await enviarUpdate({ update_id: 2, message: { chat: { id: 42 }, text: 'hola' } })
    await enviarUpdate({ update_id: 3, message: { chat: { id: 7 }, text: '/start' } })
    expect(llamadas).toHaveLength(0)
  })

  it('falla la lectura del registro → no se guardó, solo código en el log', async () => {
    const orig = globalThis.fetch
    vi.stubGlobal('fetch', async (u: string, init?: RequestInit) => {
      if (!String(u).includes('api.telegram.org')) throw new Error('detalle-secreto')
      return (orig as typeof fetch)(u, init)
    })
    const r = await enviarUpdate(toque('h:20261201a:0'))
    expect(r.status).toBe(200)
    expect(deTelegram('answerCallbackQuery')[0].cuerpo!.text).toBe('no se guardó, toca otra vez')
    const log = JSON.stringify((console.error as ReturnType<typeof vi.fn>).mock.calls)
    expect(log).not.toContain('detalle-secreto')
  })

  it('cuerpo que no es JSON → 200', async () => {
    const r = await POST(
      new Request('https://x.test/api/coach/telegram', {
        method: 'POST',
        headers: { 'x-telegram-bot-api-secret-token': SECRETO },
        body: 'no json',
      }),
    )
    expect(r.status).toBe(200)
  })
})
