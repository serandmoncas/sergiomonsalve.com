import 'server-only'
import { decidir, leerRegistro, type Evento, type Momento } from '@/lib/diaria'
import { obtenerBoveda } from '../diario/boveda'
import { fechaBogota } from '../diario/fecha'
import { entradaCoach } from './entrada'
import { codigoDe } from './log'
import { anotar, leerRegistroRemoto } from './registro'
import { editar, enviar, tecladoDe } from './telegram'

export type ResultadoMomento = {
  estado: 200 | 502 | 503
  enviado: boolean
  motivo?: 'apagado' | 'ya-enviado' | 'nada' | 'sin-registro'
}

const LETRA: Record<Momento, string> = { arranque: 'a', bajon: 'b', cierre: 'c' }

/** Id corto del mensaje (sin ':'), p. ej. `('2026-12-01','bajon')` → `20261201b`. */
export const idDeMomento = (dia: string, momento: Momento): string => dia.replaceAll('-', '') + LETRA[momento]

const registrar = (donde: string, e: unknown) => console.error(`coach/momento: ${donde}: ${codigoDe(e)}`)

/** Texto fijo (sin nada de las notas) para cuando a las 6:00 no se pueden leer. */
export const AVISO_SIN_LECTURA = '⚠️ Hoy no pude leer tus notas, así que no hay mensajes del coach. Revisa los logs de Vercel.'

/**
 * Solo en el arranque (una vez al día): si la lectura falla, avisa con un texto
 * fijo para que el silencio no pase por un día sin nada que decir.
 */
async function avisarSinLectura(momento: Momento): Promise<void> {
  if (momento !== 'arranque') return
  try {
    await enviar(AVISO_SIN_LECTURA)
  } catch (e) {
    registrar('aviso-lectura', e)
  }
}

/**
 * Corre un horario del coach (DI-102): decide, envía por Telegram y anota el
 * evento `enviado`. Falla cerrado: si algo previo al envío falla, no manda.
 */
export async function correrMomento(momento: Momento, ahora: Date): Promise<ResultadoMomento> {
  if (process.env.COACH_ACTIVO === 'no') return { estado: 200, enviado: false, motivo: 'apagado' }
  const dia = fechaBogota(ahora)

  let entrada
  let eventos: Evento[]
  try {
    const rb = await obtenerBoveda()
    if (!rb.ok) {
      console.error('coach/momento: boveda')
      await avisarSinLectura(momento)
      return { estado: 503, enviado: false }
    }
    const { texto } = await leerRegistroRemoto()
    eventos = leerRegistro(texto).eventos
    entrada = entradaCoach(rb.boveda, dia, texto)
  } catch (e) {
    registrar('lectura', e)
    await avisarSinLectura(momento)
    return { estado: 503, enviado: false }
  }

  if (eventos.some(ev => ev.tipo === 'enviado' && ev.dia === dia && ev.momento === momento)) {
    return { estado: 200, enviado: false, motivo: 'ya-enviado' }
  }

  const id = idDeMomento(dia, momento)
  const mensaje = decidir(entrada, momento, id)
  if (!mensaje) return { estado: 200, enviado: false, motivo: 'nada' }

  const teclado = tecladoDe(mensaje.botones)
  let messageId: number
  try {
    messageId = await enviar(mensaje.texto, teclado)
  } catch (e) {
    registrar('envio', e)
    return { estado: 502, enviado: false }
  }

  const evento: Evento = {
    tipo: 'enviado',
    dia,
    momento,
    id,
    claves: mensaje.claves,
    ...(mensaje.confronta === undefined ? {} : { confronta: mensaje.confronta }),
  }
  try {
    await anotar(evento, `coach: enviado ${momento}`)
  } catch (e) {
    registrar('anotar', e)
    try {
      // Sin teclado: sin registro del envío, un toque respondería «ya no vale».
      await editar(messageId, `${mensaje.texto}\n⚠️ no quedó registrado`, [])
    } catch (e2) {
      registrar('aviso', e2)
    }
    return { estado: 200, enviado: true, motivo: 'sin-registro' }
  }
  return { estado: 200, enviado: true }
}
