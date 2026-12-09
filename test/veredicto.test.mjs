import assert from "node:assert/strict";
import { test } from "node:test";
import { veredicto } from "../scripts/veredicto.mjs";

const OK_RAPIDO = { ok: true, lento: false };
const OK_LENTO = { ok: true, lento: true };
const FALLO = { ok: false, lento: false };

test("arriba: ambas respuestas ok y rápidas", () => {
  const resultado = veredicto({ raiz: OK_RAPIDO, salud: OK_RAPIDO }, null, new Date("2026-01-01T00:00:00Z"));
  assert.equal(resultado.estado, "arriba");
});

test("lento: una respuesta tardó 5s o más en el primer intento", () => {
  const resultado = veredicto({ raiz: OK_LENTO, salud: OK_RAPIDO }, null, new Date("2026-01-01T00:00:00Z"));
  assert.equal(resultado.estado, "lento");
});

test("lento: el reintento — una respuesta sólo contestó al reintentar", () => {
  // sondear.mjs marca `lento: true` cuando la primera contesta rápido pero la otra sólo
  // contesta en el reintento; veredicto no distingue la causa, sólo agrega el flag.
  const resultado = veredicto({ raiz: OK_RAPIDO, salud: OK_LENTO }, null, new Date("2026-01-01T00:00:00Z"));
  assert.equal(resultado.estado, "lento");
});

test("caido: una respuesta falló tras el reintento", () => {
  const resultado = veredicto({ raiz: FALLO, salud: OK_RAPIDO }, null, new Date("2026-01-01T00:00:00Z"));
  assert.equal(resultado.estado, "caido");
});

test("caido: ambas respuestas fallaron", () => {
  const resultado = veredicto({ raiz: FALLO, salud: FALLO }, null, new Date("2026-01-01T00:00:00Z"));
  assert.equal(resultado.estado, "caido");
});

test("desde se mantiene mientras el estado no cambia", () => {
  const anterior = { estado: "arriba", desde: "2026-01-01T00:00:00.000Z", revisado: "2026-01-01T00:00:00.000Z", mantenimiento: null };
  const resultado = veredicto({ raiz: OK_RAPIDO, salud: OK_RAPIDO }, anterior, new Date("2026-01-01T01:00:00Z"));
  assert.equal(resultado.estado, "arriba");
  assert.equal(resultado.desde, anterior.desde);
});

test("desde se mueve cuando el estado cambia", () => {
  const anterior = { estado: "arriba", desde: "2026-01-01T00:00:00.000Z", revisado: "2026-01-01T00:00:00.000Z", mantenimiento: null };
  const ahora = new Date("2026-01-01T01:00:00Z");
  const resultado = veredicto({ raiz: FALLO, salud: FALLO }, anterior, ahora);
  assert.equal(resultado.estado, "caido");
  assert.equal(resultado.desde, ahora.toISOString());
});

test("revisado siempre se actualiza a ahora", () => {
  const anterior = { estado: "arriba", desde: "2026-01-01T00:00:00.000Z", revisado: "2026-01-01T00:00:00.000Z", mantenimiento: null };
  const ahora = new Date("2026-01-01T02:00:00Z");
  const resultado = veredicto({ raiz: OK_RAPIDO, salud: OK_RAPIDO }, anterior, ahora);
  assert.equal(resultado.revisado, ahora.toISOString());
});

test("una ventana publicada da mantenimiento mientras ahora está dentro", () => {
  const ventana = { inicio: "2026-02-01T00:00:00.000Z", fin: "2026-02-01T02:00:00.000Z", nota: null };
  const anterior = { estado: "arriba", desde: "2026-01-01T00:00:00.000Z", revisado: "2026-01-01T00:00:00.000Z", mantenimiento: ventana };

  const antes = veredicto({ raiz: OK_RAPIDO, salud: OK_RAPIDO }, anterior, new Date("2026-01-31T23:59:59Z"));
  assert.equal(antes.estado, "arriba");

  const durante = veredicto({ raiz: OK_RAPIDO, salud: OK_RAPIDO }, anterior, new Date("2026-02-01T01:00:00Z"));
  assert.equal(durante.estado, "mantenimiento");

  const despues = veredicto({ raiz: OK_RAPIDO, salud: OK_RAPIDO }, anterior, new Date("2026-02-01T02:00:01Z"));
  assert.equal(despues.estado, "arriba");
});

test("la ventana sobrevive un ciclo del probe sin cambios, dentro y fuera de ella", () => {
  const ventana = { inicio: "2026-02-01T00:00:00.000Z", fin: "2026-02-01T02:00:00.000Z", nota: "mantenimiento programado" };
  const anterior = { estado: "arriba", desde: "2026-01-01T00:00:00.000Z", revisado: "2026-01-01T00:00:00.000Z", mantenimiento: ventana };

  const fuera = veredicto({ raiz: OK_RAPIDO, salud: OK_RAPIDO }, anterior, new Date("2026-01-31T00:00:00Z"));
  assert.deepEqual(fuera.mantenimiento, ventana);

  const dentro = veredicto({ raiz: OK_RAPIDO, salud: OK_RAPIDO }, anterior, new Date("2026-02-01T01:00:00Z"));
  assert.deepEqual(dentro.mantenimiento, ventana);
});

test("una ventana malformada lanza en vez de dar mantenimiento silenciosamente", () => {
  const anterior = { estado: "arriba", desde: "2026-01-01T00:00:00.000Z", revisado: "2026-01-01T00:00:00.000Z", mantenimiento: { inicio: "no es una fecha", fin: "2026-02-01T02:00:00.000Z", nota: null } };
  assert.throws(() => veredicto({ raiz: OK_RAPIDO, salud: OK_RAPIDO }, anterior, new Date("2026-02-01T01:00:00Z")));
});

test("una ventana con fin antes de inicio también lanza", () => {
  const anterior = { estado: "arriba", desde: "2026-01-01T00:00:00.000Z", revisado: "2026-01-01T00:00:00.000Z", mantenimiento: { inicio: "2026-02-01T02:00:00.000Z", fin: "2026-02-01T00:00:00.000Z", nota: null } };
  assert.throws(() => veredicto({ raiz: OK_RAPIDO, salud: OK_RAPIDO }, anterior, new Date("2026-02-01T01:00:00Z")));
});

test("sin estado anterior (primera corrida) no lanza y usa ahora como desde", () => {
  const ahora = new Date("2026-01-01T00:00:00Z");
  const resultado = veredicto({ raiz: OK_RAPIDO, salud: OK_RAPIDO }, null, ahora);
  assert.equal(resultado.estado, "arriba");
  assert.equal(resultado.desde, ahora.toISOString());
  assert.equal(resultado.mantenimiento, null);
});
