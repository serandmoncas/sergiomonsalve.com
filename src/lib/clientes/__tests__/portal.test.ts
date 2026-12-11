import { describe, it, expect } from 'vitest'
import { parsePortal, claveValida, decidirAcceso, limpiarMarkdown, documentoActivo, enlaceInterno } from '../portal'

// Fixtures inventados: ningún contenido real de clientes en este repo.
const YAML_OK = `
titulo: "Proyecto de prueba"
cliente: "Cliente Ficticio"
publicado: true
clave: "clave-de-prueba-larga-123456"
documentos:
  - slug: estado
    titulo: "Estado"
    archivo: portal/estado.md
  - slug: propuesta
    titulo: "Propuesta"
    archivo: docs/propuesta.md
`

describe('parsePortal', () => {
  it('lee un portal válido', () => {
    const p = parsePortal(YAML_OK)
    expect(p.titulo).toBe('Proyecto de prueba')
    expect(p.publicado).toBe(true)
    expect(p.documentos.map(d => d.slug)).toEqual(['estado', 'propuesta'])
  })

  it('rechaza una clave corta', () => {
    expect(() => parsePortal(YAML_OK.replace('clave-de-prueba-larga-123456', 'corta'))).toThrow()
  })

  it('rechaza un portal sin documentos', () => {
    expect(() => parsePortal('titulo: x\ncliente: y\npublicado: true\nclave: "clave-de-prueba-larga-123456"\ndocumentos: []')).toThrow()
  })

  it('rechaza rutas de archivo que salen del repo', () => {
    expect(() => parsePortal(YAML_OK.replace('docs/propuesta.md', '../secreto.md'))).toThrow()
  })

  it('trata publicado ausente como false', () => {
    const p = parsePortal(YAML_OK.replace('publicado: true\n', ''))
    expect(p.publicado).toBe(false)
  })
})

describe('claveValida', () => {
  it('acepta la clave exacta', () => {
    expect(claveValida('clave-de-prueba-larga-123456', 'clave-de-prueba-larga-123456')).toBe(true)
  })
  it('rechaza otra clave, vacía, ausente o un arreglo', () => {
    expect(claveValida('clave-de-prueba-larga-123457', 'clave-de-prueba-larga-123456')).toBe(false)
    expect(claveValida('', 'clave-de-prueba-larga-123456')).toBe(false)
    expect(claveValida(undefined, 'clave-de-prueba-larga-123456')).toBe(false)
    expect(claveValida(['clave-de-prueba-larga-123456'], 'clave-de-prueba-larga-123456')).toBe(false)
  })
})

describe('decidirAcceso', () => {
  const portal = parsePortal(YAML_OK)
  const borrador = { ...portal, publicado: false }
  const k = 'clave-de-prueba-larga-123456'

  it('publicado + clave correcta → cliente', () => {
    expect(decidirAcceso({ portal, k, esAdmin: false })).toBe('cliente')
  })
  it('publicado + clave incorrecta → no', () => {
    expect(decidirAcceso({ portal, k: 'otra-clave-cualquiera-0000', esAdmin: false })).toBe('no')
  })
  it('borrador + clave correcta, sin admin → no', () => {
    expect(decidirAcceso({ portal: borrador, k, esAdmin: false })).toBe('no')
  })
  it('borrador + admin → borrador (vista previa)', () => {
    expect(decidirAcceso({ portal: borrador, k: undefined, esAdmin: true })).toBe('borrador')
  })
  it('publicado + admin sin clave → cliente', () => {
    expect(decidirAcceso({ portal, k: undefined, esAdmin: true })).toBe('cliente')
  })
})

describe('limpiarMarkdown', () => {
  it('quita el frontmatter y los comentarios HTML, incluso de varias líneas', () => {
    const md = '---\ntitle: x\n---\n\n## Hola\n\n<!--\nNOTAS INTERNAS\nprecio real\n-->\nTexto <!-- otra --> visible'
    const out = limpiarMarkdown(md)
    expect(out).not.toContain('NOTAS INTERNAS')
    expect(out).not.toContain('otra')
    expect(out).not.toContain('title: x')
    expect(out).toContain('## Hola')
    expect(out).toContain('Texto  visible')
  })
  it('quita un comentario sin cerrar hasta el final', () => {
    expect(limpiarMarkdown('a\n<!-- sin cerrar\nsecreto')).not.toContain('secreto')
  })
})

describe('documentoActivo', () => {
  const portal = parsePortal(YAML_OK)
  it('usa el pedido si existe y el primero si no', () => {
    expect(documentoActivo(portal, 'propuesta').slug).toBe('propuesta')
    expect(documentoActivo(portal, 'nada').slug).toBe('estado')
    expect(documentoActivo(portal, undefined).slug).toBe('estado')
  })
})

describe('limpiarMarkdown sin evaluar frontmatter', () => {
  it('quita un frontmatter ---js sin ejecutarlo', () => {
    const out = limpiarMarkdown('---js\n{ x: process.exit(1) }\n---\n## Título')
    expect(out).toBe('## Título')
  })
})

describe('limpiarMarkdown y el título inicial', () => {
  it('quita el primer # título (ya está en la pestaña) y deja los demás', () => {
    expect(limpiarMarkdown('<!-- x -->\n# Título\n\n## Sección\n\ntexto')).toBe('## Sección\n\ntexto')
  })
  it('no toca un documento que empieza sin # título', () => {
    expect(limpiarMarkdown('Texto\n\n# Otro')).toBe('Texto\n\n# Otro')
  })
})

describe('limpiarMarkdown y un --- que no es frontmatter', () => {
  it('no corta texto si el cierre lleva más cosas en la línea', () => {
    expect(limpiarMarkdown('---\ntexto\n--- no es cierre\nfin')).toContain('fin')
  })
})

describe('enlaceInterno', () => {
  const K = 'clave-de-prueba-larga-123456'
  it('agrega k a ?doc=', () => expect(enlaceInterno('?doc=prompt', K)).toBe(`?k=${K}&doc=prompt`))
  it('sin clave (admin) deja el enlace igual', () => expect(enlaceInterno('?doc=prompt', null)).toBe('?doc=prompt'))
  it('conserva el ancla', () => expect(enlaceInterno('?doc=prompt#ejercicio', K)).toBe(`?k=${K}&doc=prompt#ejercicio`))
  it('no toca otros enlaces', () => {
    expect(enlaceInterno('#seccion', K)).toBe('#seccion')
    expect(enlaceInterno('mailto:a@b.co', K)).toBe('mailto:a@b.co')
  })
})
