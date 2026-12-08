import 'server-only'

// Lee archivos de los repos privados de clientes con la API de GitHub.
// CLIENTES_GITHUB_TOKEN: fine-grained, solo lectura (Contents) sobre esos repos; solo en Production.
// Cualquier fallo (sin token, HTTP, red, tiempo) devuelve null: la página responde 404.

export async function leerArchivo(repo: string, ruta: string, { sinCache = false } = {}): Promise<string | null> {
  const token = process.env.CLIENTES_GITHUB_TOKEN
  if (!token) {
    console.error('[clientes] falta CLIENTES_GITHUB_TOKEN')
    return null
  }
  const url = `https://api.github.com/repos/${repo}/contents/${ruta.split('/').map(encodeURIComponent).join('/')}?ref=main`
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github.raw+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      signal: AbortSignal.timeout(8000),
      ...(sinCache ? { cache: 'no-store' as const } : { next: { revalidate: 300, tags: ['clientes'] } }),
    })
    if (!res.ok) {
      console.error(`[clientes] ${repo}/${ruta}: HTTP ${res.status}`)
      return null
    }
    return await res.text()
  } catch (e) {
    console.error(`[clientes] ${repo}/${ruta}: ${e instanceof Error ? e.message : String(e)}`)
    return null
  }
}
