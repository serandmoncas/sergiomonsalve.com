# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # start dev server at http://localhost:3000
npm run build        # production build
npm run lint         # ESLint
npm test             # run tests in watch mode (Vitest)
npm run test:run     # run tests once (CI mode)
```

## Deployment

Pushes to `main` on GitHub (`serandmoncas/sergiomonsalve.com`) trigger Vercel production deploys automatically.
Live at `https://sergiomonsalve.com` (A record → `76.76.21.21`).

## Architecture

Next.js 16.2.4 App Router with `src/` directory layout. All routes are nested under `src/app/[locale]/` for path-based i18n (`/es`, `/en`). The root `src/app/layout.tsx` is a pass-through; `src/app/[locale]/layout.tsx` renders the full `<html>/<body>` structure with `NextIntlClientProvider`, `Nav`, and `Footer`.

**i18n:** `next-intl` via `src/i18n/routing.ts` (locales: `['es', 'en']`, default: `es`). All copy lives in `src/messages/es.json` and `src/messages/en.json`. Use `useTranslations()` in components; use `t.raw()` for array values. Type-safe navigation via `src/i18n/navigation.ts` — import `Link`, `useRouter`, `usePathname` from there, not from `next/navigation`.

**Middleware:** `src/proxy.ts` (Next.js 16 uses `proxy.ts` + exports `proxy` function, not `middleware`). Composes two concerns:
- **Auth guard:** checks Supabase session on `[locale]/admin/*` paths (except `/admin/login`) and on `/es/manual-de-usuario/{mapa,n,r,grafo}` (portada y `/entrar` son públicas; `/en/...` redirige a `/es/...`) — redirects to login if unauthenticated. `/admin` also requires the email to be in `ADMIN_EMAILS` (`isAdminEmail` in `src/lib/auth/admin.ts`, also checked in `/api/admin/*`)
- **Diario (DI-083):** `/[locale]/admin/diario/*` además exige segundo factor (TOTP de Supabase, nivel `aal2`); sin él, redirige a `/[locale]/admin/diario/segundo-factor?next=…` (registra el autenticador o pide el código; `destinoDiario` limita `next` al diario). Las respuestas llevan `CABECERAS_DIARIO` (`private, no-store`, `noindex, nofollow`). Toda página del diario va dentro del grupo `admin/diario/(protegido)/`, cuyo layout exige `aal2` en el servidor (el proxy no corre en rutas con punto); solo `segundo-factor` queda fuera. El proxy compara la ruta decodificada (`/es/%61dmin/...` no se salta nada).
- **Locale routing:** all other paths go through next-intl's `createMiddleware`

**Database:** Supabase (`orlniujfwolyinsuezcu`, us-west-2). Tables:
- `contact_submissions` — contact form entries
- `profiles` — admin user role (FK → auth.users)
- `comments` — blog post comments; `approved=false` by default, admin must approve
- `course_registrations` — inscripciones a cursos en vivo (migración `009`, **se aplica a mano**). El cupo lo asigna la función `claim_course_seat` con bloqueo por cohorte; las consultas útiles están al final de la migración.

Server-side queries use `createAdminClient()` from `src/lib/supabase/server.ts` (service role, bypasses RLS). Auth-aware server client uses `createClient()` from the same file (cookie-based session). Browser client in `src/lib/supabase/client.ts` is used in client components for auth (magic link).

**Auth:** Supabase magic link. Login at `/[locale]/admin/login`. After clicking the link, `/auth/callback` exchanges the code for a session and redirects to `/[locale]/admin/comments`. Admins are the emails listed in `ADMIN_EMAILS` (comma-separated; required for `/admin` and `/api/admin/*`); any Supabase session is not enough. No public signup.

**API routes:**
- `POST /api/contact` — contact form (Zod-validated, Supabase insert, Resend email)
- `POST /api/comments` — public comment submission (Zod-validated with honeypot, saves as unapproved)
- `POST /api/curso-ia/inscripcion` — inscripción al curso en vivo (`/es/curso-ia`). Config de la cohorte (fechas, cupo 20, cierre, WhatsApp, `youtubeId`) en `src/lib/curso-ia/cohorte.ts`. Pasar de lista de espera a confirmado: `npm run curso-ia:confirmar -- <correo>`. La lista de inscritos, con confirmar (envía "Tienes cupo", respeta el cupo) y cancelar, está en `/admin/curso-ia` (server actions en `admin/curso-ia/acciones.ts`, cada una vuelve a exigir `ADMIN_EMAILS`).
- `GET /api/admin/comments` — all comments for admin (admin-gated via `ADMIN_EMAILS`)
- `PATCH /api/admin/comments/[id]` — approve a comment (admin-gated via `ADMIN_EMAILS`)
- `DELETE /api/admin/comments/[id]` — delete a comment (admin-gated via `ADMIN_EMAILS`)
- `GET /api/admin/diario/estado` — prueba del diario. Todo `/api/admin/diario/*` usa `requireAdminAal2`: responde 404 sin cuerpo si no hay sesión de admin en `aal2` (o si Supabase falla).

**Manual de Usuario (privado, por invitación):** el contenido vive en el repo privado `serandmoncas/manual-de-usuario` y se lee con la API de GitHub; este sitio solo lo muestra.
- Env vars: `MANUAL_GITHUB_TOKEN` (solo Production; fine-grained, solo lectura sobre ese repo), `ADMIN_EMAILS`, `ADMIN_NAME`. Sin token, la página dice "No disponible…".
- Rutas: `[locale]/(main)/manual-de-usuario/` (portada y `entrar` públicas; `(lector)/` mapa, `n/[slug]`, `r/[recorrido]`, `grafo`), `api/manual/comments`, admin en `[locale]/(main)/admin/manual` y `api/admin/manual/*`. Libs en `src/lib/manual/`.
- Acceso: el proxy exige sesión; cada página de `(lector)` llama a `getManualForReader()`. Nunca usar `getManual()` directo en páginas de lector.
- Regla: **ningún texto del manual en este repo** (los tests usan fixtures inventados).
- La migración `supabase/migrations/008_manual.sql` se aplica a mano en Supabase.
- Para entrar con enlace mágico, la URL de `/auth/callback` debe estar en las redirect URLs de Supabase (ver abajo).

**Portales de clientes (privados, enlace secreto):** `/[locale]/clientes/[proyecto]?k=<clave>&doc=<slug>`. El contenido vive en el repo privado de cada proyecto (`src/lib/clientes/proyectos.ts` mapea el slug al repo); este sitio solo lo muestra.
- El repo define `portal/portal.yml` (`titulo`, `cliente`, `publicado`, `clave` ≥ 20 caracteres, `documentos[]`). Sin `publicado: true` y la clave correcta, la página responde 404; un admin (`ADMIN_EMAILS`) lo ve siempre, como borrador si no está publicado.
- Env var: `CLIENTES_GITHUB_TOKEN` (solo Production; fine-grained, Contents read-only sobre los repos de clientes). Sin token, 404 y un log `[clientes]`.
- `leerPortal()` en `src/lib/clientes/acceso.ts` es la única forma en que una página lee un portal. El markdown se limpia (sin frontmatter, comentarios `<!-- -->` ni el `# título` inicial) y se muestra sin HTML crudo. Metadata: `noindex`, `no-referrer`. Fuera del sitemap.
- Regla: **ningún texto de clientes en este repo** (es público; los tests usan fixtures inventados). `portal.yml` se lee sin caché (publicar, despublicar o cambiar la clave rige de inmediato); los documentos, con caché de 5 min. La analítica de Vercel no recibe la consulta (`?k=`) de estas URLs (`AnaliticaSitio`). En dev, la caché vive en `.next/dev/cache/fetch-cache`.

**Email:** Resend sends from `noreply@sergiomonsalve.com` (domain verified 2026-06-02).

**Content (MDX):** File-based via `gray-matter` + `next-mdx-remote/rsc`. Two content types:
- `content/blog/[locale]/YYYY-MM-DD-slug.mdx` — blog posts (frontmatter: title, date, description, tags)
- `content/recipes/[locale]/YYYY-MM-DD-slug.mdx` — recipes (frontmatter: title, date, description, tags, servings, time, ingredients[])

Lib functions in `src/lib/posts.ts` and `src/lib/recipes.ts`. MDX rendered via `src/components/MDXContent.tsx` which registers the `<Step number={N}>` custom component. Prose styles live in `.mdx-prose` class in `src/app/globals.css`.

**Testing:** Vitest + React Testing Library. Tests co-located in `__tests__/` folders next to the files they test. Mock `next-intl` with `vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))` in component tests. Use `vi.hoisted()` when mock factory closures reference variables in the same module scope.

**Design system:** Tailwind CSS v4 with tokens defined in `src/app/globals.css` under `@theme`. Key tokens: `bg-background` (#0f0f0f), `text-accent` (#00ff88), `bg-surface` (#1a1a1a), `text-text-secondary` (#888), `font-mono` (JetBrains Mono).

## Supabase auth setup (required in dashboard)

Add these redirect URLs at supabase.com → Authentication → URL Configuration:
- `https://www.sergiomonsalve.com/auth/callback**`
- `https://sergiomonsalve.com/auth/callback**`
- `http://localhost:3000/auth/callback**`

El `**` final es obligatorio: sin él Supabase descarta el `?next=…` y el enlace mágico cae en `/es/admin/login?error=auth` (verificado 2026-11-25).
La versión con `www` también: el dominio sin `www` redirige a `www`, y la página `entrar` arma el enlace con `window.location.origin`. Si falta, Supabase manda el enlace a la Site URL y nadie queda con sesión (verificado 2026-11-26).

Los correos de Auth (enlace mágico) salen por **SMTP propio con Resend** (`smtp.resend.com:465`, usuario `resend`, remitente `noreply@sergiomonsalve.com`), configurado en Authentication → Emails → SMTP Settings. El SMTP gratuito de Supabase no entregaba a los invitados (2026-11-26).

## Segundo factor del diario: recuperación

Registrar dos autenticadores (celular y Mac) desde `/admin/diario` → "Registrar otro autenticador". Si se pierden los dos, borrar el factor en Supabase → Authentication → Users → el usuario → MFA factors; el siguiente ingreso pide registrar uno nuevo.

## Diario (DiarIA web, DI-084 y DI-087)

Lee el repo **privado** `serandmoncas/diaria-notas` desde GitHub. Desde DI-087 escribe **solo** el archivo de contactos de un objetivo activo (`Tablero/Objetivos/<nombre> - contactos.md`).
- `DIARIA_GITHUB_TOKEN` (solo Production; fine-grained sobre `diaria-notas`: Contents **read and write**, Metadata read-only, con vencimiento). Sin token el diario dice "Diario no disponible." (las previews no tienen token a propósito).
- `src/lib/diaria/`: **copia generada** del núcleo de DiarIA (`pnpm -C ~/Code/DiarIA copiar-nucleo <este repo>`; `--comprobar` detecta ediciones a mano). No se edita aquí; ESLint la ignora.
- `src/lib/diario/`: `github.ts` (único lugar que lee el token; escribe solo con `guardarArchivo`, autor `DiarIA web` y marca `DiarIA-accion: objetivo`), `tarball.ts` + `memoria.ts` (bóveda en memoria: notas y `Tablero/` con contenido, el resto solo el nombre), `boveda.ts` (`obtenerBoveda`: tarball al arrancar, sha cada ≤10 s, `compare` + blobs para lo cambiado, privacidad cada 10 min), `acceso.ts` (`leerDiario`: **la única forma en que una página lee el diario**; exige aal2 en cada pedido porque los layouts no se re-ejecutan al navegar).
- Páginas en `admin/diario/(protegido)/`: Hoy, `calendario?mes=YYYY-MM`, `nota?n=…`, `objetivo`. "Hoy" es la fecha de Bogotá.
- Privacidad: `npm run guarda` (pre-commit vía `npm run hooks`) revisa las rutas del diario contra la denylist de DiarIA (`~/.config/diaria/denylist.txt`, fuera del repo). Pruebas solo con bóvedas sintéticas.
- CA-1: con el tablero de prueba corriendo, `COMPARAR_CLON=~/Documents/diaria-notas COMPARAR_SPIKE=http://127.0.0.1:4322 npx vitest run scripts/diario/comparar-hoy.test.ts` (imprime solo conteos). Las URLs de notas usan un id opaco (`?n=`), nunca el nombre.
- Objetivo (DI-087): `objetivo.ts` (`objetivosActivos`, `ejecutarAccion`: lee, aplica con el núcleo y guarda con el `sha`; si cambió, relee y repite hasta 3 veces; deshacer usa el historial del archivo) y `POST /api/admin/diario/objetivo` (aal2, mismo `Origin`). El tablero de prueba ya no escribe el objetivo; el espejo de DiarIA guarda copias `(conflicto …)` si choca en `Tablero/`.
