import assert from "node:assert/strict";
import { test } from "node:test";
import { sondear, sondearAmbas } from "../scripts/sondear.mjs";

function respuestaFalsa(status) {
  return { ok: status >= 200 && status < 300, status };
}

test("ok y rápido en el primer intento: no espera ni reintenta", async () => {
  let llamadasFetch = 0;
  let llamadasEsperar = 0;
  const resultado = await sondear("https://x.test/", {
    fetchImpl: async () => {
      llamadasFetch += 1;
      return respuestaFalsa(200);
    },
    esperar: async () => {
      llamadasEsperar += 1;
    },
    ahoraMs: (() => {
      let t = 0;
      return () => {
        t += 100; // 100ms de "duración" simulada
        return t;
      };
    })(),
  });
  assert.deepEqual(resultado, { ok: true, lento: false });
  assert.equal(llamadasFetch, 1);
  assert.equal(llamadasEsperar, 0);
});

test("lento cuando la respuesta tarda 5s o más en el primer intento", async () => {
  const reloj = (() => {
    let llamadas = 0;
    return () => {
      llamadas += 1;
      return llamadas === 1 ? 0 : 6000; // inicio=0, fin=6000ms
    };
  })();
  const resultado = await sondear("https://x.test/", {
    fetchImpl: async () => respuestaFalsa(200),
    esperar: async () => {
      throw new Error("no debería esperar si el primer intento fue ok");
    },
    ahoraMs: reloj,
  });
  assert.deepEqual(resultado, { ok: true, lento: true });
});

test("3xx cuenta como ok sólo cuando permite3xx está activo", async () => {
  const conPermiso = await sondear("https://x.test/", {
    fetchImpl: async () => respuestaFalsa(302),
    permite3xx: true,
    ahoraMs: () => 0,
  });
  assert.equal(conPermiso.ok, true);

  const sinPermiso = await sondear("https://x.test/api/salud", {
    fetchImpl: async () => respuestaFalsa(302),
    permite3xx: false,
    esperar: async () => {},
    ahoraMs: () => 0,
  });
  assert.equal(sinPermiso.ok, false);
});

test("si el primer intento falla, espera y reintenta; si el reintento responde, es lento", async () => {
  let llamadasFetch = 0;
  let esperaSolicitadaMs = null;
  const resultado = await sondear("https://x.test/", {
    fetchImpl: async () => {
      llamadasFetch += 1;
      if (llamadasFetch === 1) throw new Error("falla de red");
      return respuestaFalsa(200);
    },
    esperar: async (ms) => {
      esperaSolicitadaMs = ms;
    },
    ahoraMs: () => 0,
  });
  assert.deepEqual(resultado, { ok: true, lento: true });
  assert.equal(llamadasFetch, 2);
  assert.equal(esperaSolicitadaMs, 20_000);
});

test("caído cuando falla el primer intento y también el reintento", async () => {
  const resultado = await sondear("https://x.test/", {
    fetchImpl: async () => {
      throw new Error("falla de red");
    },
    esperar: async () => {},
    ahoraMs: () => 0,
  });
  assert.deepEqual(resultado, { ok: false, lento: false });
});

test("sondearAmbas prueba raíz con permite3xx y /api/salud sin él", async () => {
  const urlsConsultadas = [];
  const resultado = await sondearAmbas("https://x.test", {
    fetchImpl: async (url) => {
      urlsConsultadas.push(url);
      return url.endsWith("/api/salud") ? respuestaFalsa(200) : respuestaFalsa(302);
    },
    esperar: async () => {},
    ahoraMs: () => 0,
  });
  assert.deepEqual(resultado, { raiz: { ok: true, lento: false }, salud: { ok: true, lento: false } });
  assert.ok(urlsConsultadas.includes("https://x.test/"));
  assert.ok(urlsConsultadas.includes("https://x.test/api/salud"));
});
