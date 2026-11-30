// copiado de DiarIA@685a2f9adc63 — no editar; actualizar con pnpm copiar-nucleo
/**
 * Decidir qué dice el coach en cada momento del día (DI-101). Une las piezas
 * puras: ritmo y tope, conteos, texto seguro y plantillas. Devuelve el
 * mensaje que toca o `null` si debe callarse.
 */
import { tareas } from "../tareas";
import { diasEntre, sumarDias } from "../tablero/dias";
import { crearHistorial, type Diarias } from "../tablero/historial";
import { leerObjetivo } from "../tablero/objetivo";
import { clave } from "../tablero/pendientes";
import { rutinasDelArchivo, type Rutina } from "../tablero/rutinas";
import {
  hechasDelRegistro,
  movidas,
  saltos,
  UMBRAL_CONFRONTAR,
} from "./conteos";
import { textoSeguro } from "./privacidad";
import { rellenar, type Plantillas } from "./plantillas";
import { datoDeBoton } from "./registro";
import { modoDeRitmo, puedeEnviar } from "./ritmo";
import type { Accion, Boton, Evento, Mensaje, Momento } from "./tipos";

/** Rutinas que se listan en el arranque; el resto va en "y N más". */
export const MAX_ITEMS = 5;

/** Ítems que trae el bajón, sin línea de "más". */
export const MAX_ITEMS_BAJON = 3;

/** Días en que no se vuelve a confrontar lo que se partió o soltó. */
const RESPIRO = 7;

/** Prioridad de un objetivo sin la propiedad `prioridad`. */
const SIN_PRIORIDAD = 99;

export interface EntradaCoach {
  dia: string;
  diarias: Diarias;
  /** Texto de `Rutinas.md`; `null` si no hay. */
  rutinas: string | null;
  objetivos: readonly { nombre: string; texto: string }[];
  eventos: readonly Evento[];
  plantillas: Plantillas;
  /**
   * Nombres de personas, en minúsculas NFC. Quien llama debe incluir, además
   * del nombre de archivo de cada nota de persona, sus `aliases` del
   * frontmatter y las formas cortas (los nombres de pila que Sergio usa): el
   * texto seguro solo oculta coincidencias exactas como palabra completa.
   */
  personas: ReadonlySet<string>;
}

interface Item {
  clave: string;
  /** Línea ya rellenada con su plantilla. */
  linea: string;
}

const FILA_ITEM: readonly [string, Accion][] = [
  ["✅", "hecho"],
  ["⏭", "saltar"],
];
const FILA_CONFRONTAR: readonly [string, Accion][] = [
  ["✅ Hoy", "hecho"],
  ["✂️ Partir", "partir"],
  ["🗑 Soltar", "soltar"],
];
const FILA_CIERRE: readonly [string, Accion][] = [
  ["✅", "hecho"],
  ["⏭", "saltar"],
  ["✂️", "partir"],
  ["🗑", "soltar"],
];

/** Antepone el número del ítem `i`: `${i + 1}. ` (quien marca la línea lo busca así). */
function numerada(linea: string, i: number): string {
  return `${i + 1}. ${linea}`;
}

/** Botones del ítem `i`; cada etiqueta termina en ` ${i + 1}`. */
function fila(
  etiquetas: readonly [string, Accion][],
  id: string,
  i: number,
): Boton[] {
  return etiquetas.map(([texto, accion]) => ({
    texto: `${texto} ${i + 1}`,
    dato: datoDeBoton(accion, id, i),
  }));
}

/** Propiedad del frontmatter (solo dentro del bloque `---`). */
function propiedad(texto: string, k: string): string | null {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(texto)?.[1] ?? "";
  const v = new RegExp(`^${k}:\\s*"?(.*?)"?\\s*$`, "m").exec(fm)?.[1];
  return v === undefined || v === "" ? null : v;
}

interface Siguiente {
  nombre: string;
  alias: string;
  prioridad: number;
  tarea: string;
}

/** La siguiente acción del objetivo activo de menor prioridad (empate por nombre). */
function siguienteDelObjetivo(
  objetivos: EntradaCoach["objetivos"],
): Siguiente | null {
  const activos: Siguiente[] = [];
  for (const o of objetivos) {
    const leido = leerObjetivo(o.nombre, o.texto);
    if (leido.estado !== "activo" || !leido.siguiente) continue;
    const p = Number(propiedad(o.texto, "prioridad") ?? SIN_PRIORIDAD);
    const alias = propiedad(o.texto, "alias")
      ?.replace(/^\[|\]$/g, "")
      .split(",")[0]
      ?.trim();
    activos.push({
      nombre: o.nombre,
      alias: alias || o.nombre,
      prioridad: Number.isFinite(p) ? p : SIN_PRIORIDAD,
      tarea: leido.siguiente,
    });
  }
  activos.sort(
    (a, b) =>
      a.prioridad - b.prioridad ||
      (a.nombre < b.nombre ? -1 : a.nombre > b.nombre ? 1 : 0),
  );
  return activos[0] ?? null;
}

/** ¿Toca la rutina, contando también el ✅ del registro (CA-10)? */
function toca(
  r: Rutina,
  hechasRegistro: ReadonlyMap<string, string>,
  dia: string,
): boolean {
  if (!r.toca) return false;
  const b = hechasRegistro.get(r.clave);
  return !(b && sumarDias(b, r.cada) > dia);
}

interface Contexto {
  e: EntradaCoach;
  semilla: string;
  rutinas: Rutina[];
  hechasRegistro: Map<string, string>;
  historial: ReturnType<typeof crearHistorial>;
}

function contexto(e: EntradaCoach, momento: Momento): Contexto {
  const historial = crearHistorial(e.diarias);
  return {
    e,
    semilla: e.dia + momento,
    historial,
    hechasRegistro: hechasDelRegistro(e.eventos),
    rutinas:
      e.rutinas === null ? [] : rutinasDelArchivo(e.rutinas, historial, e.dia),
  };
}

function lineaItem(c: Contexto, tarea: string): string {
  return rellenar(c.e.plantillas, "item", { tarea }, c.semilla);
}

interface Confrontacion {
  clave: string;
  tarea: string;
  n: number;
}

/** Claves partidas o soltadas en los últimos `RESPIRO` días (hoy incluido). */
function enRespiro(e: EntradaCoach): Set<string> {
  const s = new Set<string>();
  for (const x of e.eventos) {
    if (x.tipo !== "toque" || (x.accion !== "soltar" && x.accion !== "partir"))
      continue;
    const hace = diasEntre(x.dia, e.dia);
    if (hace >= 0 && hace < RESPIRO) s.add(x.clave);
  }
  return s;
}

/** La confrontación de más veces entre rutinas saltadas y tareas movidas. */
function confrontacion(c: Contexto): Confrontacion | null {
  const { e, historial: h } = c;
  const respiro = enRespiro(e);
  const cands: Confrontacion[] = [];
  for (const r of c.rutinas) {
    const n = saltos(r, c.hechasRegistro, e.dia);
    const tarea = textoSeguro(r.texto, e.personas);
    if (n >= UMBRAL_CONFRONTAR && tarea)
      cands.push({ clave: r.clave, tarea, n });
  }
  const ultimo = h.dias.filter((d) => d <= e.dia).at(-1);
  const nota = ultimo ? e.diarias.get(ultimo) : undefined;
  if (ultimo && nota) {
    for (const t of tareas(nota.texto)) {
      if (t.estado !== " ") continue;
      const linea = nota.texto.slice(t.inicio, t.fin);
      const k = clave(linea);
      if (!k) continue;
      const hechoReg = c.hechasRegistro.get(k);
      if (hechoReg && hechoReg >= ultimo) continue; // ✅ del registro (CA-10)
      const n = movidas(h, k, e.dia);
      const tarea = textoSeguro(linea, e.personas);
      if (n >= UMBRAL_CONFRONTAR && tarea) cands.push({ clave: k, tarea, n });
    }
  }
  const libres = cands.filter((x) => !respiro.has(x.clave));
  libres.sort(
    (a, b) => b.n - a.n || (a.clave < b.clave ? -1 : a.clave > b.clave ? 1 : 0),
  );
  return libres[0] ?? null;
}

function arranque(c: Contexto, id: string, bajo: boolean): Mensaje | null {
  const { e } = c;
  const conf = bajo ? null : confrontacion(c);
  const vistas = new Set<string>(conf ? [conf.clave] : []);
  const items: Item[] = [];

  const rutinas: { clave: string; tarea: string }[] = [];
  for (const r of c.rutinas) {
    if (vistas.has(r.clave) || !toca(r, c.hechasRegistro, e.dia)) continue;
    const tarea = textoSeguro(r.texto, e.personas);
    if (!tarea) continue;
    vistas.add(r.clave);
    rutinas.push({ clave: r.clave, tarea });
  }
  for (const r of rutinas.slice(0, MAX_ITEMS))
    items.push({ clave: r.clave, linea: lineaItem(c, r.tarea) });
  const resto = rutinas.length - Math.min(rutinas.length, MAX_ITEMS);

  const sig = siguienteDelObjetivo(e.objetivos);
  if (sig) {
    const k = clave(sig.tarea);
    const tarea = textoSeguro(sig.tarea, e.personas);
    const objetivo = textoSeguro(sig.alias, e.personas);
    if (k && tarea && objetivo && !vistas.has(k)) {
      vistas.add(k);
      items.push({
        clave: k,
        linea: rellenar(
          e.plantillas,
          "objetivo",
          { objetivo, tarea },
          c.semilla,
        ),
      });
    }
  }

  if (items.length === 0 && !conf) return null;

  const lineas = [rellenar(e.plantillas, "arranque", {}, c.semilla)];
  lineas.push(...items.map((it, i) => numerada(it.linea, i)));
  if (resto > 0)
    lineas.push(rellenar(e.plantillas, "mas", { resto }, c.semilla));
  const claves = items.map((i) => i.clave);
  const botones = items.map((_, i) => fila(FILA_ITEM, id, i));
  const m: Mensaje = { momento: "arranque", texto: "", claves, botones };
  if (conf) {
    lineas.push(
      numerada(
        rellenar(
          e.plantillas,
          "confrontar",
          { tarea: conf.tarea, n: conf.n },
          c.semilla,
        ),
        claves.length,
      ),
    );
    m.confronta = claves.length;
    botones.push(fila(FILA_CONFRONTAR, id, claves.length));
    claves.push(conf.clave);
  }
  m.texto = lineas.join("\n");
  return m;
}

/** Claves de la nota de `dia` marcadas como hechas. */
function hechasHoy(e: EntradaCoach): Set<string> {
  const nota = e.diarias.get(e.dia);
  const s = new Set<string>();
  if (!nota) return s;
  for (const t of tareas(nota.texto))
    if (t.hecha) s.add(clave(nota.texto.slice(t.inicio, t.fin)));
  return s;
}

/** Texto visible de una clave: de las rutinas, el objetivo o las notas. */
function textoDeClave(c: Contexto, k: string): string {
  const r = c.rutinas.find((x) => x.clave === k);
  if (r) return r.texto;
  const sig = siguienteDelObjetivo(c.e.objetivos);
  if (sig && clave(sig.tarea) === k) return sig.tarea;
  return c.historial.porClave.get(k)?.texto ?? k;
}

function seguimiento(
  c: Contexto,
  momento: "bajon" | "cierre",
  id: string,
): Mensaje | null {
  const { e } = c;
  const deHoy = e.eventos.filter(
    (x) => x.tipo === "enviado" && x.momento === "arranque" && x.dia === e.dia,
  );
  if (deHoy.length === 0) return null;
  const tocadas = new Set(
    e.eventos.flatMap((x) =>
      x.tipo === "toque" && x.dia === e.dia ? [x.clave] : [],
    ),
  );
  const hechas = hechasHoy(e);
  // Las confrontadas en el arranque de hoy: nunca llevan ⏭.
  const confrontadas = new Set<string>();
  for (const x of deHoy)
    if (x.tipo === "enviado" && x.confronta !== undefined) {
      const k = x.claves[x.confronta];
      if (k !== undefined) confrontadas.add(k);
    }
  let pendientes: { clave: string; tarea: string; conf: boolean }[] = [];
  const vistas = new Set<string>();
  for (const x of deHoy) {
    if (x.tipo !== "enviado") continue;
    for (const k of x.claves) {
      if (vistas.has(k) || tocadas.has(k) || hechas.has(k)) continue;
      vistas.add(k);
      const tarea = textoSeguro(textoDeClave(c, k), e.personas);
      if (tarea)
        pendientes.push({ clave: k, tarea, conf: confrontadas.has(k) });
    }
  }
  if (pendientes.length === 0) return null;
  if (momento === "bajon")
    pendientes = [
      ...pendientes.filter((p) => p.conf),
      ...pendientes.filter((p) => !p.conf),
    ].slice(0, MAX_ITEMS_BAJON);

  const normal = momento === "cierre" ? FILA_CIERRE : FILA_ITEM;
  const lineas = [
    rellenar(e.plantillas, momento, {}, c.semilla),
    ...pendientes.map((p, i) => numerada(lineaItem(c, p.tarea), i)),
  ];
  if (momento === "cierre")
    lineas.push(rellenar(e.plantillas, "pregunta", {}, c.semilla));
  const m: Mensaje = {
    momento,
    texto: lineas.join("\n"),
    claves: pendientes.map((p) => p.clave),
    botones: pendientes.map((p, i) =>
      fila(p.conf ? FILA_CONFRONTAR : normal, id, i),
    ),
  };
  const iConf = pendientes.findIndex((p) => p.conf);
  if (iConf >= 0) m.confronta = iConf;
  return m;
}

/**
 * El mensaje que el coach envía en `momento`, o `null` si se calla.
 * `id` identifica el mensaje en los datos de sus botones (corto, sin ':').
 */
export function decidir(
  e: EntradaCoach,
  momento: Momento,
  id: string,
): Mensaje | null {
  if (!puedeEnviar(e.eventos, e.dia)) return null;
  const bajo = modoDeRitmo(e.eventos) === "bajo";
  const c = contexto(e, momento);
  if (momento === "arranque") return arranque(c, id, bajo);
  if (bajo) return null; // en ritmo bajo solo llega el arranque (CA-7)
  return seguimiento(c, momento, id);
}
