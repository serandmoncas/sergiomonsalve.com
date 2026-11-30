// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const estado = vi.hoisted(() => ({ boveda: null as unknown, falla: false, confronta: undefined as number | undefined }))

vi.mock('@/lib/diario/boveda', async importOriginal => {
  const orig = await importOriginal<typeof import('@/lib/diario/boveda')>()
  return {
    ...orig,
    obtenerBoveda: vi.fn(async () =>
      estado.falla ? { ok: false, motivo: 'x' } : { ok: true, boveda: estado.boveda },
    ),
  }
})

// Deja pasar a `decidir` salvo cuando una prueba pide un `confronta` fijo.
vi.mock('@/lib/diaria/coach/decidir', async importOriginal => {
  const orig = await importOriginal<typeof import('@/lib/diaria/coach/decidir')>()
  return {
    ...orig,
    decidir: (...a: Parameters<typeof orig.decidir>) => {
      const m = orig.decidir(...a)
      return m && estado.confronta !== undefined ? { ...m, confronta: estado.confronta } : m
    },
  }
})

import { bovedaDePrueba } from '@/lib/diario/__tests__/ayudantes'
import { pausa } from '@/lib/coach/registro'
import { AVISO_SIN_LECTURA, idDeMomento, correrMomento } from '@/lib/coach/momento'
import { POST, maxDuration } from '../momento/[momento]/route'
import * as modulo from '../momento/[momento]/route'

const SECRETO = 'secreto-de-prueba-123'
const C = '<!-- fixture: sintética -->\n'
const NOTAS = {
  '000 Personas/Lucía Ferrán.md': C + '# Lucía Ferrán\n',
  '000 Personas/Mateo Quintero.md': '---\naliases:\n  - Teo Quintero\n---\n# Mateo Quintero\n',
  'Tablero/Rutinas.md':
    C +
    '- [ ] Regar 🔁 every day\n- [ ] Llamar a Lucía Ferrán 🔁 every day\n' +
    '- [ ] Escribirle a Teo Quintero 🔁 every day\n- [ ] Visitar a [[Mateo Quintero]] 🔁 every day\n',
}

type Llamada = { method: string; url: string; cuerpo: Record<string, unknown> | null }
let llamadas: Llamada[] = []
let registro = ''
let lectura: () => Response
let puts: Array<() => Response>
let telegram: (metodo: string) => Response

const base64 = (t: string) => Buffer.from(t, 'utf8').toString('base64')
const okPut = () => Response.json({ content: { sha: 'b2' }, commit: { sha: 'c2', parents: [{ sha: 'c1' }] } })
const deTelegram = (m: string) => llamadas.filter(l => l.url.includes(`/${m}`))
const putsHechos = () => llamadas.filter(l => l.method === 'PUT')
const textoPut = (l: Llamada) => Buffer.from(l.cuerpo!.content as string, 'base64').toString('utf8')

const pedir = (momento: string, { auth = `Bearer ${SECRETO}`, metodo = 'POST' } = {}) =>
  POST(new Request(`https://x.test/api/coach/momento/${momento}`, { method: metodo, headers: auth ? { authorization: auth } : {} }), {
    params: Promise.resolve({ momento }),
  })

beforeEach(async () => {
  process.env.COACH_CRON_SECRETO = SECRETO
  process.env.DIARIA_GITHUB_TOKEN = 'ghp_TOKEN_DE_PRUEBA'
  process.env.TELEGRAM_BOT_TOKEN = 'tok:PRUEBA'
  process.env.TELEGRAM_CHAT_ID = '42'
  delete process.env.COACH_ACTIVO
  estado.boveda = await bovedaDePrueba(NOTAS)
  estado.falla = false
  estado.confronta = undefined
  llamadas = []
  registro = ''
  puts = []
  lectura = () => Response.json({ sha: 's1', encoding: 'base64', content: base64(registro) })
  telegram = () => Response.json({ ok: true, result: { message_id: 7 } })
  vi.spyOn(pausa, 'esperar').mockResolvedValue()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal(
    'fetch',
    vi.fn(async (entrada: string, init?: RequestInit) => {
      const url = String(entrada)
      const method = init?.method ?? 'GET'
      llamadas.push({ method, url, cuerpo: typeof init?.body === 'string' ? JSON.parse(init.body) : null })
      if (url.includes('api.telegram.org')) return telegram(url.split('/').pop()!)
      if (method === 'PUT') return (puts.shift() ?? okPut)()
      return lectura()
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('ruta de los horarios del coach (DI-102)', () => {
  it('idDeMomento', () => {
    expect(idDeMomento('2026-12-01', 'bajon')).toBe('20261201b')
    expect(idDeMomento('2026-12-01', 'arranque')).toBe('20261201a')
    expect(idDeMomento('2026-12-01', 'cierre')).toBe('20261201c')
  })
  it('solo exporta POST y maxDuration = 60', () => {
    expect(maxDuration).toBe(60)
    expect('GET' in modulo).toBe(false)
  })

  it('sin secreto en el entorno → 404 aunque venga cabecera', async () => {
    delete process.env.COACH_CRON_SECRETO
    const r = await pedir('arranque', { auth: 'Bearer ' })
    expect(r.status).toBe(404)
    expect(llamadas).toHaveLength(0)
  })
  it('secreto malo, de otro largo o ausente → 404 sin cuerpo', async () => {
    for (const auth of ['Bearer otro-secreto-xxxxx', 'Bearer x', '']) {
      const r = await pedir('arranque', { auth })
      expect(r.status).toBe(404)
      expect(await r.text()).toBe('')
    }
    expect(llamadas).toHaveLength(0)
  })
  it('momento fuera de la lista → 400', async () => {
    expect((await pedir('almuerzo')).status).toBe(400)
    expect(llamadas).toHaveLength(0)
  })

  it('arranque normal: 1 sendMessage y 1 PUT con el commit del brief', async () => {
    const r = await pedir('arranque')
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ enviado: true, motivo: null })
    expect(deTelegram('sendMessage')).toHaveLength(1)
    const p = putsHechos()
    expect(p).toHaveLength(1)
    expect(p[0].cuerpo!.message).toBe('coach: enviado arranque')
    const linea = JSON.parse(textoPut(p[0]).trim())
    expect(linea).toMatchObject({ tipo: 'enviado', momento: 'arranque' })
    expect(linea.id).toMatch(/^\d{8}a$/)
    expect(linea.claves.length).toBeGreaterThan(0)
    expect('confronta' in linea).toBe(false)
  })
  it('el evento lleva confronta cuando el mensaje la trae', async () => {
    estado.confronta = 0
    await pedir('arranque')
    expect(JSON.parse(textoPut(putsHechos()[0]).trim()).confronta).toBe(0)
  })
  it('segunda llamada con el arranque ya anotado → 0 sendMessage', async () => {
    await pedir('arranque')
    registro = textoPut(putsHechos()[0])
    llamadas = []
    const r = await pedir('arranque')
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ enviado: false, motivo: 'ya-enviado' })
    expect(llamadas.filter(l => l.url.includes('telegram'))).toHaveLength(0)
    expect(putsHechos()).toHaveLength(0)
  })
  it('COACH_ACTIVO=no → apagado, 0 llamadas a Telegram', async () => {
    process.env.COACH_ACTIVO = 'no'
    const r = await pedir('arranque')
    expect(await r.json()).toEqual({ enviado: false, motivo: 'apagado' })
    expect(llamadas.filter(l => l.url.includes('telegram'))).toHaveLength(0)
  })
  it('sin nada que decir (bajón sin arranque previo) → motivo nada, sin enviar', async () => {
    const r = await correrMomento('cierre', new Date('2026-12-01T15:00:00Z'))
    expect(r).toEqual({ estado: 200, enviado: false, motivo: 'nada' })
    expect(deTelegram('sendMessage')).toHaveLength(0)
  })

  it('GitHub 500 al leer → 503 y 0 sendMessage', async () => {
    lectura = () => new Response('no', { status: 500 })
    const r = await pedir('bajon')
    expect(r.status).toBe(503)
    expect(deTelegram('sendMessage')).toHaveLength(0)
  })
  it('bóveda no disponible → 503 y 0 sendMessage', async () => {
    estado.falla = true
    expect((await pedir('cierre')).status).toBe(503)
    expect(deTelegram('sendMessage')).toHaveLength(0)
  })
  it('a las 6:00 sin poder leer → 503 y un solo aviso fijo, sin teclado ni PUT', async () => {
    lectura = () => new Response('no', { status: 500 })
    expect((await pedir('arranque')).status).toBe(503)
    const avisos = deTelegram('sendMessage')
    expect(avisos).toHaveLength(1)
    expect(avisos[0].cuerpo!.text).toBe(AVISO_SIN_LECTURA)
    expect(avisos[0].cuerpo!.reply_markup).toBeUndefined()
    expect(putsHechos()).toHaveLength(0)
  })
  it('si el aviso de las 6:00 también falla, sigue siendo 503', async () => {
    estado.falla = true
    telegram = () => new Response('no', { status: 500 })
    expect((await pedir('arranque')).status).toBe(503)
  })
  it('COACH_ACTIVO=no y sin poder leer → no avisa', async () => {
    process.env.COACH_ACTIVO = 'no'
    estado.falla = true
    expect((await pedir('arranque')).status).toBe(200)
    expect(deTelegram('sendMessage')).toHaveLength(0)
  })
  it('persona ilegible → 503 y 0 sendMessage (falla cerrado)', async () => {
    const { MemoriaFS } = await import('@/lib/diario/memoria')
    const { armarBoveda } = await import('@/lib/diario/boveda')
    const fs = new MemoriaFS(new Map([['000 Personas/Nora Vidal.md', new Uint8Array([0xff, 0xfe, 0xfd])]]), [])
    estado.boveda = await armarBoveda(fs, 'a1')
    expect((await pedir('arranque')).status).toBe(503)
    // Solo el aviso fijo: ningún mensaje armado con las notas.
    expect(deTelegram('sendMessage').map(l => l.cuerpo!.text)).toEqual([AVISO_SIN_LECTURA])
  })
  it('Telegram 500 → 502 y 0 PUT', async () => {
    telegram = () => new Response('no', { status: 500 })
    const r = await pedir('arranque')
    expect(r.status).toBe(502)
    expect(putsHechos()).toHaveLength(0)
  })
  it('PUT 409 ×3 → edita el mensaje con el aviso y responde 200 sin-registro', async () => {
    puts = [0, 1, 2].map(() => () => new Response('no', { status: 409 }))
    const r = await pedir('arranque')
    expect(r.status).toBe(200)
    expect(await r.json()).toEqual({ enviado: true, motivo: 'sin-registro' })
    const ed = deTelegram('editMessageText')
    expect(ed).toHaveLength(1)
    expect(ed[0].cuerpo!.message_id).toBe(7)
    expect(ed[0].cuerpo!.text as string).toMatch(/\n⚠️ no quedó registrado$/)
    // Sin registro del envío los toques responderían «ya no vale»: se quita el teclado.
    expect(ed[0].cuerpo!.reply_markup).toEqual({ inline_keyboard: [] })
  })
  it('si el aviso también falla, solo se registran códigos', async () => {
    puts = [0, 1, 2].map(() => () => new Response('no', { status: 409 }))
    telegram = m => (m === 'editMessageText' ? new Response('no', { status: 500 }) : Response.json({ ok: true, result: { message_id: 7 } }))
    const r = await pedir('arranque')
    expect(r.status).toBe(200)
    const logs = vi.mocked(console.error).mock.calls.flat().join(' ')
    expect(logs).toContain('sin-turno')
    expect(logs).toContain('telegram-500')
    expect(logs).not.toMatch(/tok:PRUEBA|ghp_|Regar|Lucía/)
  })

  it('a las 20:00 de Bogotá (01:00Z) el día anotado es el de Bogotá', async () => {
    const r = await correrMomento('arranque', new Date('2026-12-02T01:00:00Z'))
    expect(r.estado).toBe(200)
    const linea = JSON.parse(textoPut(putsHechos()[0]).trim())
    expect(linea.dia).toBe('2026-12-01')
    expect(linea.id).toBe('20261201a')
  })

  it('ningún cuerpo enviado a Telegram contiene el nombre de una persona', async () => {
    await pedir('arranque')
    const todo = JSON.stringify(deTelegram('sendMessage').map(l => l.cuerpo)).toLowerCase()
    expect(deTelegram('sendMessage')).toHaveLength(1)
    expect(todo).not.toContain('lucía')
    expect(todo).not.toContain('ferrán')
    expect(todo).toContain('regar')
  })

  it('privacidad: ni nombre, ni alias, ni enlace salen a Telegram (sendMessage ni editMessageText)', async () => {
    puts = [0, 1, 2].map(() => () => new Response('no', { status: 409 }))
    await pedir('arranque')
    const salida = [...deTelegram('sendMessage'), ...deTelegram('editMessageText')]
    expect(deTelegram('sendMessage')).toHaveLength(1)
    expect(deTelegram('editMessageText')).toHaveLength(1)
    const todo = JSON.stringify(salida.map(l => l.cuerpo)).toLowerCase()
    for (const prohibido of ['lucía', 'ferrán', 'mateo', 'quintero', 'teo', '[[mateo', 'mateo quintero]]']) {
      expect(todo).not.toContain(prohibido)
    }
    expect(todo).toContain('regar')
  })
})
