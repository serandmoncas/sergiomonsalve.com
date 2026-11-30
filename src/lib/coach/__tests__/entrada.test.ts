// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { PLANTILLAS_BASE } from '@/lib/diaria'
import { bovedaDePrueba } from '../../diario/__tests__/ayudantes'
import { armarBoveda } from '../../diario/boveda'
import { MemoriaFS } from '../../diario/memoria'
import { entradaCoach, personasDe } from '../entrada'

const C = '<!-- fixture: sintética -->\n'

const notas: Record<string, string> = {
  '000 Personas/Lucía Ferrán.md': '---\naliases: [Lu Ferrán, "Lucy"]\n---\n# Lucía Ferrán\n',
  '000 Personas/Familia/Mateo Ríos.md': '---\naliases:\n  - Teo Ríos\n---\n# Mateo Ríos\n',
  '000 Personas/Ana.md': C + '# Ana\n',
  'Otra/Pedro Falso.md': C + '# Pedro Falso\n',
  'Tablero/Objetivos/Huerta.md': C + '---\nestado: activo\n---\n# Huerta\n',
  'Tablero/Objetivos/Huerta - contactos.md': C + '# contactos\n',
  'Tablero/Objetivos/Taller (conflicto 2).md': C + '# conflicto\n',
  'Tablero/Objetivos/Sub/Anidado.md': C + '# anidado\n',
  'Tablero/Rutinas.md': C + '- [ ] Regar 🔁 every day\n',
}

describe('personasDe', () => {
  it('incluye nombre, alias y primera palabra, en minúsculas', async () => {
    const p = personasDe(await bovedaDePrueba(notas))
    for (const n of ['lucía ferrán', 'lucía', 'lu ferrán', 'lucy', 'mateo ríos', 'mateo', 'teo ríos', 'teo', 'ana']) {
      expect(p.has(n), n).toBe(true)
    }
  })
  it('no incluye palabras de menos de 3 letras ni notas fuera de 000 Personas', async () => {
    const p = personasDe(await bovedaDePrueba(notas))
    expect(p.has('lu')).toBe(false)
    expect(p.has('pedro falso')).toBe(false)
  })
})

describe('entradaCoach', () => {
  it('sin Plantillas.md usa PLANTILLAS_BASE', async () => {
    const e = entradaCoach(await bovedaDePrueba(notas), '2026-11-29', '')
    expect(e.plantillas).toEqual(PLANTILLAS_BASE)
    expect(e.dia).toBe('2026-11-29')
    expect(e.rutinas).toContain('Regar')
  })
  it('solo entran los objetivos de primer nivel sin contactos ni conflicto', async () => {
    const e = entradaCoach(await bovedaDePrueba(notas), '2026-11-29', '')
    expect(e.objetivos.map((o) => o.nombre)).toEqual(['Huerta'])
    expect(e.objetivos[0].texto).toContain('estado: activo')
  })
  it('un registro con una línea inválida da los eventos válidos', async () => {
    const b = await bovedaDePrueba(notas)
    const valido = { tipo: 'toque', dia: '2026-11-28', id: 'a1', clave: 'k1', accion: 'hecho' }
    const registro = JSON.stringify(valido) + '\nesto no es un evento\n{"tipo":"raro"}\n'
    const e = entradaCoach(b, '2026-11-29', registro)
    expect(e.eventos).toEqual([valido])
  })
  it('lee Plantillas.md si existe', async () => {
    const b = await bovedaDePrueba({
      ...notas,
      'Tablero/Coach/Plantillas.md': C + '## arranque\n- Hola, ¿empezamos?\n',
    })
    const e = entradaCoach(b, '2026-11-29', '')
    expect(e.plantillas.arranque).toEqual(['Hola, ¿empezamos?'])
    expect(e.plantillas.item).toEqual(PLANTILLAS_BASE.item)
  })
})

const personasCon = async (nombre: string, texto: string) =>
  personasDe(await bovedaDePrueba({ [`000 Personas/${nombre}.md`]: texto }))

describe('personasDe: formas de los alias', () => {
  it('lista en línea en varias líneas', async () => {
    const p = await personasCon('Nora Vidal', '---\naliases: [Nori Vidal,\n  Noe Vidal]\n---\n')
    expect(p.has('nori vidal') && p.has('noe vidal')).toBe(true)
  })
  it('coma dentro de comillas no parte el alias', async () => {
    const p = await personasCon('Teo Ríos', '---\naliases: ["Ríos, Teo", Lu]\n---\n')
    expect(p.has('ríos, teo')).toBe(true)
    expect(p.has('lu')).toBe(true)
    expect(p.has('ríos')).toBe(false)
    expect(p.has('ríos,')).toBe(true)
  })
  it('CRLF', async () => {
    const p = await personasCon('Nora Vidal', '---\r\naliases:\r\n  - Nori Vidal\r\n---\r\n')
    expect(p.has('nori vidal')).toBe(true)
    expect(p.has('nori vidal\r')).toBe(false)
  })
  it('un solo valor, con y sin comillas simples', async () => {
    expect((await personasCon('Nora Vidal', '---\naliases: Nori Vidal\n---\n')).has('nori vidal')).toBe(true)
    expect((await personasCon('Nora Vidal', "---\nalias: 'Nori Vidal'\n---\n")).has('nori vidal')).toBe(true)
  })
  it('una línea en blanco o un comentario entre alias no cortan la lista', async () => {
    const p = await personasCon('Nora Vidal', '---\naliases:\n  - Nori Vidal\n\n  # apodo\n  - Noe Vidal\n\nrol: amiga\n---\n')
    expect(p.has('nori vidal')).toBe(true)
    expect(p.has('noe vidal')).toBe(true)
    expect(p.has('amiga')).toBe(false)
  })
  it('aliases vacío solo deja el nombre', async () => {
    const p = await personasCon('Nora Vidal', '---\naliases: []\n---\n')
    expect([...p].sort()).toEqual(['nora', 'nora vidal'])
  })
  it('el nombre de archivo en NFD queda en NFC', async () => {
    const p = await personasCon('Luci\u0301a Ferra\u0301n', '# x\n')
    expect(p.has('lucía ferrán')).toBe(true)
    expect(p.has('lucía')).toBe(true)
  })
  it('una nota de persona que no es UTF-8 lanza sin nombrar a nadie', async () => {
    const fs = new MemoriaFS(new Map([['000 Personas/Nora Vidal.md', new Uint8Array([0xff, 0xfe, 0xfd])]]), [])
    const b = await armarBoveda(fs, 'a1')
    expect(() => personasDe(b)).toThrowError('persona-ilegible')
    expect(() => personasDe(b)).not.toThrowError(/nora/i)
  })
})
