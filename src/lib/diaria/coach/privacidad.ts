// copiado de DiarIA@685a2f9adc63 — no editar; actualizar con pnpm copiar-nucleo
/**
 * Texto seguro para Telegram (DI-101): de una línea de pendiente deja solo
 * lo que puede salir de la bóveda. Ningún nombre de persona ni alias de una
 * persona llega al mensaje.
 */
import { cuerpo } from "../tablero/pendientes";

export const MAX_LARGO = 60;

const CONTACTO = "un contacto";

// Igual que `clave` en tablero/pendientes.ts, pero sin pasar a minúsculas.
const RUIDO: readonly RegExp[] = [
  /[📅⏳🛫✅➕❌]\s*\d{4}-\d{2}-\d{2}/gu,
  /\d{4}-\d{2}-\d{2}/g,
  /🔁[^📅⏳🛫✅➕❌#]*/gu,
  /#rutina\/\S+/g,
  /[🌙⏫🔼🔽⏬]/gu,
];
const BLOQUE = /\s\^[a-z0-9-]+$/;
const ENLACE = /!?\[\[([^[\]|]*)(?:\|([^[\]]*))?\]\]/g;

function nombreBase(destino: string): string {
  const sinSeccion = destino.split("#")[0] ?? "";
  const ultimo = (sinSeccion.split("/").pop() ?? "").trim();
  return ultimo.replace(/\.md$/i, "");
}

/** `personas`: nombres ya en minúsculas NFC. */
export function textoSeguro(
  linea: string,
  personas: ReadonlySet<string>,
): string {
  let t = cuerpo(linea);
  for (const r of RUIDO) t = t.replace(r, "");
  t = t.replace(/\s+/g, " ").trim().replace(BLOQUE, "");
  const esPersona = (n: string) =>
    personas.has(n.normalize("NFC").toLowerCase());
  const resolver = (_todo: string, destino: string, alias?: string) => {
    const base = nombreBase(destino);
    const a = alias?.trim();
    if (esPersona(base) || (a && esPersona(a))) return CONTACTO;
    return a ? a : base;
  };
  // Repite hasta que no cambie: así los enlaces anidados también se resuelven.
  for (let previo = ""; previo !== t;) {
    previo = t;
    t = t.replace(ENLACE, resolver);
  }
  // Falla cerrado: un `[[` que quedó sin cerrar se corta con todo lo que sigue.
  const abierto = t.indexOf("[[");
  if (abierto >= 0) t = t.slice(0, abierto);
  // Nombres sueltos de personas, como palabra completa. El más largo primero
  // (en code points): si no, "ana" taparía solo el comienzo de "ana maría".
  t = t.normalize("NFC");
  const nombres = [...personas]
    .map((n) => n.normalize("NFC"))
    .filter((n) => n.trim() !== "")
    .sort(
      (a, b) => [...b].length - [...a].length || (a < b ? -1 : a > b ? 1 : 0),
    );
  for (const nombre of nombres) {
    const patron = nombre.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    t = t.replace(
      new RegExp(`(?<![\\p{L}\\p{N}])${patron}(?![\\p{L}\\p{N}])`, "giu"),
      CONTACTO,
    );
  }
  t = t.replace(/\s+/g, " ").trim();
  const letras = [...t];
  if (letras.length <= MAX_LARGO) return t;
  return letras.slice(0, MAX_LARGO - 1).join("") + "…";
}
