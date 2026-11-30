import { leerPlantillas, leerRegistro, PLANTILLAS_BASE, type EntradaCoach } from '@/lib/diaria'
import { finDelFrontmatter } from '@/lib/diaria/secciones'
import { leerTexto, type Boveda } from '@/lib/diario/boveda'

/** Arma lo que el motor del coach (`decidir`) necesita a partir de la bóveda. */

const CARPETA_PERSONAS = '000 Personas/'
const CARPETA_OBJETIVOS = 'Tablero/Objetivos/'
const SUFIJO_CONTACTOS = ' - contactos.md'
const RUTA_PLANTILLAS = 'Tablero/Coach/Plantillas.md'

const normalizar = (s: string) => s.normalize('NFC').toLowerCase().trim()

/** Parte `a, "b, c", 'd'` por comas que no están entre comillas. */
function partirLista(s: string): string[] {
  const partes: string[] = []
  let actual = ''
  let comilla: string | null = null
  for (const c of s) {
    if (comilla) {
      if (c === comilla) comilla = null
      else actual += c
    } else if (c === '"' || c === "'") comilla = c
    else if (c === ',') {
      partes.push(actual)
      actual = ''
    } else actual += c
  }
  partes.push(actual)
  return partes.map((x) => x.trim()).filter((x) => x !== '')
}

const sinComillas = (s: string) => /^(["'])(.*)\1$/.exec(s.trim())?.[2] ?? s.trim()

/** Los `aliases` del frontmatter: lista en línea (también en varias líneas), en bloque `- a` o un valor. */
function aliasesDe(t: string): string[] {
  const fin = finDelFrontmatter(t)
  if (fin === 0) return []
  const lineas = t.replace(/^﻿/, '').slice(0, fin).split(/\r?\n/)
  for (let i = 1; i < lineas.length; i++) {
    const m = /^alias(?:es)?\s*:\s*(.*)$/i.exec(lineas[i]!)
    if (!m) continue
    const resto = m[1]!.trim()
    if (resto.startsWith('[')) {
      let lista = resto
      for (let j = i + 1; j < lineas.length && !lista.includes(']'); j++) lista += ' ' + lineas[j]!.trim()
      return partirLista(lista.slice(1, lista.includes(']') ? lista.lastIndexOf(']') : undefined))
    }
    if (resto !== '') return [sinComillas(resto)].filter((a) => a !== '')
    const salida: string[] = []
    for (let j = i + 1; j < lineas.length; j++) {
      // Una línea en blanco o un comentario YAML no cierran la lista: los alias
      // que siguen también cuentan (si se perdieran, se filtraría un nombre).
      if (/^\s*(#.*)?$/.test(lineas[j]!)) continue
      const item = /^\s*-\s+(.*)$/.exec(lineas[j]!)
      if (!item) break
      salida.push(sinComillas(item[1]!))
    }
    return salida.filter((a) => a !== '')
  }
  return []
}

/**
 * Nombres y alias de las notas bajo `000 Personas/`, y su primera palabra si tiene ≥3 letras.
 * Lanza `persona-ilegible` si una de esas notas no se puede leer: sin sus alias el filtro de
 * privacidad quedaría con huecos.
 */
export function personasDe(b: Boveda): Set<string> {
  const personas = new Set<string>()
  const agregar = (nombre: string) => {
    const n = normalizar(nombre)
    if (n === '') return
    personas.add(n)
    const primera = n.split(/\s+/)[0]!
    if ([...primera].length >= 3) personas.add(primera)
  }
  for (const ruta of b.indice.notas) {
    if (!ruta.startsWith(CARPETA_PERSONAS) || !ruta.endsWith('.md')) continue
    agregar(ruta.slice(ruta.lastIndexOf('/') + 1, -'.md'.length))
    const t = leerTexto(b.fs, ruta)
    if (t === null) throw new Error('persona-ilegible')
    aliasesDe(t).forEach(agregar)
  }
  return personas
}

/** La entrada del motor: bóveda + día + texto del registro JSONL. */
export function entradaCoach(b: Boveda, dia: string, registro: string): EntradaCoach {
  const objetivos: { nombre: string; texto: string }[] = []
  for (const ruta of b.indice.notas) {
    if (!ruta.startsWith(CARPETA_OBJETIVOS) || ruta.endsWith(SUFIJO_CONTACTOS) || ruta.includes('(conflicto ')) continue
    const resto = ruta.slice(CARPETA_OBJETIVOS.length)
    if (resto.includes('/') || !resto.endsWith('.md')) continue
    const t = leerTexto(b.fs, ruta)
    if (t !== null) objetivos.push({ nombre: resto.slice(0, -'.md'.length), texto: t })
  }
  const md = leerTexto(b.fs, RUTA_PLANTILLAS)
  return {
    dia,
    diarias: b.diarias,
    rutinas: b.rutinas,
    objetivos,
    eventos: leerRegistro(registro).eventos,
    plantillas: md === null ? PLANTILLAS_BASE : leerPlantillas(md).plantillas,
    personas: personasDe(b),
  }
}
