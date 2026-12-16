import assert from "node:assert/strict";
import { test } from "node:test";
import { pagina } from "../scripts/pagina.mjs";

const AHORA = new Date("2026-01-01T13:30:00.000Z");

test("nunca incluye una etiqueta <script>", () => {
  for (const estado of ["arriba", "lento", "caido", "mantenimiento"]) {
    const html = pagina(
      { estado, desde: "2026-01-01T00:00:00.000Z", revisado: "2026-01-01T13:00:00.000Z", mantenimiento: estado === "mantenimiento" ? { inicio: "2026-01-01T00:00:00.000Z", fin: "2026-01-02T00:00:00.000Z", nota: null } : null },
      AHORA,
    );
    assert.ok(!html.toLowerCase().includes("<script"), `no debería haber <script> para ${estado}`);
  }
});

test("lee cada estado en español", () => {
  const casos = [
    ["arriba", "está arriba"],
    ["lento", "está lento"],
    ["caido", "está caído"],
    ["mantenimiento", "en mantenimiento"],
  ];
  for (const [estado, fraseEsperada] of casos) {
    const html = pagina(
      { estado, desde: "2026-01-01T00:00:00.000Z", revisado: "2026-01-01T13:00:00.000Z", mantenimiento: estado === "mantenimiento" ? { inicio: "2026-01-01T00:00:00.000Z", fin: "2026-01-02T00:00:00.000Z", nota: null } : null },
      AHORA,
    );
    assert.ok(html.includes(fraseEsperada), `se esperaba "${fraseEsperada}" en la página de ${estado}`);
  }
});

test("muestra la hora de 'desde' en hora de Ciudad de México, no UTC", () => {
  // 13:12 UTC es 7:12 en Ciudad de México (UTC-6, sin horario de verano desde 2022).
  const html = pagina({ estado: "caido", desde: "2026-01-01T13:12:00.000Z", revisado: "2026-01-01T13:00:00.000Z", mantenimiento: null }, AHORA);
  assert.ok(html.includes("7:12"), `se esperaba la hora 7:12 (Ciudad de México) en: ${html}`);
  assert.ok(!html.includes("13:12"), "no debería mostrar la hora UTC sin convertir");
});

test("revisado hace menos de una hora cuando acaba de revisarse", () => {
  const html = pagina({ estado: "arriba", desde: "2026-01-01T00:00:00.000Z", revisado: "2026-01-01T13:20:00.000Z", mantenimiento: null }, AHORA);
  assert.ok(html.includes("hace menos de una hora"));
});

test("muestra la nota de mantenimiento cuando existe", () => {
  const html = pagina(
    {
      estado: "mantenimiento",
      desde: "2026-01-01T00:00:00.000Z",
      revisado: "2026-01-01T13:20:00.000Z",
      mantenimiento: { inicio: "2026-01-01T00:00:00.000Z", fin: "2026-01-02T00:00:00.000Z", nota: "actualización de base de datos" },
    },
    AHORA,
  );
  assert.ok(html.includes("actualización de base de datos"));
});

test("dice la fecha cuando el estado empezó otro día en Ciudad de México", () => {
  const html = pagina(
    { estado: "arriba", desde: "2026-12-09T18:25:09.000Z", revisado: "2026-12-16T10:41:22.634Z", mantenimiento: null },
    new Date("2026-12-16T10:46:00.000Z"),
  );
  assert.match(html, /arriba desde el 9 de diciembre a las 12:25 \(hora de Ciudad de México\)/);
});

test("el día se cuenta en Ciudad de México, no en UTC: las 20:00 y las 23:00 son el mismo día", () => {
  const html = pagina(
    { estado: "caido", desde: "2026-12-16T02:00:00.000Z", revisado: "2026-12-16T05:00:00.000Z", mantenimiento: null },
    new Date("2026-12-16T05:00:00.000Z"),
  );
  assert.match(html, /caído desde las 20:00 \(hora de Ciudad de México\)/);
});

test("dice la fecha del fin cuando el mantenimiento termina otro día", () => {
  const html = pagina(
    {
      estado: "mantenimiento",
      desde: "2026-12-17T05:00:00.000Z",
      revisado: "2026-12-17T05:01:00.000Z",
      mantenimiento: { inicio: "2026-12-17T05:00:00.000Z", fin: "2026-12-17T08:00:00.000Z", nota: null },
    },
    new Date("2026-12-17T05:01:00.000Z"),
  );
  assert.match(html, /desde las 23:00 \(hora de Ciudad de México\) hasta el 17 de diciembre a las 0?2:00\./);
});
