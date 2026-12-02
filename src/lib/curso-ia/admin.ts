import { COHORTE } from './cohorte'
import type { Registration } from './registrations'

export type Resumen = { confirmed: number; waitlist: number; cancelled: number; left: number }

export function resumen(rows: Registration[]): Resumen {
  const contar = (s: Registration['status']) => rows.filter(r => r.status === s).length
  const confirmed = contar('confirmed')
  return { confirmed, waitlist: contar('waitlist'), cancelled: contar('cancelled'), left: Math.max(0, COHORTE.capacity - confirmed) }
}

// Texto para pegar en WhatsApp o en una hoja: "Nombre: +57…", un confirmado por línea.
export function listaWhatsapp(rows: Registration[]): string {
  return rows
    .filter(r => r.status === 'confirmed')
    .map(r => `${r.name}: ${r.whatsapp}`)
    .join('\n')
}

// Enlace wa.me: solo dígitos, con el indicativo que ya trae el número guardado.
export function enlaceWhatsapp(numero: string): string {
  return `https://wa.me/${numero.replace(/\D/g, '')}`
}
