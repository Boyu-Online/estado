# estado

Página pública de estado de Boyú: <https://boyu-online.github.io/estado/>.

## Qué revisa

Cada 5 minutos, `sondeo.yml` consulta:

- `https://boyu.online/` (la tienda);
- `https://boyu.online/api/salud` (lo que usa el panel de la profesional).

Lee **arriba**, **lento** o **caído** según el resultado (con un reintento a los 20 segundos
si la primera respuesta falla), o **en mantenimiento** cuando hay una ventana publicada que
cubre la hora actual. El estado se guarda en [`estado.json`](./estado.json), que es la única
fuente de verdad: la página (`public/index.html`) y el panel de `/pro` en boyu-web lo leen de
ahí, no al revés.

## Qué NO revisa

No revisa el inicio de sesión (Clerk): una verificación autenticada necesitaría una
credencial en un repositorio público, y éste lo es.

## Cómo programar o cancelar una ventana de mantenimiento

En la pestaña **Actions** de este repositorio, workflow **Programar mantenimiento** →
**Run workflow**:

- **accion**: `programar` o `cancelar`.
- **inicio** / **fin**: `AAAA-MM-DD HH:mm`, en hora de Ciudad de México (por ejemplo
  `2026-03-01 07:00`). Sólo para `programar`. El fin debe ser posterior al inicio, el inicio
  no puede estar en el pasado, y la ventana no puede durar más de 24 horas.
- **nota**: opcional, se muestra en la página mientras dura la ventana.

El workflow escribe la ventana en `estado.json` y publica de inmediato — no espera a que
corra `sondeo.yml`. La página y el panel de `/pro` pueden tardar hasta unos 11 minutos en
reflejarlo (la caché de GitHub Pages y la del panel); ver
`docs/runbook-estado-del-sitio.md` en `boyu-web` para el detalle.

## Estructura

```
.github/workflows/sondeo.yml          cada 5 min, y workflow_dispatch(objetivo, publicar) para pruebas
.github/workflows/mantenimiento.yml   workflow_dispatch(accion, inicio, fin, nota)
.github/workflows/pruebas.yml         node --test en cada pull request
scripts/veredicto.mjs                 pura: (respuestas, anterior, ahora) -> Estado
scripts/programar.mjs                 pura: (entrada, anterior, ahora) -> Estado | { error }
scripts/sondear.mjs                   fetch con timeout de 10s y un reintento a los 20s
scripts/pagina.mjs                    pura: Estado -> index.html (sin <script>, en español)
scripts/publicar.mjs                  la lógica de reintento de publicación (pura, con todo inyectado)
scripts/plan-de-publicacion.mjs       pura: decide si hay algo que escribir
scripts/git-io.mjs                    el único módulo que toca disco o corre git
scripts/sondeo-cli.mjs                punto de entrada de sondeo.yml
scripts/mantenimiento-cli.mjs         punto de entrada de mantenimiento.yml
estado.json · latido.txt · public/index.html
```

`node --test` corre todo lo de `test/` con funciones puras y el `fetch` y el reloj inyectados;
no hace red ni espera real.

## Correr el probe localmente

```sh
OBJETIVO="https://ejemplo-que-no-responde.invalid" PUBLICAR=false node scripts/sondeo-cli.mjs
```

Imprime el veredicto (`arriba`, `lento`, `caido` o `mantenimiento`) y no escribe ni
comete nada cuando `PUBLICAR=false`.
