// scripts/plan-de-publicacion.mjs — pure: decides whether a probe run needs to write and
// commit anything at all. Most 5-minute runs change nothing on disk (DD-084 KDD-5: "The
// workflow commits estado.json when estado changes and once an hour to refresh revisado").
// The weekly heartbeat (latido.txt) rides on the same decision so a run that already has a
// reason to commit also refreshes it, instead of opening a second commit.

const UNA_HORA_MS = 60 * 60 * 1000;
const UNA_SEMANA_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * @param {import("./veredicto.mjs").Estado} propuesto
 * @param {import("./veredicto.mjs").Estado|null} anterior
 * @param {Date} ahora
 * @returns {boolean}
 */
export function debeEscribirEstado(propuesto, anterior, ahora) {
  if (!anterior) return true;
  if (propuesto.estado !== anterior.estado) return true;
  const revisadoAnteriorMs = anterior.revisado ? new Date(anterior.revisado).getTime() : 0;
  return ahora.getTime() - revisadoAnteriorMs >= UNA_HORA_MS;
}

/**
 * @param {string|null} latidoAnteriorIso
 * @param {Date} ahora
 * @returns {boolean}
 */
export function debeActualizarLatido(latidoAnteriorIso, ahora) {
  if (!latidoAnteriorIso) return true;
  const ms = ahora.getTime() - new Date(latidoAnteriorIso).getTime();
  return Number.isNaN(ms) || ms >= UNA_SEMANA_MS;
}
