// copiado de DiarIA@685a2f9adc63 — no editar; actualizar con pnpm copiar-nucleo
/** Tipos del coach: mensajes que se envían y eventos que se registran. */

export type Momento = "arranque" | "bajon" | "cierre";

export type Accion = "hecho" | "saltar" | "partir" | "soltar";

export type Evento =
  | {
      tipo: "enviado";
      dia: string;
      momento: Momento;
      id: string;
      claves: string[];
      /** Índice en `claves` de la tarea confrontada en este mensaje, si hubo. */
      confronta?: number;
    }
  | { tipo: "toque"; dia: string; id: string; clave: string; accion: Accion };

export interface Boton {
  texto: string;
  dato: string;
}

export interface Mensaje {
  momento: Momento;
  texto: string;
  claves: string[];
  botones: Boton[][];
  /**
   * Índice en `claves` de la confrontación, si la hay. DI-102 lo guarda en el
   * evento `enviado` para que el bajón y el cierre la reconozcan.
   */
  confronta?: number;
}
