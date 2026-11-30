import { ErrorGithub } from '../diario/github'
import { ErrorTelegram } from './telegram'

/** Solo códigos: nunca texto, nombres ni secretos. */
export function codigoDe(e: unknown): string {
  if (e instanceof ErrorGithub || e instanceof ErrorTelegram) return e.codigo
  if (e instanceof Error && e.message === 'persona-ilegible') return 'persona-ilegible'
  return 'desconocido'
}
