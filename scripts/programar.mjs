// scripts/programar.mjs — pure: (entrada, anterior, ahora) -> Estado | { error: string }
//
// Writes or clears the maintenance window. It never touches `estado`, `desde` or `revisado`:
// the next sondeo.yml run (at most 5 minutes later) recomputes those from the window it reads
// back from estado.json. This keeps estado.json the window's only home (DD-084 KDD-5).
//
// Mexico City (America/Mexico_City, Central Zone) has used a fixed UTC-6 offset with no DST
// since Mexico's 2022 reform — so "AAAA-MM-DD HH:mm" converts to UTC with a constant offset.

const VENTANA_MAXIMA_MS = 24 * 60 * 60 * 1000;
const PATRON_FECHA_HORA = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/;

/**
 * @typedef {import("./veredicto.mjs").Estado} Estado
 */

/**
 * @param {{ accion: "programar"|"cancelar", inicio?: string, fin?: string, nota?: string|null }} entrada
 * @param {Estado|null} anterior
 * @param {Date} ahora
 * @returns {Estado|{ error: string }}
 */
export function programar(entrada, anterior, ahora) {
  if (!entrada || typeof entrada !== "object") {
    return { error: "entrada inválida: se esperaba un objeto" };
  }

  if (entrada.accion === "cancelar") {
    return { ...baseDe(anterior, ahora), mantenimiento: null };
  }

  if (entrada.accion !== "programar") {
    return { error: `acción desconocida: ${String(entrada.accion)}` };
  }

  const inicioUtc = aUtcDesdeMexico(entrada.inicio);
  if (!inicioUtc) {
    return { error: "inicio inválido: se esperaba \"AAAA-MM-DD HH:mm\" en hora de Ciudad de México" };
  }

  const finUtc = aUtcDesdeMexico(entrada.fin);
  if (!finUtc) {
    return { error: "fin inválido: se esperaba \"AAAA-MM-DD HH:mm\" en hora de Ciudad de México" };
  }

  if (finUtc.getTime() <= inicioUtc.getTime()) {
    return { error: "fin debe ser posterior a inicio" };
  }

  if (inicioUtc.getTime() < ahora.getTime()) {
    return { error: "inicio no puede estar en el pasado" };
  }

  if (finUtc.getTime() - inicioUtc.getTime() > VENTANA_MAXIMA_MS) {
    return { error: "la ventana no puede durar más de 24 horas" };
  }

  const nota = entrada.nota === undefined ? null : entrada.nota;
  if (nota !== null && typeof nota !== "string") {
    return { error: "nota inválida: se esperaba string o null" };
  }

  return {
    ...baseDe(anterior, ahora),
    mantenimiento: { inicio: inicioUtc.toISOString(), fin: finUtc.toISOString(), nota },
  };
}

/**
 * @param {Estado|null} anterior
 * @param {Date} ahora
 * @returns {{ estado: string, desde: string, revisado: string }}
 */
function baseDe(anterior, ahora) {
  return {
    estado: anterior && anterior.estado ? anterior.estado : "arriba",
    desde: anterior && anterior.desde ? anterior.desde : ahora.toISOString(),
    revisado: anterior && anterior.revisado ? anterior.revisado : ahora.toISOString(),
  };
}

/**
 * Parses "AAAA-MM-DD HH:mm" as Mexico City local time (fixed UTC-6) and returns the
 * equivalent UTC Date, or null when the string doesn't match or isn't a valid calendar time.
 * @param {unknown} cadena
 * @returns {Date|null}
 */
function aUtcDesdeMexico(cadena) {
  if (typeof cadena !== "string") return null;
  const coincidencia = PATRON_FECHA_HORA.exec(cadena.trim());
  if (!coincidencia) return null;
  const [, anio, mes, dia, hora, minuto] = coincidencia;
  const iso = `${anio}-${mes}-${dia}T${hora}:${minuto}:00-06:00`;
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return null;
  // Reject calendar overflow that Date silently normalizes (e.g. "2026-02-30").
  const [anioNum, mesNum, diaNum] = [Number(anio), Number(mes), Number(dia)];
  const comprobacion = new Date(`${anio}-${mes}-${dia}T00:00:00Z`);
  if (
    comprobacion.getUTCFullYear() !== anioNum ||
    comprobacion.getUTCMonth() + 1 !== mesNum ||
    comprobacion.getUTCDate() !== diaNum
  ) {
    return null;
  }
  return fecha;
}
