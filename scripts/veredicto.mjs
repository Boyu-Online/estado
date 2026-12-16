// scripts/veredicto.mjs — pure: (respuestas, anterior, ahora) -> Estado
//
// respuestas: { raiz: { ok, lento }, salud: { ok, lento } } — the shape sondear.mjs returns.
// anterior:   the previous Estado read from estado.json, or null on the very first run.
// ahora:      a Date. Injected so tests never depend on the wall clock.
//
// Throws when anterior.mantenimiento is present but malformed, so the run fails visibly
// instead of silently discarding a bad window (Observable outcomes, DD-084 Phase 5).

/**
 * @typedef {"arriba"|"lento"|"caido"|"mantenimiento"} NombreDeEstado
 * @typedef {{ inicio: string, fin: string, nota: string|null }} VentanaDeMantenimiento
 * @typedef {{ estado: NombreDeEstado, desde: string, revisado: string, mantenimiento: VentanaDeMantenimiento|null }} Estado
 */

/**
 * @param {{ raiz: { ok: boolean, lento: boolean }, salud: { ok: boolean, lento: boolean } }} respuestas
 * @param {Estado|null} anterior
 * @param {Date} ahora
 * @returns {Estado}
 */
export function veredicto(respuestas, anterior, ahora) {
  const mantenimiento = validarMantenimiento(anterior ? anterior.mantenimiento : null);
  const estado = mantenimiento && dentroDeVentana(mantenimiento, ahora)
    ? "mantenimiento"
    : calcularEstadoBase(respuestas);

  const estadoAnterior = anterior ? anterior.estado : null;
  const desde = estado === estadoAnterior && anterior && anterior.desde
    ? anterior.desde
    : ahora.toISOString();

  return {
    estado,
    desde,
    revisado: ahora.toISOString(),
    mantenimiento,
  };
}

/**
 * @param {{ raiz: { ok: boolean, lento: boolean }, salud: { ok: boolean, lento: boolean } }} respuestas
 * @returns {"arriba"|"lento"|"caido"}
 */
function calcularEstadoBase(respuestas) {
  const { raiz, salud } = respuestas;
  if (!raiz || !salud) {
    throw new Error("veredicto: respuestas malformadas — faltan raiz o salud");
  }
  if (!raiz.ok || !salud.ok) return "caido";
  if (raiz.lento || salud.lento) return "lento";
  return "arriba";
}

/**
 * @param {VentanaDeMantenimiento} ventana
 * @param {Date} ahora
 * @returns {boolean}
 */
function dentroDeVentana(ventana, ahora) {
  const ms = ahora.getTime();
  return ms >= new Date(ventana.inicio).getTime() && ms < new Date(ventana.fin).getTime();
}

/**
 * Validates the shape written by scripts/programar.mjs. `null` is the only valid "no window"
 * value — anything else that isn't a well-formed window is a malformed read and must throw.
 * @param {unknown} mantenimiento
 * @returns {VentanaDeMantenimiento|null}
 */
function validarMantenimiento(mantenimiento) {
  if (mantenimiento === null || mantenimiento === undefined) return null;
  if (typeof mantenimiento !== "object") {
    throw new Error("veredicto: mantenimiento malformado — no es un objeto ni null");
  }
  const { inicio, fin, nota } = mantenimiento;
  if (typeof inicio !== "string" || Number.isNaN(Date.parse(inicio))) {
    throw new Error("veredicto: mantenimiento malformado — inicio no es una fecha ISO válida");
  }
  if (typeof fin !== "string" || Number.isNaN(Date.parse(fin))) {
    throw new Error("veredicto: mantenimiento malformado — fin no es una fecha ISO válida");
  }
  if (new Date(fin).getTime() <= new Date(inicio).getTime()) {
    throw new Error("veredicto: mantenimiento malformado — fin no es posterior a inicio");
  }
  if (nota !== null && typeof nota !== "string") {
    throw new Error("veredicto: mantenimiento malformado — nota no es string ni null");
  }
  return { inicio, fin, nota: nota === undefined ? null : nota };
}
