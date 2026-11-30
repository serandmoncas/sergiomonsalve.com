// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { marcar } from '../teclado'

const TEXTO = ['Tus pendientes de hoy:', '1. Llamar al banco', '2. Regar las plantas', '11. Algo lejano', '', '¿Cuál sigue?'].join('\n')
const fila = (letra: string, i: number) => [{ text: `Hecho ${i + 1}`, callback_data: `${letra}:m1:${i}` }]
const tecl = () => [fila('h', 0), fila('h', 1), fila('h', 10)]

describe('marcar', () => {
  it.each([
    ['hecho', '✅ Llamar al banco'],
    ['saltar', '⏭ Llamar al banco — hoy no'],
    ['partir', '✂️ Llamar al banco — lo vemos en la sesión'],
    ['soltar', '🗑 Llamar al banco — lo vemos en la sesión'],
  ] as const)('%s cambia la línea', (accion, linea) => {
    const r = marcar(TEXTO, tecl(), 0, accion)
    expect(r.texto.split('\n')[1]).toBe(linea)
    expect(r.texto.split('\n')[2]).toBe('2. Regar las plantas')
    expect(r.texto.split('\n')[3]).toBe('11. Algo lejano')
    expect(r.teclado).toEqual([fila('h', 1), fila('h', 10)])
  })

  it('dos marcas seguidas conservan la primera', () => {
    const a = marcar(TEXTO, tecl(), 0, 'hecho')
    const b = marcar(a.texto, a.teclado, 1, 'saltar')
    expect(b.texto.split('\n').slice(1, 3)).toEqual(['✅ Llamar al banco', '⏭ Regar las plantas — hoy no'])
    expect(b.teclado).toEqual([fila('h', 10)])
  })

  it('línea que no está: texto igual y fila quitada', () => {
    const r = marcar(TEXTO, tecl(), 4, 'hecho')
    expect(r.texto).toBe(TEXTO)
    const r2 = marcar(TEXTO, [fila('h', 0), fila('h', 4)], 4, 'hecho')
    expect(r2.teclado).toEqual([fila('h', 0)])
  })

  it('11 no se confunde con 1', () => {
    const r = marcar(TEXTO, tecl(), 10, 'hecho')
    expect(r.texto.split('\n')[3]).toBe('✅ Algo lejano')
    expect(r.texto.split('\n')[1]).toBe('1. Llamar al banco')
  })
})
