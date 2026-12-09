// scripts/publicar.mjs — the push-retry orchestration, pure in its control flow: every
// side effect (reading the previous state, deciding what to write, committing and pushing,
// resetting to origin) is injected, so this module is tested with fakes and no real git
// process (Observable outcomes, DD-084 Phase 5: "a rejected push resets to origin/main,
// re-reads estado.json, recomputes its change and commits again, up to three times, then
// fails the run visibly").

const MAX_INTENTOS_POR_DEFECTO = 3;

/**
 * @template Anterior, Nuevo
 * @param {{
 *   leerAnterior: () => Promise<Anterior>|Anterior,
 *   calcularNuevo: (anterior: Anterior) => Nuevo|null,
 *   escribirYCommitear: (nuevo: Nuevo) => Promise<{ ok: boolean }>,
 *   resetAOrigin: () => Promise<void>|void,
 *   maxIntentos?: number,
 * }} opciones
 * @returns {Promise<{ ok: boolean, publicado: boolean, intentos: number }>}
 */
export async function publicarConReintento({
  leerAnterior,
  calcularNuevo,
  escribirYCommitear,
  resetAOrigin,
  maxIntentos = MAX_INTENTOS_POR_DEFECTO,
}) {
  let intento = 0;

  while (intento < maxIntentos) {
    intento += 1;

    const anterior = await leerAnterior();
    const nuevo = calcularNuevo(anterior);

    if (nuevo === null) {
      return { ok: true, publicado: false, intentos: intento };
    }

    const resultado = await escribirYCommitear(nuevo);
    if (resultado.ok) {
      return { ok: true, publicado: true, intentos: intento };
    }

    if (intento < maxIntentos) {
      await resetAOrigin();
    }
  }

  return { ok: false, publicado: false, intentos: maxIntentos };
}
