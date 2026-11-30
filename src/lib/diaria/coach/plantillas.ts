// copiado de DiarIA@685a2f9adc63 — no editar; actualizar con pnpm copiar-nucleo
/** Plantillas del coach: su voz en Telegram. Nunca regaña. */

export type ClavePlantilla =
  | "arranque"
  | "item"
  | "objetivo"
  | "mas"
  | "confrontar"
  | "bajon"
  | "cierre"
  | "pregunta";

export type Plantillas = Readonly<Record<ClavePlantilla, readonly string[]>>;

const CLAVES: readonly ClavePlantilla[] = [
  "arranque",
  "item",
  "objetivo",
  "mas",
  "confrontar",
  "bajon",
  "cierre",
  "pregunta",
];

export const PLANTILLAS_BASE: Plantillas = {
  arranque: [
    "Buenas ☀️ Esto es lo que hay para hoy:",
    "Día nuevo, lista corta 🌱 Mira:",
    "Arrancamos. Hoy tocan estas:",
  ],
  item: ["• {tarea}", "▫️ {tarea}", "→ {tarea}"],
  objetivo: ["🎯 {objetivo}: {tarea}", "Para {objetivo}: {tarea} 🎯"],
  mas: ["…y {resto} más", "(+{resto} esperando turno)"],
  confrontar: [
    "{tarea} va por su {n}.º viaje en el tiempo 🕰️\n¿La hacemos, la partimos o la soltamos?",
  ],
  bajon: [
    "Día pesado, se nota 🫶 De estas, con una sola ya cuenta:",
    "Hoy toca ir despacio. ¿Cuál de estas es la más chiquita?",
    "Sin afán 🌿 Escoge una de estas y listo:",
  ],
  // Abren la lista de lo que quedó; detrás van los ítems y la pregunta fija.
  cierre: [
    "Quedó esto del día:",
    "Esto quedó abierto 🌙 Va la lista:",
    "Lo que quedó de hoy:",
  ],
  pregunta: ["¿Qué tendría que ser cierto para hacerlo mañana?"],
};

const PROHIBIDAS = ["deberias", "otra vez no", "fallaste"];

/** Huecos de cada clave: todos obligatorios y ningún otro permitido. */
const HUECOS: Readonly<Record<ClavePlantilla, readonly string[]>> = {
  arranque: [],
  item: ["tarea"],
  objetivo: ["objetivo", "tarea"],
  mas: ["resto"],
  confrontar: ["tarea", "n"],
  bajon: [],
  cierre: [],
  pregunta: [],
};

function huecosValidos(c: ClavePlantilla, v: string): boolean {
  const usados = new Set([...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!));
  const permitidos = HUECOS[c];
  return (
    permitidos.every((h) => usados.has(h)) &&
    [...usados].every((h) => permitidos.includes(h))
  );
}

function normalizar(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function esProhibida(v: string): boolean {
  const n = normalizar(v);
  return PROHIBIDAS.some((p) => n.includes(p));
}

/**
 * Lee un md `## clave` + variantes `- …` (`\n` literal = salto). Rechaza la
 * variante con una palabra prohibida o con huecos que no son los de su clave.
 */
export function leerPlantillas(md: string): {
  plantillas: Plantillas;
  rechazadas: string[];
} {
  const validas = new Map<ClavePlantilla, string[]>();
  const rechazadas: string[] = [];
  let actual: ClavePlantilla | null = null;
  for (const linea of md.split(/\r?\n/)) {
    const h = /^##\s+(\S+)\s*$/.exec(linea);
    if (h) {
      const clave = h[1] as ClavePlantilla;
      actual = CLAVES.includes(clave) ? clave : null;
      continue;
    }
    const v = /^-\s+(.*\S)\s*$/.exec(linea);
    if (!v || actual === null) continue;
    const texto = v[1]!.replaceAll("\\n", "\n");
    if (esProhibida(texto) || !huecosValidos(actual, texto)) {
      rechazadas.push(texto);
      continue;
    }
    const lista = validas.get(actual) ?? [];
    lista.push(texto);
    validas.set(actual, lista);
  }
  const plantillas = Object.fromEntries(
    CLAVES.map((c) => {
      const l = validas.get(c);
      return [c, l && l.length > 0 ? l : PLANTILLAS_BASE[c]];
    }),
  ) as Plantillas;
  return { plantillas, rechazadas };
}

// TextEncoder es estándar (WHATWG) pero no está en los tipos de core (types: []).
const { TextEncoder } = globalThis as unknown as {
  TextEncoder: new () => { encode(texto: string): Uint8Array };
};
const codificador = new TextEncoder();

/** FNV-1a de 32 bits sobre los bytes UTF-8. */
function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (const b of codificador.encode(s)) {
    h ^= b;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Elige la variante `hash(semilla) % n` y rellena los huecos; falta de valor lanza. */
export function rellenar(
  p: Plantillas,
  c: ClavePlantilla,
  valores: Readonly<Record<string, string | number>>,
  semilla: string,
): string {
  const variantes = p[c];
  const v = variantes[fnv1a(semilla) % variantes.length]!;
  return v.replace(/\{(\w+)\}/g, (_, k: string) => {
    if (!Object.hasOwn(valores, k)) {
      throw new Error(`Falta el valor para {${k}} en la plantilla "${c}"`);
    }
    return String(valores[k]);
  });
}
