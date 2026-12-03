import { z } from 'zod'
import { normalizeWhatsapp } from '@/lib/curso-ia/schema'
import { LINK, LINK_MESSAGE } from '@/lib/mapa/schema'
import { NIVELES } from './grupos'

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(value => !LINK.test(value), { message: LINK_MESSAGE })

export const inscripcionGrupoSchema = z.object({
  name: text(80).pipe(z.string().min(1)),
  email: z.string().trim().toLowerCase().email().max(254),
  whatsapp: z
    .string()
    .max(30)
    .transform((value, ctx) => {
      const normalized = normalizeWhatsapp(value)
      if (!normalized) {
        ctx.addIssue({ code: 'custom', message: 'invalid_whatsapp' })
        return z.NEVER
      }
      return normalized
    }),
  group: z.enum(NIVELES),
  goal: text(500).pipe(z.string().min(1)),
  project: text(300).optional().default(''),
  privacy: z.literal(true),
  newsletter: z.boolean().optional().default(false)
})

export type InscripcionGrupo = z.infer<typeof inscripcionGrupoSchema>
