// copiado de DiarIA@685a2f9adc63 — no editar; actualizar con pnpm copiar-nucleo
/** Registro del coach en JSONL y datos de botón (≤ 64 bytes, límite de Telegram). */

import type { Accion, Evento, Momento } from "./tipos";

const MOMENTOS: readonly string[] = ["arranque", "bajon", "cierre"];
const LETRA_DE_ACCION: Record<Accion, string> = {
  hecho: "h",
  saltar: "s",
  partir: "p",
  soltar: "o",
};
const ACCION_DE_LETRA: ReadonlyMap<string, Accion> = new Map<string, Accion>([
  ["h", "hecho"],
  ["s", "saltar"],
  ["p", "partir"],
  ["o", "soltar"],
]);

function esTexto(v: unknown): v is string {
  return typeof v === "string";
}

function esIndice(v: unknown): v is number {
  return typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
}

function comoEvento(v: unknown): Evento | null {
  if (typeof v !== "object" || v === null) return null;
  const o = v as Record<string, unknown>;
  if (!esTexto(o.dia) || !esTexto(o.id)) return null;
  if (o.tipo === "enviado") {
    if (!esTexto(o.momento) || !MOMENTOS.includes(o.momento)) return null;
    if (!Array.isArray(o.claves) || !o.claves.every(esTexto)) return null;
    const e: Evento = {
      tipo: "enviado",
      dia: o.dia,
      momento: o.momento as Momento,
      id: o.id,
      claves: o.claves,
    };
    if ("confronta" in o) {
      const c = o.confronta;
      if (!esIndice(c) || c >= o.claves.length) return null;
      e.confronta = c;
    }
    return e;
  }
  if (o.tipo === "toque") {
    if (!esTexto(o.clave) || !esTexto(o.accion)) return null;
    if (![...ACCION_DE_LETRA.values()].includes(o.accion as Accion))
      return null;
    return {
      tipo: "toque",
      dia: o.dia,
      id: o.id,
      clave: o.clave,
      accion: o.accion as Accion,
    };
  }
  return null;
}

/** Lee un JSONL; las líneas vacías se ignoran y las rotas se cuentan. */
export function leerRegistro(texto: string): {
  eventos: Evento[];
  invalidas: number;
} {
  const eventos: Evento[] = [];
  let invalidas = 0;
  for (const linea of texto.split("\n")) {
    if (linea.trim() === "") continue;
    let valor: unknown;
    try {
      valor = JSON.parse(linea);
    } catch {
      invalidas++;
      continue;
    }
    const e = comoEvento(valor);
    if (e) eventos.push(e);
    else invalidas++;
  }
  return { eventos, invalidas };
}

/** Una línea JSONL; `confronta` solo se escribe si está definido. */
export function lineaDeEvento(e: Evento): string {
  const { confronta, ...resto } = e as Evento & { confronta?: number };
  const salida = confronta === undefined ? resto : { ...resto, confronta };
  return JSON.stringify(salida) + "\n";
}

/** Bytes del límite de `callback_data` de Telegram. */
const MAX_BYTES_DATO = 64;

// TextEncoder es estándar (WHATWG) pero no está en los tipos de core (types: []).
const { TextEncoder } = globalThis as unknown as {
  TextEncoder: new () => { encode(texto: string): Uint8Array };
};
const codificador = new TextEncoder();

/** `id` es una cadena corta opaca, sin ':'. Lanza si no cabe en 64 bytes. */
export function datoDeBoton(accion: Accion, id: string, i: number): string {
  if (id === "" || id.includes(":"))
    throw new Error("El id del botón no puede ser vacío ni llevar ':'");
  if (!esIndice(i)) throw new Error("El índice del botón no es válido");
  const dato = `${LETRA_DE_ACCION[accion]}:${id}:${i}`;
  if (codificador.encode(dato).length > MAX_BYTES_DATO)
    throw new Error(`El dato del botón pasa de ${MAX_BYTES_DATO} bytes`);
  return dato;
}

export function leerDato(
  dato: string,
): { accion: Accion; id: string; i: number } | null {
  const partes = dato.split(":");
  if (partes.length !== 3) return null;
  const [letra, id, idx] = partes as [string, string, string];
  const accion = ACCION_DE_LETRA.get(letra);
  if (!accion || id === "" || !/^\d+$/.test(idx)) return null;
  const i = Number(idx);
  if (!Number.isSafeInteger(i)) return null;
  return { accion, id, i };
}
