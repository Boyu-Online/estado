import assert from "node:assert/strict";
import { test } from "node:test";
import { debeActualizarLatido, debeEscribirEstado } from "../scripts/plan-de-publicacion.mjs";

test("debeEscribirEstado: siempre true en la primera corrida (sin anterior)", () => {
  assert.equal(debeEscribirEstado({ estado: "arriba" }, null, new Date()), true);
});

test("debeEscribirEstado: true cuando el estado cambió", () => {
  const anterior = { estado: "arriba", revisado: new Date().toISOString() };
  assert.equal(debeEscribirEstado({ estado: "caido" }, anterior, new Date()), true);
});

test("debeEscribirEstado: false si no cambió y revisado es reciente", () => {
  const ahora = new Date("2026-01-01T01:00:00Z");
  const anterior = { estado: "arriba", revisado: "2026-01-01T00:30:00.000Z" };
  assert.equal(debeEscribirEstado({ estado: "arriba" }, anterior, ahora), false);
});

test("debeEscribirEstado: true si no cambió pero revisado tiene una hora o más", () => {
  const ahora = new Date("2026-01-01T01:30:00Z");
  const anterior = { estado: "arriba", revisado: "2026-01-01T00:30:00.000Z" };
  assert.equal(debeEscribirEstado({ estado: "arriba" }, anterior, ahora), true);
});

test("debeActualizarLatido: true cuando nunca ha habido un latido", () => {
  assert.equal(debeActualizarLatido(null, new Date()), true);
});

test("debeActualizarLatido: false antes de una semana", () => {
  const ahora = new Date("2026-01-08T00:00:00Z");
  assert.equal(debeActualizarLatido("2026-01-02T00:00:00.000Z", ahora), false);
});

test("debeActualizarLatido: true a partir de una semana", () => {
  const ahora = new Date("2026-01-08T00:00:01Z");
  assert.equal(debeActualizarLatido("2026-01-01T00:00:00.000Z", ahora), true);
});
