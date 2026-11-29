// copiado de DiarIA@685a2f9adc63 — no editar; actualizar con pnpm copiar-nucleo
/** Ritmo y tope diario de mensajes del coach. */

import type { Evento } from "./tipos";

export const TOPE = { normal: 3, bajo: 1 } as const;

/**
 * "bajo" si hay al menos 2 enviados y ningún toque aparece después del
 * penúltimo enviado (orden del registro); si no, "normal".
 */
export function modoDeRitmo(eventos: readonly Evento[]): "normal" | "bajo" {
  const posiciones: number[] = [];
  eventos.forEach((e, i) => {
    if (e.tipo === "enviado") posiciones.push(i);
  });
  if (posiciones.length < 2) return "normal";
  const penultimo = posiciones[posiciones.length - 2] as number;
  const hayToque = eventos.slice(penultimo + 1).some((e) => e.tipo === "toque");
  return hayToque ? "normal" : "bajo";
}

/** ¿Queda cupo para enviar otro mensaje en `dia`? */
export function puedeEnviar(eventos: readonly Evento[], dia: string): boolean {
  const hoy = eventos.filter((e) => e.tipo === "enviado" && e.dia === dia);
  return hoy.length < TOPE[modoDeRitmo(eventos)];
}
