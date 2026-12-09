// scripts/sondear.mjs — the probe's only I/O: fetch, with a 10 s timeout and one retry
// after 20 s. `fetchImpl` and `esperar` are injected so tests never touch the network or
// the wall clock (Implementation Notes, DD-084 Phase 5).

const TIMEOUT_MS_POR_DEFECTO = 10_000;
const ESPERA_REINTENTO_MS_POR_DEFECTO = 20_000;

/**
 * @typedef {{ ok: boolean, lento: boolean }} Respuesta
 */

/**
 * Probes one URL. Succeeds (`ok: true`) on a 2xx response, or on a 3xx response when
 * `permite3xx` is set — the raíz endpoint may redirect; `/api/salud` may not
 * (DD-084 Interface Design: "arriba when both URLs answer 2xx ... / may also answer 3xx").
 *
 * `lento` is true when the successful answer took 5 s or more on the first try, or when the
 * first try failed and the retry succeeded at all.
 *
 * @param {string} url
 * @param {{
 *   fetchImpl?: typeof fetch,
 *   esperar?: (ms: number) => Promise<void>,
 *   permite3xx?: boolean,
 *   timeoutMs?: number,
 *   esperaReintentoMs?: number,
 *   ahoraMs?: () => number,
 * }} [opciones]
 * @returns {Promise<Respuesta>}
 */
export async function sondear(url, opciones = {}) {
  const {
    fetchImpl = fetch,
    esperar = esperarMs,
    permite3xx = false,
    timeoutMs = TIMEOUT_MS_POR_DEFECTO,
    esperaReintentoMs = ESPERA_REINTENTO_MS_POR_DEFECTO,
    ahoraMs = Date.now,
  } = opciones;

  const primero = await intentar(url, fetchImpl, timeoutMs, permite3xx, ahoraMs);
  if (primero.ok) {
    return { ok: true, lento: primero.ms >= 5000 };
  }

  await esperar(esperaReintentoMs);

  const segundo = await intentar(url, fetchImpl, timeoutMs, permite3xx, ahoraMs);
  if (!segundo.ok) {
    return { ok: false, lento: false };
  }
  // Answered only on the retry: "one or both fail the first try and answer on the retry" → lento.
  return { ok: true, lento: true };
}

/**
 * Probes `objetivo` (the store) and `${objetivo}/api/salud` (the panel's data) concurrently.
 * @param {string} objetivo
 * @param {Parameters<typeof sondear>[1]} [opciones]
 * @returns {Promise<{ raiz: Respuesta, salud: Respuesta }>}
 */
export async function sondearAmbas(objetivo, opciones = {}) {
  const base = objetivo.replace(/\/+$/, "");
  const [raiz, salud] = await Promise.all([
    sondear(`${base}/`, { ...opciones, permite3xx: true }),
    sondear(`${base}/api/salud`, { ...opciones, permite3xx: false }),
  ]);
  return { raiz, salud };
}

/**
 * @param {string} url
 * @param {typeof fetch} fetchImpl
 * @param {number} timeoutMs
 * @param {boolean} permite3xx
 * @param {() => number} ahoraMs
 * @returns {Promise<{ ok: boolean, ms: number }>}
 */
async function intentar(url, fetchImpl, timeoutMs, permite3xx, ahoraMs) {
  const inicio = ahoraMs();
  try {
    const respuesta = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
    const ms = ahoraMs() - inicio;
    const ok = respuesta.ok || (permite3xx && respuesta.status >= 300 && respuesta.status < 400);
    return { ok, ms };
  } catch {
    return { ok: false, ms: ahoraMs() - inicio };
  }
}

/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
function esperarMs(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
