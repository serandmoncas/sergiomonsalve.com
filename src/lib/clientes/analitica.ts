// La URL de un portal de cliente lleva la clave (?k=): la analítica no debe verla.
export function sinClaveDeCliente(url: string): string {
  try {
    const u = new URL(url)
    if (/^\/[a-z]{2}\/clientes(\/|$)/.test(u.pathname)) u.search = ''
    return u.toString()
  } catch {
    return url
  }
}
