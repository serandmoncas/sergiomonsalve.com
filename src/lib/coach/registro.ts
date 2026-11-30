import 'server-only'
import { leerRegistro, lineaDeEvento, type Evento } from '@/lib/diaria'
import { ErrorGithub, guardarArchivo, leerArchivo } from '../diario/github'

/**
 * Registro del coach (DI-102): un archivo JSONL en el repo privado de notas,
 * al que solo se agregan líneas. Cada evento es un commit.
 */
export const RUTA_REGISTRO = 'Tablero/Coach/registro.jsonl'

const INTENTOS = 3

/**
 * Pausa antes de reintentar tras un 409/422: Telegram entrega los toques en
 * paralelo y sin pausa los reintentos chocarían otra vez. Es un objeto para que
 * las pruebas la pongan en 0.
 */
export const pausa = {
  ms: (): number => 150 + Math.random() * 250,
  esperar: (ms: number) => new Promise<void>(r => setTimeout(r, ms)),
}

/** El registro tal como está en `main`; si aún no existe, texto vacío y sha null. */
export async function leerRegistroRemoto(): Promise<{ texto: string; sha: string | null }> {
  try {
    return await leerArchivo(RUTA_REGISTRO)
  } catch (e) {
    if (e instanceof ErrorGithub && e.codigo === 'github-404') return { texto: '', sha: null }
    throw e
  }
}

const esShaViejo = (e: unknown) => e instanceof ErrorGithub && (e.codigo === 'github-409' || e.codigo === 'github-422')

/**
 * Agrega `evento` al final del registro. Si el archivo cambió entretanto
 * (409/422) relee y repite hasta 3 veces (con una pausa corta aleatoria antes de cada reintento); luego lanza `sin-turno`. Cualquier
 * otro error se propaga, también `guardado-incierto`: el commit pudo existir y
 * repetir duplicaría el evento. Tras cada lectura (también las relecturas)
 * consulta `yaEsta`: si dice que sí, no escribe y devuelve `'ya-estaba'`.
 */
export async function anotar(
  evento: Evento,
  mensaje: string,
  yaEsta?: (eventos: Evento[]) => boolean,
): Promise<'anotado' | 'ya-estaba'> {
  for (let i = 0; i < INTENTOS; i++) {
    if (i > 0) await pausa.esperar(pausa.ms())
    const { texto, sha } = await leerRegistroRemoto()
    if (yaEsta?.(leerRegistro(texto).eventos)) return 'ya-estaba'
    const previo = texto === '' || texto.endsWith('\n') ? texto : `${texto}\n`
    try {
      await guardarArchivo(RUTA_REGISTRO, previo + lineaDeEvento(evento), sha, mensaje)
      return 'anotado'
    } catch (e) {
      if (!esShaViejo(e)) throw e
    }
  }
  throw new ErrorGithub('sin-turno')
}
