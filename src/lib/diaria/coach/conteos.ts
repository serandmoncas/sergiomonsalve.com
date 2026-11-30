// copiado de DiarIA@685a2f9adc63 — no editar; actualizar con pnpm copiar-nucleo
/** Conteos del coach (DI-101): movidas de una tarea y saltos de una rutina. */
import { diasEntre, sumarDias } from "../tablero/dias";
import type { Historial } from "../tablero/historial";
import type { Rutina } from "../tablero/rutinas";
import type { Evento } from "./tipos";

/** Movidas (o saltos) desde las que el coach confronta. */
export const UMBRAL_CONFRONTAR = 3;

/**
 * Notas seguidas (entre las notas que existen, hasta `dia`) en que la clave
 * aparece abierta, menos 1. 0 si en la última nota está hecha o no aparece.
 */
export function movidas(h: Historial, clave: string, dia: string): number {
  const hist = h.porClave.get(clave);
  if (!hist) return 0;
  const notas = h.dias.filter((d) => d <= dia);
  const aparece = new Set(hist.dias);
  const hechas = new Set(hist.hechas);
  let n = 0;
  for (let i = notas.length - 1; i >= 0; i--) {
    const d = notas[i]!;
    if (!aparece.has(d) || hechas.has(d)) break;
    n++;
  }
  return Math.max(0, n - 1);
}

/** Clave → último día con un toque `hecho` en el registro. */
export function hechasDelRegistro(
  eventos: readonly Evento[],
): Map<string, string> {
  const m = new Map<string, string>();
  for (const e of eventos) {
    if (e.tipo !== "toque" || e.accion !== "hecho") continue;
    if (e.dia > (m.get(e.clave) ?? "")) m.set(e.clave, e.dia);
  }
  return m;
}

/**
 * Veces que una rutina quedó sin hacer: cuenta solo las ocurrencias ya
 * vencidas, estrictamente antes de `dia` (hoy aún no es "quedó sin marcar").
 * 0 si está pausada o no tiene ninguna hecha.
 */
export function saltos(
  r: Rutina,
  hechasRegistro: ReadonlyMap<string, string>,
  dia: string,
): number {
  if (r.pausadaHasta) return 0;
  const a = r.ultimaHecha ?? "";
  const b = hechasRegistro.get(r.clave) ?? "";
  const ultima = a > b ? a : b;
  if (!ultima) return 0; // sin historia que confrontar
  const proxima = sumarDias(ultima, r.cada);
  if (dia <= proxima) return 0;
  return Math.floor((diasEntre(proxima, dia) - 1) / r.cada) + 1;
}
