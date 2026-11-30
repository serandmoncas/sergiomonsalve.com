import 'server-only'
import { leerDato, leerRegistro } from '@/lib/diaria'
import { codigoDe } from './log'
import { anotar, leerRegistroRemoto } from './registro'
import { editar, responderToque } from './telegram'
import type { Teclado } from './telegram-tipos'
import { marcar } from './teclado'

export type Toque = {
  id: string
  data?: string
  message?: {
    message_id: number
    text?: string
    reply_markup?: { inline_keyboard?: Teclado }
  }
}

const registrar = (donde: string, e: unknown) => console.error(`coach/toque: ${donde}: ${codigoDe(e)}`)

/** Procesa un botón tocado: anota el toque una sola vez y marca el mensaje. */
export async function tocar(cq: Toque): Promise<void> {
  const dato = typeof cq.data === 'string' ? leerDato(cq.data) : null
  const eventos = dato && cq.message ? leerRegistro((await leerRegistroRemoto()).texto).eventos : []
  const enviado = dato ? eventos.find(e => e.tipo === 'enviado' && e.id === dato.id) : undefined
  if (!dato || !cq.message || enviado?.tipo !== 'enviado' || dato.i >= enviado.claves.length) {
    await responderToque(cq.id, 'ya no vale')
    return
  }
  const clave = enviado.claves[dato.i]
  if (eventos.some(e => e.tipo === 'toque' && e.id === dato.id && e.clave === clave)) {
    await responderToque(cq.id, 'ya estaba')
    return
  }
  try {
    await anotar({ tipo: 'toque', dia: enviado.dia, id: dato.id, clave, accion: dato.accion }, `coach: toque ${dato.accion}`)
  } catch (e) {
    registrar('anotar', e)
    await responderToque(cq.id, 'no se guardó, toca otra vez')
    return
  }
  try {
    const m = marcar(cq.message.text ?? '', cq.message.reply_markup?.inline_keyboard ?? [], dato.i, dato.accion)
    await editar(cq.message.message_id, m.texto, m.teclado)
  } catch (e) {
    registrar('editar', e)
  }
  await responderToque(cq.id)
}
