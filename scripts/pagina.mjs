// scripts/pagina.mjs — pure: Estado -> index.html. No <script>; Spanish; times in
// Mexico City time (DD-084 Interface Design).

const TEXTO_POR_ESTADO = {
  arriba: "arriba",
  lento: "lento",
  caido: "caído",
  mantenimiento: "en mantenimiento",
};

const CLASE_POR_ESTADO = {
  arriba: "arriba",
  lento: "lento",
  caido: "caido",
  mantenimiento: "mantenimiento",
};

/**
 * @param {import("./veredicto.mjs").Estado} estado
 * @param {Date} [ahora]
 * @returns {string}
 */
export function pagina(estado, ahora = new Date()) {
  const textoEstado = TEXTO_POR_ESTADO[estado.estado] ?? estado.estado;
  const claseEstado = CLASE_POR_ESTADO[estado.estado] ?? "desconocido";
  const desde = formatearMomentoMx(estado.desde, ahora);
  const haceTexto = formatearHaceTiempo(estado.revisado, ahora);

  const notaMantenimiento =
    estado.estado === "mantenimiento" && estado.mantenimiento && estado.mantenimiento.nota
      ? `<p class="nota">${escaparHtml(estado.mantenimiento.nota)}</p>`
      : "";

  const hastaMantenimiento =
    estado.estado === "mantenimiento" && estado.mantenimiento
      ? ` hasta ${formatearMomentoMx(estado.mantenimiento.fin, ahora)}`
      : "";

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Estado de Boyú</title>
<meta http-equiv="refresh" content="60">
<style>
  body { font-family: system-ui, sans-serif; max-width: 32rem; margin: 4rem auto; padding: 0 1rem; color: #1b1c2c; }
  .estado { font-size: 1.5rem; font-weight: 700; }
  .estado.arriba { color: #0a7a3d; }
  .estado.lento { color: #a56400; }
  .estado.caido { color: #b00020; }
  .estado.mantenimiento { color: #1b397f; }
  .revisado { color: #555; font-size: 0.9rem; }
  .nota { color: #333; }
</style>
</head>
<body>
<p class="estado ${claseEstado}">Boyú está ${textoEstado} desde ${desde} (hora de Ciudad de México)${hastaMantenimiento}.</p>
${notaMantenimiento}
<p class="revisado">Revisado ${haceTexto}.</p>
</body>
</html>
`;
}

/**
 * «las 7:12» si es el mismo día que `ahora` en Ciudad de México; si no, «el 9 de diciembre a las 12:25».
 * Sin la fecha, un estado que empezó otro día se lee como de hoy.
 * @param {string} iso
 * @param {Date} ahora
 * @returns {string}
 */
function formatearMomentoMx(iso, ahora) {
  const dia = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "long" });
  const hora = `las ${formatearHoraMx(iso)}`;
  const fecha = dia.format(new Date(iso));
  return fecha === dia.format(ahora) ? hora : `el ${fecha} a ${hora}`;
}

/**
 * @param {string} iso
 * @returns {string}
 */
function formatearHoraMx(iso) {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: "America/Mexico_City",
    hour: "numeric",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

/**
 * @param {string} revisadoIso
 * @param {Date} ahora
 * @returns {string}
 */
function formatearHaceTiempo(revisadoIso, ahora) {
  const ms = ahora.getTime() - new Date(revisadoIso).getTime();
  const minutos = Math.floor(ms / 60_000);
  if (minutos < 60) return "hace menos de una hora";
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} hora${horas === 1 ? "" : "s"}`;
  const dias = Math.floor(horas / 24);
  return `hace ${dias} día${dias === 1 ? "" : "s"}`;
}

/**
 * @param {string} texto
 * @returns {string}
 */
function escaparHtml(texto) {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
