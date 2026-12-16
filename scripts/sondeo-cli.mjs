#!/usr/bin/env node
// scripts/sondeo-cli.mjs — entry point for .github/workflows/sondeo.yml.
//
// Env vars:
//   OBJETIVO  — URL to probe. Defaults to https://boyu.online. The workflow_dispatch
//               `objetivo` input overrides it for a test run (Acceptance Criteria, Capstone).
//   PUBLICAR  — "false" skips writing, committing and pushing entirely; the verdict is still
//               printed. Defaults to "true" (the scheduled run always publishes).
//
// Always prints the computed estado to stdout, so a local or dispatched run can be read from
// the log without inspecting any file (Capstone: "prints «caido»").

import { appendFileSync } from "node:fs";
import { sondearAmbas } from "./sondear.mjs";
import { veredicto } from "./veredicto.mjs";
import { pagina } from "./pagina.mjs";
import { publicarConReintento } from "./publicar.mjs";
import { debeActualizarLatido, debeEscribirEstado } from "./plan-de-publicacion.mjs";
import { leerEstado, leerLatido, escribirCommitearYPushear, reiniciarAOrigin } from "./git-io.mjs";

export async function main() {
  const objetivo = (process.env.OBJETIVO ?? "https://boyu.online").trim();
  const publicar = (process.env.PUBLICAR ?? "true").trim().toLowerCase() !== "false";

  const anteriorInicial = leerEstado();
  const respuestas = await sondearAmbas(objetivo);
  const ahora = new Date();
  const candidato = veredicto(respuestas, anteriorInicial, ahora);

  console.log(candidato.estado);

  if (!publicar) {
    escribirSalidaGithub({ cambio: "false" });
    return;
  }

  const resultado = await publicarConReintento({
    leerAnterior: () => leerEstado(),
    calcularNuevo: (anterior) => {
      const propuesto = veredicto(respuestas, anterior, new Date());
      const latidoAnterior = leerLatido();
      const actualizarLatido = debeActualizarLatido(latidoAnterior, new Date());
      if (!debeEscribirEstado(propuesto, anterior, new Date()) && !actualizarLatido) {
        return null;
      }
      return {
        estado: propuesto,
        pagina,
        latidoIso: actualizarLatido ? new Date().toISOString() : null,
        mensaje: `estado: ${propuesto.estado}`,
      };
    },
    escribirYCommitear: (plan) => escribirCommitearYPushear(plan),
    resetAOrigin: () => reiniciarAOrigin(),
  });

  escribirSalidaGithub({ cambio: resultado.publicado ? "true" : "false" });

  if (!resultado.ok) {
    console.error(`sondeo-cli: no se pudo publicar el estado tras ${resultado.intentos} intentos`);
    process.exitCode = 1;
  }
}

/**
 * @param {Record<string, string>} pares
 */
function escribirSalidaGithub(pares) {
  const archivo = process.env.GITHUB_OUTPUT;
  if (!archivo) return;
  for (const [clave, valor] of Object.entries(pares)) {
    appendFileSync(archivo, `${clave}=${valor}\n`, "utf8");
  }
}

const esEjecucionDirecta = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (esEjecucionDirecta) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
