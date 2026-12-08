import { describe, it, expect } from 'vitest'
import { sinClaveDeCliente } from '../analitica'

describe('sinClaveDeCliente', () => {
  it('quita la consulta en los portales de clientes', () => {
    expect(sinClaveDeCliente('https://sergiomonsalve.com/es/clientes/demo?k=secreta&doc=faq')).toBe('https://sergiomonsalve.com/es/clientes/demo')
  })
  it('no toca otras páginas', () => {
    expect(sinClaveDeCliente('https://sergiomonsalve.com/es/propuesta?empresa=X')).toBe('https://sergiomonsalve.com/es/propuesta?empresa=X')
  })
  it('devuelve tal cual una URL inválida', () => {
    expect(sinClaveDeCliente('no es url')).toBe('no es url')
  })
})
