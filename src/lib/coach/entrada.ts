import { decodificar, leerPlantillas, leerRegistro, PLANTILLAS_BASE, type EntradaCoach } from '@/lib/diaria'
import { finDelFrontmatter } from '@/lib/diaria/secciones'
import type { Boveda } from '@/lib/diario/boveda'

/** Arma lo que el motor del coach (`decidir`) necesita a partir de la bóveda. */

const CARPETA_PERSONAS = '000 Personas/'
const CARPETA_OBJETIVOS = 'Tablero/Objetivos/'
const SUFIJO_CONTACTOS = ' - contactos.md'
const RUTA_PLANTILLAS = 'Tablero/Coach/Plantillas.md'

const texto = (b: Boveda, ruta: string): string | null => {
  const datos = b.fs.leer(ruta)
  if (!datos) return null
  try {
    return decodificar(datos)
  } catch {
    return null
  }
}

const normalizar = (s: string) => s.normalize('NFC').toLowerCase().trim()
const quitarComillas = (s: string) => s.trim().replace(/^(["'])(.*)\1$/, '$2').trim()

/** Los `aliases` del frontmatter, en lista en línea `[a, b]` o en bloque `- a`. */
function aliasesDe(t: string): string[] {
  const fin = finDelFrontmatter(t)
  if (fin === 0) return []
  const lineas = t.replace(/^﻿/, '').slice(0, fin).split(/\r?\n/)
  const salida: string[] = []
  for (let i = 1; i < lineas.length; i++) {
    const m = /^aliases?\s*:\s*(.*)$/i.exec(lineas[i]!)
    if (!m) continue
    const resto = m[1]!.trim()
    if (resto.startsWith('[')) {
      salida.push(...resto.replace(/^\[/, '').replace(/\]\s*$/, '').split(',').map(quitarComillas))
    } else if (resto !== '') {
      salida.push(quitarComillas(resto))
    } else {
      for (let j = i + 1; j < lineas.length; j++) {
        const item = /^\s*-\s+(.*)$/.exec(lineas[j]!)
        if (!item) break
        salida.push(quitarComillas(item[1]!))
      }
    }
    break
  }
  return salida.filter((a) => a !== '')
}

/** Nombres y alias de las notas bajo `000 Personas/`, y su primera palabra si tiene ≥3 letras. */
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
    const t = texto(b, ruta)
    if (t !== null) aliasesDe(t).forEach(agregar)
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
    const t = texto(b, ruta)
    if (t !== null) objetivos.push({ nombre: resto.slice(0, -'.md'.length), texto: t })
  }
  const md = texto(b, RUTA_PLANTILLAS)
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
