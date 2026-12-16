import assert from "node:assert/strict";
import { test } from "node:test";
import { publicarConReintento } from "../scripts/publicar.mjs";

test("una publicación rechazada se reinicia a origin, relee y recalcula, hasta 3 intentos, y falla visiblemente", async () => {
  let llamadasLeer = 0;
  let llamadasCalcular = 0;
  let llamadasEscribir = 0;
  let llamadasReset = 0;

  const resultado = await publicarConReintento({
    leerAnterior: () => {
      llamadasLeer += 1;
      return { intento: llamadasLeer };
    },
    calcularNuevo: (anterior) => {
      llamadasCalcular += 1;
      return { ...anterior, calculado: true };
    },
    escribirYCommitear: () => {
      llamadasEscribir += 1;
      return { ok: false };
    },
    resetAOrigin: () => {
      llamadasReset += 1;
    },
  });

  assert.deepEqual(resultado, { ok: false, publicado: false, intentos: 3 });
  assert.equal(llamadasLeer, 3, "debe releer el estado en cada intento");
  assert.equal(llamadasCalcular, 3, "debe recalcular en cada intento");
  assert.equal(llamadasEscribir, 3, "debe intentar escribir hasta 3 veces");
  assert.equal(llamadasReset, 2, "sólo reinicia entre intentos, no después del último");
});

test("éxito en el segundo intento reinicia una sola vez", async () => {
  let llamadasEscribir = 0;
  let llamadasReset = 0;

  const resultado = await publicarConReintento({
    leerAnterior: () => ({}),
    calcularNuevo: (anterior) => ({ ...anterior }),
    escribirYCommitear: () => {
      llamadasEscribir += 1;
      return { ok: llamadasEscribir >= 2 };
    },
    resetAOrigin: () => {
      llamadasReset += 1;
    },
  });

  assert.deepEqual(resultado, { ok: true, publicado: true, intentos: 2 });
  assert.equal(llamadasReset, 1);
});

test("éxito en el primer intento no reinicia nunca", async () => {
  let llamadasReset = 0;
  const resultado = await publicarConReintento({
    leerAnterior: () => ({}),
    calcularNuevo: (anterior) => ({ ...anterior }),
    escribirYCommitear: () => ({ ok: true }),
    resetAOrigin: () => {
      llamadasReset += 1;
    },
  });
  assert.deepEqual(resultado, { ok: true, publicado: true, intentos: 1 });
  assert.equal(llamadasReset, 0);
});

test("calcularNuevo devolviendo null significa que no hay nada que escribir", async () => {
  let llamadasEscribir = 0;
  const resultado = await publicarConReintento({
    leerAnterior: () => ({}),
    calcularNuevo: () => null,
    escribirYCommitear: () => {
      llamadasEscribir += 1;
      return { ok: true };
    },
    resetAOrigin: () => {
      throw new Error("no debería llamarse");
    },
  });
  assert.deepEqual(resultado, { ok: true, publicado: false, intentos: 1 });
  assert.equal(llamadasEscribir, 0);
});

test("respeta un maxIntentos distinto de 3", async () => {
  let llamadasEscribir = 0;
  const resultado = await publicarConReintento({
    leerAnterior: () => ({}),
    calcularNuevo: (anterior) => ({ ...anterior }),
    escribirYCommitear: () => {
      llamadasEscribir += 1;
      return { ok: false };
    },
    resetAOrigin: () => {},
    maxIntentos: 1,
  });
  assert.deepEqual(resultado, { ok: false, publicado: false, intentos: 1 });
  assert.equal(llamadasEscribir, 1);
});
