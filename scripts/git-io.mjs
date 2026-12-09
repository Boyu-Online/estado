// scripts/git-io.mjs — the only module in this repository that touches the filesystem or
// runs git. Everything here is a thin wrapper with no branching logic of its own, so it is
// exercised through the real workflows rather than through node --test; the logic it wraps
// (veredicto, programar, publicarConReintento) is tested in isolation with these functions
// replaced by fakes.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const ARCHIVO_ESTADO = "estado.json";
const ARCHIVO_LATIDO = "latido.txt";
const DIRECTORIO_PAGINA = "public";
const ARCHIVO_PAGINA = `${DIRECTORIO_PAGINA}/index.html`;

/**
 * @returns {import("./veredicto.mjs").Estado|null}
 */
export function leerEstado() {
  if (!existsSync(ARCHIVO_ESTADO)) return null;
  const texto = readFileSync(ARCHIVO_ESTADO, "utf8");
  return JSON.parse(texto);
}

/**
 * @returns {string|null} the ISO timestamp of the last heartbeat, or null if there isn't one yet.
 */
export function leerLatido() {
  if (!existsSync(ARCHIVO_LATIDO)) return null;
  const texto = readFileSync(ARCHIVO_LATIDO, "utf8").trim();
  return texto.length > 0 ? texto : null;
}

/**
 * Writes estado.json and public/index.html, commits them, and pushes. Returns `{ ok: false }`
 * on a push rejection (most commonly a concurrent run winning the race) instead of throwing,
 * so the caller's retry loop can decide what happens next.
 *
 * @param {{ estado: import("./veredicto.mjs").Estado, pagina: (estado: import("./veredicto.mjs").Estado, ahora: Date) => string, latidoIso: string|null, mensaje: string }} plan
 * @returns {{ ok: boolean }}
 */
export function escribirCommitearYPushear(plan) {
  writeFileSync(ARCHIVO_ESTADO, `${JSON.stringify(plan.estado, null, 2)}\n`, "utf8");

  mkdirSync(dirname(ARCHIVO_PAGINA), { recursive: true });
  writeFileSync(ARCHIVO_PAGINA, plan.pagina(plan.estado, new Date()), "utf8");

  const archivos = [ARCHIVO_ESTADO, ARCHIVO_PAGINA];
  if (plan.latidoIso) {
    writeFileSync(ARCHIVO_LATIDO, `${plan.latidoIso}\n`, "utf8");
    archivos.push(ARCHIVO_LATIDO);
  }

  configurarIdentidadGit();
  git(["add", ...archivos]);

  const hayCambios = git(["status", "--porcelain"]).trim().length > 0;
  if (!hayCambios) {
    // Nothing changed on disk (e.g. a concurrent run already wrote the same estado) — treat
    // as a successful no-op rather than committing an empty commit.
    return { ok: true };
  }

  git(["commit", "-m", plan.mensaje]);

  try {
    git(["push", "origin", "HEAD:main"]);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

/**
 * Resets the local checkout to origin/main after a rejected push, discarding the local commit
 * so the next retry recomputes from the state another run just published.
 */
export function reiniciarAOrigin() {
  git(["fetch", "origin", "main"]);
  git(["reset", "--hard", "origin/main"]);
}

function configurarIdentidadGit() {
  git(["config", "user.name", "github-actions[bot]"]);
  git(["config", "user.email", "github-actions[bot]@users.noreply.github.com"]);
}

/**
 * @param {string[]} args
 * @returns {string}
 */
function git(args) {
  return execFileSync("git", args, { encoding: "utf8" });
}
