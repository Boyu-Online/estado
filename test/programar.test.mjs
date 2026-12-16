import assert from "node:assert/strict";
import { test } from "node:test";
import { programar } from "../scripts/programar.mjs";

const ANTERIOR = { estado: "arriba", desde: "2026-01-01T00:00:00.000Z", revisado: "2026-01-01T00:00:00.000Z", mantenimiento: null };
const AHORA = new Date("2025-12-31T00:00:00Z");

test("convierte hora de Ciudad de México a UTC, incluso cruzando al día siguiente en UTC", () => {
  const resultado = programar(
    { accion: "programar", inicio: "2026-01-01 20:00", fin: "2026-01-02 02:00", nota: null },
    ANTERIOR,
    AHORA,
  );
  assert.ok(!("error" in resultado), `se esperaba éxito, se obtuvo: ${JSON.stringify(resultado)}`);
  // 2026-01-01 20:00 en Ciudad de México (UTC-6) es 2026-01-02 02:00 UTC — el día cambia en UTC
  // aunque el cierre de la ventana sea el mismo día local.
  assert.equal(resultado.mantenimiento.inicio, "2026-01-02T02:00:00.000Z");
  assert.equal(resultado.mantenimiento.fin, "2026-01-02T08:00:00.000Z");
});

test("fin antes de inicio da error", () => {
  const resultado = programar(
    { accion: "programar", inicio: "2026-01-01 20:00", fin: "2026-01-01 10:00", nota: null },
    ANTERIOR,
    AHORA,
  );
  assert.ok("error" in resultado);
});

test("un inicio en el pasado da error", () => {
  const ahoraTarde = new Date("2026-06-01T00:00:00Z");
  const resultado = programar(
    { accion: "programar", inicio: "2026-01-01 20:00", fin: "2026-01-02 02:00", nota: null },
    ANTERIOR,
    ahoraTarde,
  );
  assert.ok("error" in resultado);
});

test("una ventana de más de 24 horas da error", () => {
  const resultado = programar(
    { accion: "programar", inicio: "2026-01-01 00:00", fin: "2026-01-02 01:00", nota: null },
    ANTERIOR,
    AHORA,
  );
  assert.ok("error" in resultado);
});

test("cancelar limpia la ventana y conserva estado/desde/revisado", () => {
  const anteriorConVentana = {
    estado: "mantenimiento",
    desde: "2026-01-01T00:00:00.000Z",
    revisado: "2026-01-01T00:00:00.000Z",
    mantenimiento: { inicio: "2026-01-02T02:00:00.000Z", fin: "2026-01-02T08:00:00.000Z", nota: null },
  };
  const resultado = programar({ accion: "cancelar" }, anteriorConVentana, AHORA);
  assert.ok(!("error" in resultado));
  assert.equal(resultado.mantenimiento, null);
  assert.equal(resultado.estado, anteriorConVentana.estado);
  assert.equal(resultado.desde, anteriorConVentana.desde);
  assert.equal(resultado.revisado, anteriorConVentana.revisado);
});

test("un formato de fecha inválido da error en vez de lanzar", () => {
  const resultado = programar(
    { accion: "programar", inicio: "mañana a las 8", fin: "2026-01-02 02:00", nota: null },
    ANTERIOR,
    AHORA,
  );
  assert.ok("error" in resultado);
});

test("una fecha de calendario imposible da error", () => {
  const resultado = programar(
    { accion: "programar", inicio: "2026-02-30 20:00", fin: "2026-03-01 02:00", nota: null },
    ANTERIOR,
    AHORA,
  );
  assert.ok("error" in resultado);
});

test("una acción desconocida da error", () => {
  const resultado = programar({ accion: "borrar" }, ANTERIOR, AHORA);
  assert.ok("error" in resultado);
});

test("programar conserva una nota y deja pasar null", () => {
  const conNota = programar(
    { accion: "programar", inicio: "2026-01-01 20:00", fin: "2026-01-02 02:00", nota: "mantenimiento de rutina" },
    ANTERIOR,
    AHORA,
  );
  assert.equal(conNota.mantenimiento.nota, "mantenimiento de rutina");

  const sinNota = programar(
    { accion: "programar", inicio: "2026-01-01 20:00", fin: "2026-01-02 02:00", nota: null },
    ANTERIOR,
    AHORA,
  );
  assert.equal(sinNota.mantenimiento.nota, null);
});
