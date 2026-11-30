// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { lineaDeEvento, type Evento } from '@/lib/diaria'
import { ErrorGithub } from '../../diario/github'
import { anotar, leerRegistroRemoto, pausa, RUTA_REGISTRO } from '../registro'

const TOKEN = 'ghp_TOKEN_DE_PRUEBA_123'
const MENSAJE = 'coach: enviado arranque (sintético)'
const EVENTO: Evento = { tipo: 'enviado', dia: '2026-01-05', momento: 'arranque', id: 'm1', claves: ['k1'] }
const LINEA = lineaDeEvento(EVENTO)

type Llamada = { method: string; url: string; cuerpo: Record<string, unknown> | null }
let llamadas: Llamada[] = []
let respuestas: Array<() => Response> = []

const base64 = (t: string) => Buffer.from(t, 'utf8').toString('base64')
const lectura = (texto: string, sha: string) => () => Response.json({ sha, encoding: 'base64', content: base64(texto) })
const ok = () => Response.json({ content: { sha: 'b2' }, commit: { sha: 'c2', parents: [{ sha: 'c1' }] } })
const status = (n: number) => () => new Response('no', { status: n })
const puts = () => llamadas.filter(l => l.method === 'PUT')
const decodificado = (l: Llamada) => Buffer.from(l.cuerpo!.content as string, 'base64').toString('utf8')

beforeEach(() => {
  process.env.DIARIA_GITHUB_TOKEN = TOKEN
  llamadas = []
  respuestas = []
  vi.spyOn(pausa, 'esperar').mockResolvedValue()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (entrada: string, init?: RequestInit) => {
      llamadas.push({
        method: init?.method ?? 'GET',
        url: String(entrada),
        cuerpo: typeof init?.body === 'string' ? JSON.parse(init.body) : null,
      })
      const siguiente = respuestas.shift()
      if (!siguiente) throw new Error('respuesta no prevista')
      return siguiente()
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('registro del coach en diaria-notas (DI-102)', () => {
  it('la ruta es la del registro', () => {
    expect(RUTA_REGISTRO).toBe('Tablero/Coach/registro.jsonl')
  })

  it('leerRegistroRemoto: archivo ausente devuelve texto vacío y sha null', async () => {
    respuestas = [status(404)]
    await expect(leerRegistroRemoto()).resolves.toEqual({ texto: '', sha: null })
  })

  it('leerRegistroRemoto: otros errores se propagan', async () => {
    respuestas = [status(500)]
    await expect(leerRegistroRemoto()).rejects.toEqual(new ErrorGithub('github-500'))
  })

  it('anotar con archivo ausente hace PUT sin sha y con una sola línea', async () => {
    respuestas = [status(404), ok]
    await anotar(EVENTO, MENSAJE)
    const [put] = puts()
    expect(put.cuerpo).not.toHaveProperty('sha')
    expect(decodificado(put)).toBe(LINEA)
  })

  it('anotar deja intacta una línea inválida sin salto final y agrega \\n + evento', async () => {
    respuestas = [lectura('{esto no es json', 's1'), ok]
    await anotar(EVENTO, MENSAJE)
    const [put] = puts()
    expect(put.cuerpo!.sha).toBe('s1')
    expect(decodificado(put)).toBe('{esto no es json\n' + LINEA)
  })

  it('anotar no duplica el salto de línea si el archivo ya termina en \\n', async () => {
    respuestas = [lectura('{"a":1}\n', 's1'), ok]
    await anotar(EVENTO, MENSAJE)
    expect(decodificado(puts()[0])).toBe('{"a":1}\n' + LINEA)
  })

  it('409 y luego 200: dos lecturas, dos PUT y resuelve', async () => {
    respuestas = [lectura('', 's1'), status(409), lectura('x\n', 's2'), ok]
    await expect(anotar(EVENTO, MENSAJE)).resolves.toBe('anotado')
    expect(llamadas.filter(l => l.method === 'GET')).toHaveLength(2)
    expect(puts()).toHaveLength(2)
    expect(puts()[1].cuerpo!.sha).toBe('s2')
  })

  it('yaEsta verdadero en la relectura tras 409 → 1 PUT y ya-estaba', async () => {
    respuestas = [lectura('', 's1'), status(409), lectura(LINEA, 's2')]
    const r = await anotar(EVENTO, MENSAJE, es => es.some(e => e.tipo === 'enviado' && e.id === 'm1'))
    expect(r).toBe('ya-estaba')
    expect(puts()).toHaveLength(1)
  })
  it('anotar devuelve anotado cuando escribe', async () => {
    respuestas = [lectura('', 's1'), ok]
    expect(await anotar(EVENTO, MENSAJE, () => false)).toBe('anotado')
  })
  it('409 tres veces lanza sin-turno', async () => {
    respuestas = [1, 2, 3].flatMap(() => [lectura('', 's1'), status(409)])
    await expect(anotar(EVENTO, MENSAJE)).rejects.toEqual(new ErrorGithub('sin-turno'))
    expect(puts()).toHaveLength(3)
  })

  it('espera entre 150 y 400 ms antes de cada reintento, no antes del primer intento', async () => {
    respuestas = [lectura('', 's1'), ok]
    await anotar(EVENTO, MENSAJE)
    expect(pausa.esperar).not.toHaveBeenCalled()

    respuestas = [1, 2, 3].flatMap(() => [lectura('', 's1'), status(409)])
    await expect(anotar(EVENTO, MENSAJE)).rejects.toEqual(new ErrorGithub('sin-turno'))
    expect(pausa.esperar).toHaveBeenCalledTimes(2)
    for (const [ms] of vi.mocked(pausa.esperar).mock.calls) {
      expect(ms).toBeGreaterThanOrEqual(150)
      expect(ms).toBeLessThan(400)
    }
  })

  it('la pausa espera de verdad ese tiempo (timers falsos)', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(pausa.esperar).mockRestore()
      let listo = false
      const p = pausa.esperar(300).then(() => (listo = true))
      await vi.advanceTimersByTimeAsync(299)
      expect(listo).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      await p
      expect(listo).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('guardado-incierto no se reintenta y se propaga', async () => {
    respuestas = [lectura('', 's1'), () => Response.json({})]
    await expect(anotar(EVENTO, MENSAJE)).rejects.toEqual(new ErrorGithub('guardado-incierto'))
    expect(puts()).toHaveLength(1)
  })

  it('otro error (403) se propaga sin reintentar', async () => {
    respuestas = [lectura('', 's1'), status(403)]
    await expect(anotar(EVENTO, MENSAJE)).rejects.toEqual(new ErrorGithub('github-403'))
    expect(puts()).toHaveLength(1)
  })

  it('el message del PUT es exactamente el recibido', async () => {
    respuestas = [lectura('', 's1'), ok]
    await anotar(EVENTO, MENSAJE)
    expect(puts()[0].cuerpo!.message).toBe(MENSAJE)
  })

  it('el cuerpo del PUT no agrega nada más que el evento nuevo', async () => {
    const previo = '{"a":1}\n{"b":2}\n'
    respuestas = [lectura(previo, 's1'), ok]
    await anotar(EVENTO, MENSAJE)
    const texto = decodificado(puts()[0])
    expect(texto.startsWith(previo)).toBe(true)
    expect(texto.slice(previo.length)).toBe(LINEA)
    expect(JSON.stringify(puts()[0].cuerpo)).not.toContain(TOKEN)
  })
})
