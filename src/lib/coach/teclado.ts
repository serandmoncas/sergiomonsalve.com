import { leerDato, type Accion } from '@/lib/diaria'
import type { Teclado } from './telegram-tipos'

const CAMBIO: Record<Accion, (t: string) => string> = {
  hecho: t => `✅ ${t}`,
  saltar: t => `⏭ ${t} — hoy no`,
  partir: t => `✂️ ${t} — lo vemos en la sesión`,
  soltar: t => `🗑 ${t} — lo vemos en la sesión`,
}

/**
 * Marca en el mensaje el ítem tocado: reemplaza su línea `N. texto` según la
 * acción y quita la fila de botones de ese ítem. Solo casa `N. ` al inicio de
 * una línea y con el número exacto. Si la línea no está, deja el texto igual.
 */
export function marcar(
  texto: string,
  teclado: Teclado,
  i: number,
  accion: Accion,
): { texto: string; teclado: Teclado } {
  const prefijo = `${i + 1}. `
  const lineas = texto.split('\n')
  const k = lineas.findIndex(l => l.startsWith(prefijo))
  if (k >= 0) lineas[k] = CAMBIO[accion](lineas[k].slice(prefijo.length))
  const resto = teclado.filter(fila => !fila.some(b => leerDato(b.callback_data)?.i === i))
  return { texto: lineas.join('\n'), teclado: resto }
}
