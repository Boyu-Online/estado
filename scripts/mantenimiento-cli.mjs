#!/usr/bin/env node
// scripts/mantenimiento-cli.mjs — entry point for .github/workflows/mantenimiento.yml.
//
// Env vars (the workflow_dispatch inputs, passed through verbatim):
//   ACCION  — "programar" or "cancelar".
//   INICIO  — "AAAA-MM-DD HH:mm", Mexico City time. Required for "programar".
//   FIN     — "AAAA-MM-DD HH:mm", Mexico City time. Required for "programar".
//   NOTA    — optional free text shown on the page during the window.
//
// Writes the window into estado.json itself and commits at once (DD-084 KDD-5) — it does not
// wait for sondeo.yml's next run. An invalid input is reported and fails the run visibly
// without writing anything.

import { appendFileSync } from "node:fs";
import { programar } from "./programar.mjs";
import { pagina } from "./pagina.mjs";
import { publicarConReintento } from "./publicar.mjs";
import { leerEstado, escribirCommitearYPushear, reiniciarAOrigin } from "./git-io.mjs";

export async function main() {
  const entrada = {
    accion: (process.env.ACCION ?? "").trim(),
    inicio: process.env.INICIO,
    fin: process.env.FIN,
    nota: process.env.NOTA && process.env.NOTA.trim().length > 0 ? process.env.NOTA : null,
  };

  const resultado = await publicarConReintento({
    leerAnterior: () => leerEstado(),
    calcularNuevo: (anterior) => {
      const propuesto = programar(entrada, anterior, new Date());
      if ("error" in propuesto) {
        throw new Error(`mantenimiento-cli: ${propuesto.error}`);
      }
      return {
        estado: propuesto,
        pagina,
        latidoIso: null,
        mensaje:
          entrada.accion === "cancelar"
            ? "mantenimiento: cancelado"
            : `mantenimiento: programado ${propuesto.mantenimiento.inicio} a ${propuesto.mantenimiento.fin}`,
      };
    },
    escribirYCommitear: (plan) => escribirCommitearYPushear(plan),
    resetAOrigin: () => reiniciarAOrigin(),
  });

  escribirSalidaGithub({ cambio: resultado.publicado ? "true" : "false" });

  if (!resultado.ok) {
    console.error(`mantenimiento-cli: no se pudo publicar la ventana tras ${resultado.intentos} intentos`);
    process.exitCode = 1;
    return;
  }

  console.log(entrada.accion === "cancelar" ? "cancelado" : "programado");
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
