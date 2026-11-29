// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { PLANTILLAS_BASE } from '@/lib/diaria'
import { bovedaDePrueba } from '../../diario/__tests__/ayudantes'
import { entradaCoach, personasDe } from '../entrada'

vi.mock('server-only', () => ({}))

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
    expect(e.plantillas).not.toEqual(PLANTILLAS_BASE)
  })
})
